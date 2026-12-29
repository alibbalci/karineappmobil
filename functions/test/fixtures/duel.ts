import type { AccountHealth } from '../../src/core/auth/account-health.js';
import type { VerifiedIdentity } from '../../src/core/auth/verified-identity.js';
import type { DocumentWrite } from '../../src/core/contract/operation-record.js';
import type { Instant, StoredRecord } from '../../src/core/contract/stored-record.js';
import {
  compareInstants,
  compareUtf8,
  instantOf,
  isInstant,
} from '../../src/core/contract/stored-record.js';
import { AppError } from '../../src/core/errors/app-error.js';
import type { DuelReader, DuelStore } from '../../src/features/duel/application/duel-store.js';
import { participantIdOf } from '../../src/features/duel/domain/duel-record.js';
import { completeRecords } from './accounts.js';
import type { Documents, Fields } from './home.js';
import {
  courseDocuments,
  progress,
  progressPath,
  questionDocuments,
  questionIdOf,
  versionIdOf,
} from './home.js';

/** FX-DUEL: pools of exactly 5, only 4 and 8 synthetic questions, key A. */
export const DUEL_COURSE = 'duel-test-five';
export const SMALL_COURSE = 'duel-test-four';
export const LARGE_COURSE = 'duel-test-eight';

const POOLS = [
  [DUEL_COURSE, 5],
  [SMALL_COURSE, 4],
  [LARGE_COURSE, 8],
] as const;

export function duelCatalog<T>(at: T): Documents {
  const documents: Documents = {};
  POOLS.forEach(([courseId, count], index) => {
    Object.assign(documents, courseDocuments(courseId, index + 1, at));
    for (let number = 1; number <= count; number += 1) {
      Object.assign(documents, questionDocuments(courseId, number, at));
    }
  });
  return documents;
}

/** The stored progress of one question of the large pool. */
export const answered = <T>(uid: string, number: number, at: T, inDuel = false): Documents => ({
  [progressPath(uid, LARGE_COURSE, number)]: progress(inDuel ? 0 : 1, at, inDuel ? 1 : 0),
});

export const duelUuid = (index: number): string =>
  `30000000-0000-4000-8000-${index.toString(16).padStart(12, '0')}`;

/** A stored duel of two players that never answered anything. */
export function storedDuel<T>(
  duelId: string,
  [sender, recipient]: readonly [string, string],
  createdAt: T,
  expiresAt: T,
  overrides: Fields = {},
): Documents {
  const refs = [1, 2, 3, 4, 5].map((number) => ({
    questionId: questionIdOf(DUEL_COURSE, number),
    versionId: versionIdOf(DUEL_COURSE, number),
  }));
  const participants = [sender, recipient].map((userId) => [
    `duel_participants/${participantIdOf(duelId, userId)}`,
    {
      duelId,
      userId,
      status: 'NOT_STARTED',
      currentIndex: 0,
      currentQuestionStartedAt: null,
      currentQuestionDeadlineAt: null,
      correctCount: 0,
      wrongCount: 0,
      blankCount: 0,
      startedAt: null,
      completedAt: null,
      updatedAt: createdAt,
      retainedResult: null,
    },
  ]);
  return {
    [`duels/${duelId}`]: {
      type: 'FRIENDLY',
      courseId: DUEL_COURSE,
      participantIds: [sender, recipient],
      deletedParticipantCount: 0,
      initiatorId: sender,
      questionRefs: refs,
      questionVersionIds: refs.map(({ versionId }) => versionId),
      status: 'PENDING_ACCEPTANCE',
      invitationExpiresAt: expiresAt,
      acceptedAt: null,
      completionDeadlineAt: null,
      resolutionType: null,
      winnerId: null,
      cancellationReason: null,
      createdAt,
      updatedAt: createdAt,
      resolvedAt: null,
      ...overrides,
    },
    ...(Object.fromEntries(participants) as Documents),
  };
}

