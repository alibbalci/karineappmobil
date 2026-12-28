import type {
  DocumentReference,
  DocumentSnapshot,
  Firestore,
  Query,
  QueryDocumentSnapshot,
  Transaction,
} from 'firebase-admin/firestore';
import { FieldPath, Timestamp } from 'firebase-admin/firestore';

import type { ReadyAccount } from '../../../core/auth/ready-account.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { HomeReader, HomeStore } from '../application/home-store.js';
import { GROUP_CAPACITY } from '../domain/league-standing.js';
import type { RecordsById, StoredFields, StoredRecord } from '../domain/stored-record.js';

const BATCH_SIZE = 300;

/** The account guard, injected by the composition root. */
export type ReadReadyAccount = (
  database: Firestore,
  transaction: Transaction,
  identity: VerifiedIdentity,
) => Promise<ReadyAccount>;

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
  const readDocument = async (path: string): Promise<StoredFields | null> =>
    (await transaction.get(database.doc(path))).data() ?? null;

  /** Reads every match in bounded pages. */
  const readAll = async (query: Query): Promise<readonly StoredRecord[]> => {
    const records: StoredRecord[] = [];
    let last: QueryDocumentSnapshot | undefined;
    do {
      const page = query.limit(BATCH_SIZE);
      const { docs } = await transaction.get(last === undefined ? page : page.startAfter(last));
      records.push(...docs.map(toRecord));
      last = docs.length === BATCH_SIZE ? docs.at(-1) : undefined;
    } while (last !== undefined);
    return records;
  };

  const readByIds = async (
    collection: string,
    ids: readonly string[],
    fieldMask: string[],
  ): Promise<RecordsById> => {
    const references = [...new Set(ids)].map((id) => database.doc(`${collection}/${id}`));
    const batches: DocumentReference[][] = [];
    for (let start = 0; start < references.length; start += BATCH_SIZE) {
      batches.push(references.slice(start, start + BATCH_SIZE));
    }
    const snapshots: DocumentSnapshot[][] = await Promise.all(
      batches.map((batch) => transaction.getAll(...batch, { fieldMask })),
    );
    return new Map(
      snapshots.flat().flatMap((snapshot) => {
        const fields = snapshot.data();
        return fields === undefined ? [] : [[snapshot.id, fields] as const];
      }),
    );
  };

  return {
    readyAccount: (identity) => readReadyAccount(database, transaction, identity),
    appConfig: () => readDocument('app_config/mobile'),
    // QRY-20
    unreadNotifications: (uid, now) =>
      readAll(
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
      readAll(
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
    practiceSession: (sessionId) => readDocument(`practice_sessions/${sessionId}`),
    // QRY-01
    activeCourses: () =>
      readAll(
        database
          .collection('courses')
          .where('isActive', '==', true)
          .orderBy('displayOrder')
          .orderBy(FieldPath.documentId()),
      ),
    // QRY-02
    activeTopics: (courseId) =>
      readAll(
        database
          .collection('topics')
          .where('courseId', '==', courseId)
          .where('isActive', '==', true)
          .orderBy('displayOrder')
          .orderBy(FieldPath.documentId()),
      ),
    // QRY-03
    publishedQuestions: (courseId) =>
      readAll(
        database
          .collection('questions')
          .where('courseId', '==', courseId)
          .where('status', '==', 'PUBLISHED')
          .orderBy(FieldPath.documentId()),
      ),
    questionVersions: (ids) => readByIds('question_versions', ids, ['questionId', 'withdrawnAt']),
    solutionLinks: (ids) => readByIds('question_solutions', ids, ['questionId']),
    questionProgress: (uid, ids) =>
      readByIds(`users/${uid}/question_progress`, ids, ['practiceAnsweredCount']),
    leagueSeason: (seasonId) => readDocument(`league_seasons/${seasonId}`),
    leagueMembership: (membershipId) => readDocument(`league_memberships/${membershipId}`),
    leagueGroup: (groupId) => readDocument(`league_groups/${groupId}`),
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

function toRecord(snapshot: QueryDocumentSnapshot): StoredRecord {
  return { id: snapshot.id, fields: snapshot.data() };
}
