import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { FieldPath, Timestamp } from 'firebase-admin/firestore';

import type { ReadReadyAccount } from '../../../core/auth/ready-account.js';
import { createDocumentReader, toRecord } from '../../../core/contract/document-reader.js';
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
        for (const { kind, path, fields } of writes) {
          if (kind === 'create') {
            transaction.create(database.doc(path), fields);
          } else {
            transaction.update(database.doc(path), fields);
          }
        }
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
    // QRY-02
    activeTopics: (courseId) =>
      read.all(
        database
          .collection('topics')
          .where('courseId', '==', courseId)
          .where('isActive', '==', true)
          .orderBy('displayOrder')
          .orderBy(FieldPath.documentId()),
      ),
    // QRY-03
    publishedQuestions: (courseId) =>
      read.all(
        database
          .collection('questions')
          .where('courseId', '==', courseId)
          .where('status', '==', 'PUBLISHED')
          .orderBy(FieldPath.documentId()),
      ),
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
