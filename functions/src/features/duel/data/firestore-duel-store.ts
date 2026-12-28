import type { Firestore, Query, Transaction } from 'firebase-admin/firestore';
import { FieldPath, Timestamp } from 'firebase-admin/firestore';

import type { ReadAccountHealth } from '../../../core/auth/account-health.js';
import type { ReadReadyAccount } from '../../../core/auth/ready-account.js';
import { createCatalogReader } from '../../../core/contract/catalog-queries.js';
import { createDocumentReader, toRecord } from '../../../core/contract/document-reader.js';
import { applyWrites } from '../../../core/contract/document-writer.js';
import { pointEventsOf } from '../../../core/contract/league-queries.js';
import type { StoredRecord } from '../../../core/contract/stored-record.js';
import { isText, requireValue } from '../../../core/contract/stored-record.js';
import type { DuelReader, DuelStore } from '../application/duel-store.js';

/** The account checks that the auth feature provides. */
export interface DuelAccounts {
  readonly readReadyAccount: ReadReadyAccount;
  readonly readAccountHealth: ReadAccountHealth;
}

export function createFirestoreDuelStore(database: Firestore, accounts: DuelAccounts): DuelStore {
  const readerOf = (transaction: Transaction) => createReader(database, transaction, accounts);
  return {
    read: (work) =>
      database.runTransaction((transaction) => work(readerOf(transaction)), { readOnly: true }),

    write: async (work) => {
      const respond = await database.runTransaction(async (transaction) => {
        const commit = await work(readerOf(transaction));
        applyWrites(database, transaction, commit.writes);
        return commit.respond;
      });
      return respond();
    },

    overdueDuelIds: async (now, limit) => {
      const due = (query: Query, field: string) =>
        query
          .where(field, '<=', Timestamp.fromDate(now))
          .orderBy(field)
          .orderBy(FieldPath.documentId())
          .limit(limit);
      const duels = database.collection('duels');
      const participants = database.collection('duel_participants');
      const [pending, active, questions] = await Promise.all([
        // QRY-08
        due(duels.where('status', '==', 'PENDING_ACCEPTANCE'), 'invitationExpiresAt').get(),
        // QRY-09
        due(duels.where('status', '==', 'ACTIVE'), 'completionDeadlineAt').get(),
        // QRY-10
        due(participants.where('status', '==', 'IN_PROGRESS'), 'currentQuestionDeadlineAt').get(),
      ]);
      const duelIds = [...pending.docs, ...active.docs].map(({ id }) => id);
      const openDuelIds = questions.docs.map((document) =>
        requireValue(document.get('duelId'), isText),
      );
      return [...new Set([...duelIds, ...openDuelIds])];
    },

    activeRankedAfter: async (previous, limit) => {
      const running = database
        .collection('duels')
        .where('type', '==', 'RANKED')
        .where('status', '==', 'ACTIVE');
      return recordsOf(inOrder(running, 'createdAt', previous).limit(limit));
    },

    activeEndingAfter: async (now, until, previous, limit) => {
      const ending = database
        .collection('duels')
        .where('status', '==', 'ACTIVE')
        .where('completionDeadlineAt', '>', Timestamp.fromDate(now))
        .where('completionDeadlineAt', '<=', Timestamp.fromDate(until));
      return recordsOf(inOrder(ending, 'completionDeadlineAt', previous).limit(limit));
    },

    // QRY-13
    expiredQueueUids: async (now, limit) => {
      const expired = database
        .collection('match_queue')
        .where('status', '==', 'WAITING')
        .where('expiresAt', '<=', Timestamp.fromDate(now));
      const records = await recordsOf(inOrder(expired, 'expiresAt', null).limit(limit));
      return records.map(({ id }) => id);
    },

    queueAfter: async (previous, limit) => {
      const waiting = database.collection('match_queue').where('status', '==', 'WAITING');
      return recordsOf(inOrder(waiting, 'requestedAt', previous).limit(limit));
    },
  };
}

const recordsOf = async (query: Query): Promise<readonly StoredRecord[]> =>
  (await query.get()).docs.map(toRecord);

/** By `field`, then ID, after the record that was read last. */
function inOrder(query: Query, field: string, previous: StoredRecord | null): Query {
  const ordered = query.orderBy(field).orderBy(FieldPath.documentId());
  return previous === null ? ordered : ordered.startAfter(previous.fields[field], previous.id);
}

function createReader(
  database: Firestore,
  transaction: Transaction,
  { readReadyAccount, readAccountHealth }: DuelAccounts,
): DuelReader {
  const read = createDocumentReader(database, transaction);
  return {
    readyAccount: (identity) => readReadyAccount(database, transaction, identity),
    accountHealth: (uid) => readAccountHealth(database, transaction, uid),
    ...createCatalogReader(database, read),
    // QRY-07 and, with the final states, the history.
    duelsAfter: async (uid, statuses, previous, limit) => {
      const own = database
        .collection('duels')
        .where('participantIds', 'array-contains', uid)
        .where('status', 'in', statuses)
        .orderBy('createdAt', 'desc')
        .orderBy(FieldPath.documentId(), 'desc');
      const page =
        previous === null ? own : own.startAfter(previous.fields['createdAt'], previous.id);
      return (await transaction.get(page.limit(limit))).docs.map(toRecord);
    },
    rankedDuelsSince: (uid, since) =>
      read.all(
        database
          .collection('duels')
          .where('participantIds', 'array-contains', uid)
          .where('type', '==', 'RANKED')
          .where('createdAt', '>', Timestamp.fromDate(since))
          .orderBy('createdAt', 'desc')
          .orderBy(FieldPath.documentId(), 'desc'),
      ),
    latestPointEvents: async (uid, limit) =>
      (await transaction.get(pointEventsOf(database, uid).limit(limit))).docs.map(toRecord),
    // QRY-12
    waitingAfter: async (courseId, tier, previous, limit) => {
      const waiting = database
        .collection('match_queue')
        .where('courseId', '==', courseId)
        .where('leagueTier', '==', tier)
        .where('status', '==', 'WAITING');
      const page = inOrder(waiting, 'requestedAt', previous).limit(limit);
      return (await transaction.get(page)).docs.map(toRecord);
    },
  };
}
