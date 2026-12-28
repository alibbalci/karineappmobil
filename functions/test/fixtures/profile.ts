import type { VerifiedIdentity } from '../../src/core/auth/verified-identity.js';
import type { StoredRecord } from '../../src/core/contract/stored-record.js';
import { compareUtf8 } from '../../src/core/contract/stored-record.js';
import { AppError } from '../../src/core/errors/app-error.js';
import { key } from '../../src/core/keys/key.js';
import type {
  AchievementStore,
  BackfillStore,
  HistoryReader,
} from '../../src/features/achievements/application/achievement-store.js';
import type { BadgeId } from '../../src/features/achievements/domain/badge-catalog.js';
import type {
  ProfileReader,
  ProfileStore,
} from '../../src/features/profile/application/profile-store.js';
import type { MemoryDuelStore } from './duel.js';
import type { Documents } from './home.js';

export const awardPath = (uid: string, badgeId: BadgeId) =>
  `user_badges/${key('user-badge', uid, badgeId)}`;
export const awardNoticePath = (uid: string, type: string, code: string) =>
  `notifications/${key('notification', uid, key('notification-event', type, code))}`;

export const storedAward = <T>(uid: string, badgeId: BadgeId, at: T): Documents => ({
  [awardPath(uid, badgeId)]: { userId: uid, badgeId, awardedAt: at, sourceEventId: 'fixture' },
});

/** One counter document of a course. */
export const courseCounters = <T>(
  uid: string,
  courseId: string,
  [correctCount, wrongCount, blankCount]: readonly [number, number, number],
  at: T,
): Documents => ({
  [`users/${uid}/course_statistics/${courseId}`]: {
    correctCount,
    wrongCount,
    blankCount,
    lastAnsweredAt: at,
    updatedAt: at,
  },
});

/** A ranked result of the past. */
export const pointEvent = <T>(uid: string, duelId: string, outcome: string, at: T): Documents => ({
  [`league_point_events/${key('league-point', duelId, uid)}`]: {
    duelId,
    userId: uid,
    seasonId: '2026-01-12',
    membershipId: 'membership',
    outcome,
    resolutionType: 'NORMAL',
    delta: { WIN: 3, DRAW: 1, LOSS: 0 }[outcome],
    correctCount: 0,
    appliedAt: at,
  },
});

/** The seat of a finished player; only a verdict makes its score count. */
export const finishedSeat = <T>(
  uid: string,
  duelId: string,
  correctCount: number,
  duelStatus: string,
  at: T,
): Documents => ({
  [`duels/${duelId}`]: { status: duelStatus, resolvedAt: duelStatus === 'RESOLVED' ? at : null },
  [`duel_participants/${duelId}-${uid}`]: {
    duelId,
    userId: uid,
    status: 'COMPLETED',
    correctCount,
  },
});

type ReadyAccount = ReturnType<ProfileReader['readyAccount']>;

/** What both stores below read in the same way. */
const commonReads = (data: MemoryDuelStore) => {
  const read = (path: string) => data.documents[path] ?? null;
  return {
    readyAccount: ({ uid }: VerifiedIdentity): ReadyAccount => {
      const [user, publicProfile] = [read(`users/${uid}`), read(`public_profiles/${uid}`)];
      if (user === null || publicProfile === null) {
        throw new AppError('PROFILE_REQUIRED');
      }
      return Promise.resolve({ user, publicProfile });
    },
    document: (path: string) => Promise.resolve(read(path)),
    byIds: (collection: string, ids: readonly string[]) =>
      Promise.resolve(
        new Map(
          ids.flatMap((id) => {
            const fields = read(`${collection}/${id}`);
            return fields === null ? [] : [[id, fields] as const];
          }),
        ),
      ),
  };
};

/** The profile queries over the documents of the duel store. */
export class MemoryProfileStore implements ProfileStore {
  readonly #data: MemoryDuelStore;

  constructor(data: MemoryDuelStore) {
    this.#data = data;
  }

  read: ProfileStore['read'] = (work) => work(this.#reader());

  write: ProfileStore['write'] = async (work) => {
    const { writes, result } = await work(this.#reader());
    this.#data.apply(writes);
    return result;
  };

  #reader(): ProfileReader {
    return {
      ...commonReads(this.#data),
      activeCourses: () =>
        Promise.resolve(
          this.#data.list('courses').filter(({ fields }) => fields['isActive'] === true),
        ),
      courseStatistics: (uid) => Promise.resolve(this.#data.list(`users/${uid}/course_statistics`)),
    };
  }
}

/** The achievement queries over the documents of the duel store. */
export class MemoryAchievementStore implements AchievementStore, BackfillStore {
  readonly #data: MemoryDuelStore;

  constructor(data: MemoryDuelStore) {
    this.#data = data;
  }

  read: AchievementStore['read'] = (work) => work(this.#reader());

  write: BackfillStore['write'] = async (work) => {
    const writes = await work(this.#reader());
    this.#data.apply(writes);
    return writes.length;
  };

  userIdsAfter: BackfillStore['userIdsAfter'] = (previous, limit) =>
    Promise.resolve(
      this.#sorted('user_statistics')
        .map(({ id }) => id)
        .filter((id) => previous === null || compareUtf8(id, previous) > 0)
        .slice(0, limit),
    );

  #sorted(collection: string, uid?: string): StoredRecord[] {
    return this.#data
      .list(collection)
      .filter(({ fields }) => uid === undefined || fields['userId'] === uid)
      .sort((left, right) => compareUtf8(left.id, right.id));
  }

  #reader(): HistoryReader {
    return {
      ...commonReads(this.#data),
      completedSeats: (uid, correctCount, previous, limit) =>
        Promise.resolve(
          this.#sorted('duel_participants', uid)
            .filter(
              ({ id, fields }) =>
                fields['status'] === 'COMPLETED' &&
                fields['correctCount'] === correctCount &&
                (previous === null || compareUtf8(id, previous.id) > 0),
            )
            .slice(0, limit),
        ),
      latestPointEvents: (uid, limit) =>
        Promise.resolve(this.#data.pointEventsOf(uid).slice(0, limit)),
      practiceSessions: (uid) => Promise.resolve(this.#sorted('practice_sessions', uid)),
      pointEvents: (uid) => Promise.resolve(this.#data.pointEventsOf(uid)),
      dailyActivity: (uid) => Promise.resolve(this.#sorted(`users/${uid}/daily_activity`)),
      memberships: (uid) => Promise.resolve(this.#sorted('league_memberships', uid)),
    };
  }
}