/** The account documents of a ready user, by path. */
export function accountDocuments<T>(uid: string, index: number, at: T): Documents {
  const { user, publicProfile, statistics, reservation } = completeRecords(uid, index, at);
  return {
    [`users/${uid}`]: user,
    [`public_profiles/${uid}`]: publicProfile,
    [`user_statistics/${uid}`]: statistics,
    [`usernames/${user.username}`]: reservation,
  };
}

/** Dates become stored times, as the Admin SDK does it. */
function toStored(value: unknown): unknown {
  if (value instanceof Date) {
    return instantOf(value);
  }
  if (Array.isArray(value)) {
    return value.map(toStored);
  }
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([name, field]) => [name, toStored(field)]),
    );
  }
  return value;
}

/**
 * A store in memory. Queries return whole collections of the user, so the
 * domain has to reject what Firestore would have filtered out.
 */
export class MemoryDuelStore implements DuelStore {
  documents: Documents;
  /** Accounts that are not ACTIVE. */
  readonly healths = new Map<string, AccountHealth>();

  constructor(documents: Documents) {
    this.documents = { ...documents };
  }

  read: DuelStore['read'] = (work) => work(this.#reader());

  write: DuelStore['write'] = async (work) => {
    const { writes, respond } = await work(this.#reader());
    this.apply(writes);
    return respond();
  };

  /** All writes of one transaction, or an error before the first one. */
  apply(writes: readonly DocumentWrite[]): void {
    const paths = writes.map(({ path }) => path);
    // The Admin SDK would apply two writes of one document in order; one
    // merged write per document keeps every effect visible in review.
    if (new Set(paths).size !== paths.length) {
      throw new Error('a document was written twice');
    }
    if (writes.some(({ kind, path }) => (kind === 'create') === path in this.documents)) {
      throw new AppError('INTERNAL_ERROR');
    }
    for (const write of writes) {
      const { path } = write;
      if (write.kind === 'delete') {
        // Paths of a test store are plain data, never a prototype name.
        this.documents = Object.fromEntries(
          Object.entries(this.documents).filter(([other]) => other !== path),
        );
        continue;
      }
      const { fields } = write;
      this.documents[path] = { ...this.documents[path], ...(toStored(fields) as Fields) };
    }
  }

  overdueDuelIds: DuelStore['overdueDuelIds'] = (now, limit) => {
    const isDue = (value: unknown) =>
      isInstant(value) && compareInstants(value, instantOf(now)) <= 0;
    const due = (collection: string, status: string, field: string) =>
      this.list(collection)
        .filter(({ fields }) => fields['status'] === status && isDue(fields[field]))
        .slice(0, limit);
    return Promise.resolve([
      ...new Set([
        ...due('duels', 'PENDING_ACCEPTANCE', 'invitationExpiresAt').map(({ id }) => id),
        ...due('duels', 'ACTIVE', 'completionDeadlineAt').map(({ id }) => id),
        ...due('duel_participants', 'IN_PROGRESS', 'currentQuestionDeadlineAt').map(
          ({ fields }) => fields['duelId'] as string,
        ),
      ]),
    ]);
  };

  activeRankedAfter: DuelStore['activeRankedAfter'] = (previous, limit) =>
    Promise.resolve(
      this.page('duels', { type: 'RANKED', status: 'ACTIVE' }, 'createdAt', previous, limit),
    );

  activeEndingAfter: DuelStore['activeEndingAfter'] = (now, until, previous, limit) =>
    Promise.resolve(
      this.page('duels', { status: 'ACTIVE' }, 'completionDeadlineAt', previous, Infinity)
        .filter(({ fields }) => {
          const deadline = fields['completionDeadlineAt'] as Instant;
          return (
            compareInstants(deadline, instantOf(now)) > 0 &&
            compareInstants(deadline, instantOf(until)) <= 0
          );
        })
        .slice(0, limit),
    );

  expiredQueueUids: DuelStore['expiredQueueUids'] = (now, limit) =>
    Promise.resolve(
      this.page('match_queue', { status: 'WAITING' }, 'expiresAt', null, limit)
        .filter(
          ({ fields }) => compareInstants(fields['expiresAt'] as Instant, instantOf(now)) <= 0,
        )
        .map(({ id }) => id),
    );

  queueAfter: DuelStore['queueAfter'] = (previous, limit) =>
    Promise.resolve(
      this.page('match_queue', { status: 'WAITING' }, 'requestedAt', previous, limit),
    );

  /** Records with these exact values by `field`, then ID, after `previous`. */
  page(
    collection: string,
    values: Fields,
    field: string,
    previous: StoredRecord | null,
    limit: number,
  ): StoredRecord[] {
    const compare = (left: StoredRecord, right: StoredRecord) =>
      compareInstants(left.fields[field] as Instant, right.fields[field] as Instant) ||
      compareUtf8(left.id, right.id);
    return this.list(collection)
      .filter(({ fields }) =>
        Object.entries(values).every(([name, value]) => fields[name] === value),
      )
      .sort(compare)
      .filter((record) => previous === null || compare(record, previous) > 0)
      .slice(0, limit);
  }

  /** Ranked results of one user, the newest first. */
  pointEventsOf(uid: string): StoredRecord[] {
    return this.list('league_point_events')
      .filter(({ fields }) => fields['userId'] === uid)
      .sort(
        (left, right) =>
          compareInstants(
            right.fields['appliedAt'] as Instant,
            left.fields['appliedAt'] as Instant,
          ) || compareUtf8(right.id, left.id),
      );
  }

  list(collection: string): StoredRecord[] {
    return Object.entries(this.documents)
      .filter(([path]) => path.slice(0, path.lastIndexOf('/')) === collection)
      .map(([path, fields]) => ({ id: path.slice(collection.length + 1), fields }));
  }

  #reader(): DuelReader {
    const all = (collection: string) => Promise.resolve(this.list(collection));
    const read = (path: string) => this.documents[path] ?? null;
    return {
      readyAccount: ({ uid }: VerifiedIdentity) => {
        const [user, publicProfile] = [read(`users/${uid}`), read(`public_profiles/${uid}`)];
        if (user === null || publicProfile === null) {
          throw new AppError('PROFILE_REQUIRED');
        }
        return Promise.resolve({ user, publicProfile });
      },
      accountHealth: (uid) => Promise.resolve(this.healths.get(uid) ?? 'ACTIVE'),
      document: (path) => Promise.resolve(read(path)),
      byIds: (collection, ids) =>
        Promise.resolve(
          new Map(
            ids.flatMap((id) => {
              const fields = read(`${collection}/${id}`);
              return fields === null ? [] : [[id, fields] as const];
            }),
          ),
        ),
      activeTopics: () => all('topics'),
      publishedQuestions: () => all('questions'),
      duelsAfter: (uid, statuses, previous, limit) => {
        const own = this.list('duels')
          .filter(
            ({ fields }) =>
              (fields['participantIds'] as string[]).includes(uid) &&
              statuses.some((status) => status === fields['status']),
          )
          .sort(newestFirst);
        const start =
          previous === null ? 0 : own.findIndex((record) => newestFirst(record, previous) > 0);
        return Promise.resolve(start < 0 ? [] : own.slice(start, start + limit));
      },
      rankedDuelsSince: (uid, since) =>
        Promise.resolve(
          this.list('duels').filter(
            ({ fields }) =>
              fields['type'] === 'RANKED' &&
              (fields['participantIds'] as string[]).includes(uid) &&
              compareInstants(fields['createdAt'] as Instant, instantOf(since)) > 0,
          ),
        ),
      latestPointEvents: (uid, limit) => Promise.resolve(this.pointEventsOf(uid).slice(0, limit)),
      waitingAfter: (courseId, leagueTier, previous, limit) => {
        const values = { courseId, leagueTier, status: 'WAITING' };
        return Promise.resolve(this.page('match_queue', values, 'requestedAt', previous, limit));
      },
    };
  }
}

function newestFirst(left: StoredRecord, right: StoredRecord): number {
  const milliseconds = ({ fields }: StoredRecord) => {
    const { seconds, nanoseconds } = fields['createdAt'] as {
      seconds: number;
      nanoseconds: number;
    };
    return seconds * 1000 + nanoseconds / 1_000_000;
  };
  return milliseconds(right) - milliseconds(left) || (left.id < right.id ? 1 : -1);
}
