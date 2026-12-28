import type { LeagueStanding, LeagueTier, PromotionZone } from './home-overview.js';
import { LEAGUE_TIERS } from './home-overview.js';
import type { Instant, StoredFields, StoredRecord } from './stored-record.js';
import {
  compareInstants,
  compareUtf8,
  inconsistent,
  instantOf,
  isCount,
  isInstant,
  isText,
  requireThat,
  requireValue,
} from './stored-record.js';

export const GROUP_CAPACITY = 8;
const MIN_GROUP_FOR_PROMOTION = 6;
const PROMOTED_RANKS = 3;
const SEASON_TIME_ZONE = 'Europe/Istanbul';
const DAY_MS = 86_400_000;

export interface SeasonWeek {
  readonly seasonId: string;
  readonly startsAt: Date;
  readonly endsAt: Date;
}

/** The Istanbul week, Monday 00:00 inclusive to next Monday exclusive. */
export function seasonWeekAt(now: Date): SeasonWeek {
  const localDay = istanbulDayStart(now);
  const daysSinceMonday = (localDay.getUTCDay() + 6) % 7;
  const monday = new Date(localDay.getTime() - daysSinceMonday * DAY_MS);
  return {
    seasonId: monday.toISOString().slice(0, 10),
    startsAt: istanbulMidnight(monday),
    endsAt: istanbulMidnight(new Date(monday.getTime() + 7 * DAY_MS)),
  };
}

export interface LeagueRecords {
  readonly season: StoredFields | null;
  readonly membership: StoredFields | null;
}

/** The own membership of an open season, or null while there is none. */
export function currentMembership(
  week: SeasonWeek,
  { season, membership }: LeagueRecords,
): StoredFields | null {
  if (season === null) {
    return null;
  }
  const { startsAt, endsAt, timeZone, status } = season;
  requireThat(compareInstants(requireValue(startsAt, isInstant), instantOf(week.startsAt)) === 0);
  requireThat(compareInstants(requireValue(endsAt, isInstant), instantOf(week.endsAt)) === 0);
  requireThat(timeZone === SEASON_TIME_ZONE);
  requireThat(status === 'OPEN' || status === 'CLOSING' || status === 'CLOSED');
  return status === 'OPEN' ? membership : null;
}

/** No rank or LP is invented while the membership is being prepared. */
export function pendingStanding(
  leagueTier: unknown,
  week: SeasonWeek,
  season: StoredFields | null,
): LeagueStanding {
  return {
    state: 'PENDING_MEMBERSHIP',
    leagueTier: isLeagueTier(leagueTier) ? leagueTier : null,
    seasonId: season === null ? null : week.seasonId,
    lp: null,
    rank: null,
    groupSize: null,
    promotionZone: null,
  };
}

/** Rank inside the own group with the approved tie order (PDD-04 7.3). */
export function readyStanding(
  uid: string,
  week: SeasonWeek,
  membership: StoredFields,
  group: StoredFields | null,
  members: readonly StoredRecord[],
): LeagueStanding {
  const groupId = requireValue(membership['groupId'], isText);
  const leagueTier = requireValue(membership['leagueTier'], isLeagueTier);
  requireThat(membership['userId'] === uid);
  requireThat(
    group !== null &&
      group['seasonId'] === week.seasonId &&
      group['leagueTier'] === leagueTier &&
      group['capacity'] === GROUP_CAPACITY &&
      group['memberCount'] === members.length,
  );
  requireThat(members.length >= 1 && members.length <= GROUP_CAPACITY);
  requireThat(
    members.every(
      ({ fields }) =>
        fields['seasonId'] === week.seasonId &&
        fields['groupId'] === groupId &&
        fields['leagueTier'] === leagueTier,
    ),
  );

  const ranked = members.map(toCompetitor).sort(compareCompetitors);
  requireThat(new Set(ranked.map(({ userId }) => userId)).size === ranked.length);
  const position = ranked.findIndex(({ userId }) => userId === uid);
  const own = ranked[position];
  if (own === undefined) {
    throw inconsistent();
  }
  const rank = position + 1;
  return {
    state: 'READY',
    leagueTier,
    seasonId: week.seasonId,
    lp: own.lp,
    rank,
    groupSize: ranked.length,
    promotionZone: promotionZone(leagueTier, ranked.length, rank, own.lp),
  };
}

function promotionZone(
  tier: LeagueTier,
  groupSize: number,
  rank: number,
  lp: number,
): PromotionZone {
  if (groupSize < MIN_GROUP_FOR_PROMOTION || tier === 'GENEL_KURUL') {
    return 'NOT_APPLICABLE';
  }
  return rank <= PROMOTED_RANKS && lp > 0 ? 'IN_ZONE' : 'OUT_OF_ZONE';
}

interface Competitor {
  readonly userId: string;
  readonly lp: number;
  readonly wins: number;
  readonly correctCount: number;
  readonly lpReachedAt: Instant;
}

function toCompetitor({ fields }: StoredRecord): Competitor {
  return {
    userId: requireValue(fields['userId'], isText),
    lp: requireValue(fields['lp'], isCount),
    wins: requireValue(fields['wins'], isCount),
    correctCount: requireValue(fields['correctCount'], isCount),
    lpReachedAt: requireValue(fields['lpReachedAt'], isInstant),
  };
}

function compareCompetitors(left: Competitor, right: Competitor): number {
  return (
    right.lp - left.lp ||
    right.wins - left.wins ||
    right.correctCount - left.correctCount ||
    compareInstants(left.lpReachedAt, right.lpReachedAt) ||
    compareUtf8(left.userId, right.userId)
  );
}

function isLeagueTier(value: unknown): value is LeagueTier {
  return LEAGUE_TIERS.some((tier) => tier === value);
}

/** The Istanbul calendar day of `now`, written as a UTC midnight. */
function istanbulDayStart(now: Date): Date {
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: SEASON_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return new Date(`${day}T00:00:00.000Z`);
}

/** The real moment of 00:00 in Istanbul on the day that `utcDay` names. */
function istanbulMidnight(utcDay: Date): Date {
  const offset = new Intl.DateTimeFormat('en-US', {
    timeZone: SEASON_TIME_ZONE,
    timeZoneName: 'longOffset',
  })
    .formatToParts(utcDay)
    .find(({ type }) => type === 'timeZoneName')
    ?.value.slice('GMT'.length);
  return new Date(`${utcDay.toISOString().slice(0, 10)}T00:00:00.000${offset ?? 'Z'}`);
}
