import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { FieldPath } from 'firebase-admin/firestore';

import type { ReadReadyAccount } from '../../../core/auth/ready-account.js';
import { createDocumentReader } from '../../../core/contract/document-reader.js';
import { applyWrites } from '../../../core/contract/document-writer.js';
import type { ProfileReader, ProfileStore } from '../application/profile-store.js';

export function createFirestoreProfileStore(
  database: Firestore,
  readReadyAccount: ReadReadyAccount,
): ProfileStore {
  const readerOf = (transaction: Transaction) =>
    createReader(database, transaction, readReadyAccount);
  return {
    read: (work) =>
      database.runTransaction((transaction) => work(readerOf(transaction)), { readOnly: true }),

    write: (work) =>
      database.runTransaction(async (transaction) => {
        const { writes, result } = await work(readerOf(transaction));
        applyWrites(database, transaction, writes);
        return result;
      }),
  };
}

function createReader(
  database: Firestore,
  transaction: Transaction,
  readReadyAccount: ReadReadyAccount,
): ProfileReader {
  const read = createDocumentReader(database, transaction);
  return {
    readyAccount: (identity) => readReadyAccount(database, transaction, identity),
    document: read.document,
    byIds: (collection, ids) => read.byIds(collection, ids),
    // QRY-01
    activeCourses: () =>
      read.all(
        database
          .collection('courses')
          .where('isActive', '==', true)
          .orderBy('displayOrder')
          .orderBy(FieldPath.documentId()),
      ),
    courseStatistics: (uid) =>
      read.all(
        database.collection(`users/${uid}/course_statistics`).orderBy(FieldPath.documentId()),
      ),
  };
}
