import type { VerifiedIdentity } from '../../src/core/auth/verified-identity.js';
import { compareInstants, instantOf } from '../../src/core/contract/stored-record.js';
import type { Instant, StoredRecord } from '../../src/core/contract/stored-record.js';
import { AppError } from '../../src/core/errors/app-error.js';
import { key } from '../../src/core/keys/key.js';
import type {
  LeagueReader,
  LeagueStore,
} from '../../src/features/league/application/league-store.js';
import type { MemoryDuelStore } from './duel.js';
import type { Documents } from './home.js';
import { groupDocuments, membershipIdOf, season } from './home.js';

/** The league queries over the documents of the duel store. */
export class MemoryLeagueStore implements LeagueStore {
  readonly #data: MemoryDuelStore;

  constructor(data: MemoryDuelStore) {
    this.#data = data;
  }

  read: LeagueStore['read'] = (work) => work(this.#reader());

  write: LeagueStore['write'] = async (work) => {
    const { writes, result } = await work(this.#reader());
    this.#data.apply(writes);
    return result;
  };

  dueSeasonIds: LeagueStore['dueSeasonIds'] = (now, limit) =>
    Promise.resolve(
      this.#data
        .list('league_seasons')
        .filter(
          ({ fields }) =>
            fields['status'] !== 'CLOSED' &&
            compareInstants(fields['endsAt'] as Instant, instantOf(now)) <= 0,
        )
        .map(({ id }) => id)
        .sort()
        .slice(0, limit),
    );

  openGroupIds: LeagueStore['openGroupIds'] = (seasonId, limit) =>
    Promise.resolve(
      this.#groups({ seasonId, status: 'OPEN' })
        .map(({ id }) => id)
        .slice(0, limit),
    );

  #groups(values: Readonly<Record<string, unknown>>): StoredRecord[] {
    return this.#data
      .list('league_groups')
      .filter(({ fields }) =>
        Object.entries(values).every(([name, value]) => fields[name] === value),
      )
      .sort((left, right) => groupNumber(left) - groupNumber(right));
  }

  #reader(): LeagueReader {
    const read = (path: string) => this.#data.documents[path] ?? null;
    const memberships = (name: string, value: string) =>
      this.#data.list('league_memberships').filter(({ fields }) => fields[name] === value);
    return {
      readyAccount: ({ uid }: VerifiedIdentity) => {
        const [user, publicProfile] = [read(`users/${uid}`), read(`public_profiles/${uid}`)];
        if (user === null || publicProfile === null) {
          throw new AppError('PROFILE_REQUIRED');
        }
        return Promise.resolve({ user, publicProfile });
      },
      accountHealth: (uid) => Promise.resolve(this.#data.healths.get(uid) ?? 'ACTIVE'),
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
      groupMembers: (groupId) => Promise.resolve(memberships('groupId', groupId)),
      groupWithRoom: (seasonId, leagueTier) =>
        Promise.resolve(
          this.#groups({ seasonId, leagueTier, status: 'OPEN' }).find(
            ({ fields }) => (fields['memberCount'] as number) < 8,
          ) ?? null,
        ),
      lastGroup: (seasonId, leagueTier) =>
        Promise.resolve(this.#groups({ seasonId, leagueTier }).at(-1) ?? null),
      membershipsAfter: (uid, previous, limit) =>
        Promise.resolve(
          memberships('userId', uid)
            .sort(newestFirst)
            .filter((record) => previous === null || newestFirst(record, previous) > 0)
            .slice(0, limit),
        ),
      pointEvents: (membershipId) =>
        Promise.resolve(
          this.#data
            .list('league_point_events')
            .filter(({ fields }) => fields['membershipId'] === membershipId),
        ),
      hasUnclosedSeason: async (now) => (await this.dueSeasonIds(now, 1)).length > 0,
      hasOpenGroup: async (seasonId) => (await this.openGroupIds(seasonId, 1)).length > 0,
    };
  }
}

const groupNumber = ({ fields }: StoredRecord) => fields['groupNumber'] as number;

const newestFirst = (left: StoredRecord, right: StoredRecord): number =>
  compareInstants(right.fields['joinedAt'] as Instant, left.fields['joinedAt'] as Instant) ||
  (left.id < right.id ? 1 : -1);

/** A closed week's score of one member; the points are proven by events. */
export interface Score {
  readonly uid: string;
  readonly wins: number;
  readonly draws?: number;
  readonly losses?: number;
  readonly correctCount?: number;
}

/**
 * An ended or running week with one group, and the point events that prove
 * every score. Wins come first, so event times follow the count.
 */
export function scoredWeek<T>(
  tier: string,
  scores: readonly Score[],
  week: { readonly seasonId: string; readonly startsAt: T; readonly endsAt: T },
  at: T,
  status = 'OPEN',
): Documents {
  const { seasonId, startsAt, endsAt } = week;
  const standings = scores.map(({ uid, wins, draws = 0, correctCount = 0 }) => ({
    uid,
    lp: wins * 3 + draws,
    wins,
    correctCount,
    lpReachedAt: at,
  }));
  const documents = {
    [`league_seasons/${seasonId}`]: season(startsAt, endsAt, status),
    ...groupDocuments(tier, standings, at, seasonId),
  };
  for (const { uid, wins, draws = 0, losses = 0, correctCount = 0 } of scores) {
    const membershipId = membershipIdOf(uid, seasonId);
    const membership = documents[`league_memberships/${membershipId}`];
    Object.assign(membership ?? {}, { draws, losses });
    const outcomes = [
      ...Array<string>(wins).fill('WIN'),
      ...Array<string>(draws).fill('DRAW'),
      ...Array<string>(losses).fill('LOSS'),
    ];
    outcomes.forEach((outcome, index) => {
      const duelId = `${seasonId}-${uid}-${String(index)}`;
      documents[`league_point_events/${key('league-point', duelId, uid)}`] = {
        duelId,
        userId: uid,
        seasonId,
        membershipId,
        outcome,
        resolutionType: 'NORMAL',
        delta: { WIN: 3, DRAW: 1, LOSS: 0 }[outcome],
        correctCount: index === 0 ? correctCount : 0,
        appliedAt: at,
      };
    });
  }
  return documents;
}
