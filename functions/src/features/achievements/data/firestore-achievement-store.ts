import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { FieldPath } from 'firebase-admin/firestore';

import type { ReadReadyAccount } from '../../../core/auth/ready-account.js';
import { createDocumentReader, toRecord } from '../../../core/contract/document-reader.js';
import { applyWrites } from '../../../core/contract/document-writer.js';
import { pointEventsOf } from '../../../core/contract/league-queries.js';
import type {
  AchievementStore,
  BackfillStore,
  HistoryReader,
} from '../application/achievement-store.js';

export function createFirestoreAchievementStore(
  database: Firestore,
  readReadyAccount: ReadReadyAccount,
): AchievementStore & BackfillStore {
  return {
    read: (work) =>
      database.runTransaction(
        (transaction) => work(createReader(database, transaction, readReadyAccount)),
        { readOnly: true },
      ),

    userIdsAfter: async (previous, limit) => {
      const all = database.collection('user_statistics').orderBy(FieldPath.documentId());
      const page = previous === null ? all : all.startAfter(previous);
      return (await page.limit(limit).select().get()).docs.map(({ id }) => id);
    },

    write: (work) =>
      database.runTransaction(async (transaction) => {
        const writes = await work(createReader(database, transaction, readReadyAccount));
        applyWrites(database, transaction, writes);
        return writes.length;
      }),
  };
}

function createReader(
  database: Firestore,
  transaction: Transaction,
  readReadyAccount: ReadReadyAccount,
): HistoryReader {
  const read = createDocumentReader(database, transaction);
  return {
    readyAccount: (identity) => readReadyAccount(database, transaction, identity),
    document: read.document,
    byIds: (collection, ids) => read.byIds(collection, ids),
    completedSeats: async (uid, correctCount, previous, limit) => {
      const seats = database
        .collection('duel_participants')
        .where('userId', '==', uid)
        .where('status', '==', 'COMPLETED')
        .where('correctCount', '==', correctCount)
        .orderBy(FieldPath.documentId());
      const page = previous === null ? seats : seats.startAfter(previous.id);
      return (await transaction.get(page.limit(limit))).docs.map(toRecord);
    },
    latestPointEvents: async (uid, limit) =>
      (await transaction.get(pointEventsOf(database, uid).limit(limit))).docs.map(toRecord),
    // QRY-32
    practiceSessions: (uid) =>
      read.all(
        database
          .collection('practice_sessions')
          .where('userId', '==', uid)
          .orderBy(FieldPath.documentId()),
      ),
    pointEvents: (uid) => read.all(pointEventsOf(database, uid)),
    dailyActivity: (uid) =>
      read.all(database.collection(`users/${uid}/daily_activity`).orderBy(FieldPath.documentId())),
    // QRY-34
    memberships: (uid) =>
      read.all(
        database
          .collection('league_memberships')
          .where('userId', '==', uid)
          .orderBy(FieldPath.documentId()),
      ),
  };
}
