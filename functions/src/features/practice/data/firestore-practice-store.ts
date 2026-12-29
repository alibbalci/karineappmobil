import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { FieldPath, Timestamp } from 'firebase-admin/firestore';

import type { ReadReadyAccount } from '../../../core/auth/ready-account.js';
import { createCatalogReader } from '../../../core/contract/catalog-queries.js';
import { createDocumentReader, toRecord } from '../../../core/contract/document-reader.js';
import { applyWrites } from '../../../core/contract/document-writer.js';
import type { PracticeReader, PracticeStore } from '../application/practice-store.js';

export function createFirestorePracticeStore(
  database: Firestore,
  readReadyAccount: ReadReadyAccount,
): PracticeStore {
  const readerOf = (transaction: Transaction) =>
    createReader(database, transaction, readReadyAccount);
  return {
    read: (work) =>
      database.runTransaction((transaction) => work(readerOf(transaction)), { readOnly: true }),

    write: (now, work) =>
      database.runTransaction(async (transaction) => {
        const { writes, result } = await work(readerOf(transaction), Timestamp.fromDate(now));
        applyWrites(database, transaction, writes);
        return result;
      }),
  };
}

function createReader(
  database: Firestore,
  transaction: Transaction,
  readReadyAccount: ReadReadyAccount,
): PracticeReader {
  const read = createDocumentReader(database, transaction);
  return {
    readyAccount: (identity) => readReadyAccount(database, transaction, identity),
    ...createCatalogReader(database, read),
    // QRY-01
    activeCourses: () =>
      read.all(
        database
          .collection('courses')
          .where('isActive', '==', true)
          .orderBy('displayOrder')
          .orderBy(FieldPath.documentId()),
      ),
    // QRY-46
    activeSessions: async (uid, limit) => {
      const active = database
        .collection('practice_sessions')
        .where('userId', '==', uid)
        .where('status', '==', 'ACTIVE')
        .limit(limit);
      return (await transaction.get(active)).docs.map(toRecord);
    },
    // QRY-04
    sessionsAfter: async (uid, previous, limit) => {
      const own = database
        .collection('practice_sessions')
        .where('userId', '==', uid)
        .orderBy('createdAt', 'desc')
        .orderBy(FieldPath.documentId(), 'desc');
      const page =
        previous === null ? own : own.startAfter(previous.fields['createdAt'], previous.id);
      return (await transaction.get(page.limit(limit))).docs.map(toRecord);
    },
  };
}
