import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { FieldPath, Timestamp } from 'firebase-admin/firestore';

import type { ReadReadyAccount } from '../../../core/auth/ready-account.js';
import { createDocumentReader, toRecord } from '../../../core/contract/document-reader.js';
import type { HomeReader, HomeStore } from '../application/home-store.js';
import { GROUP_CAPACITY } from '../domain/league-standing.js';

export function createFirestoreHomeStore(
  database: Firestore,
  readReadyAccount: ReadReadyAccount,
): HomeStore {
  return {
    readSnapshot: (work) =>
      database.runTransaction(
        (transaction) => work(createReader(database, transaction, readReadyAccount)),
        { readOnly: true },
      ),
  };
}

function createReader(
  database: Firestore,
  transaction: Transaction,
  readReadyAccount: ReadReadyAccount,
): HomeReader {
  const read = createDocumentReader(database, transaction);

  return {
    readyAccount: (identity) => readReadyAccount(database, transaction, identity),
    appConfig: () => read.document('app_config/mobile'),
    // QRY-20
    unreadNotifications: (uid, now) =>
      read.all(
        database
          .collection('notifications')
          .where('userId', '==', uid)
          .where('readAt', '==', null)
          .where('expiresAt', '>', Timestamp.fromDate(now))
          .orderBy('expiresAt', 'desc')
          .orderBy(FieldPath.documentId(), 'desc')
          .select('userId', 'readAt', 'expiresAt'),
      ),
    // QRY-07
    pendingDuels: (uid) =>
      read.all(
        database
          .collection('duels')
          .where('participantIds', 'array-contains', uid)
          .where('status', '==', 'PENDING_ACCEPTANCE')
          .orderBy('createdAt', 'desc')
          .orderBy(FieldPath.documentId(), 'desc')
          .select(
            'type',
            'status',
            'participantIds',
            'initiatorId',
            'invitationExpiresAt',
            'createdAt',
          ),
      ),
    practiceSession: (sessionId) => read.document(`practice_sessions/${sessionId}`),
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
    questionVersions: (ids) => read.byIds('question_versions', ids, ['questionId', 'withdrawnAt']),
    solutionLinks: (ids) => read.byIds('question_solutions', ids, ['questionId']),
    questionProgress: (uid, ids) =>
      read.byIds(`users/${uid}/question_progress`, ids, ['practiceAnsweredCount']),
    leagueSeason: (seasonId) => read.document(`league_seasons/${seasonId}`),
    leagueMembership: (membershipId) => read.document(`league_memberships/${membershipId}`),
    leagueGroup: (groupId) => read.document(`league_groups/${groupId}`),
    // QRY-15; one more than allowed, so that an oversized group is noticed.
    leagueGroupMembers: async (groupId) => {
      const { docs } = await transaction.get(
        database
          .collection('league_memberships')
          .where('groupId', '==', groupId)
          .limit(GROUP_CAPACITY + 1),
      );
      return docs.map(toRecord);
    },
  };
}
