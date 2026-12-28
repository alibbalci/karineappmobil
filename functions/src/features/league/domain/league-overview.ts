import type { PromotionZone, RankedMember } from '../../../core/contract/league-ranking.js';
import { promotionZone, rankOf } from '../../../core/contract/league-ranking.js';
import type {
  LeagueGroup,
  LeagueMembership,
  LeagueTier,
  LeagueTransition,
} from '../../../core/contract/league-records.js';
import { isLeagueTier, toLeagueSeason } from '../../../core/contract/league-records.js';
import type { RecordsById, StoredFields } from '../../../core/contract/stored-record.js';
import { inconsistent, isText, requireValue } from '../../../core/contract/stored-record.js';
import type { SeasonWeek } from '../../../core/keys/season-week.js';

/** The `data` objects of PDD-11 9.3, field by field. */
export interface LeagueRowData {
  readonly rank: number;
  readonly isSelf: boolean;
  readonly userId: string;
  readonly username: string;
  readonly avatarPath: string | null;
  readonly title: string;
  readonly lp: number;
  readonly wins: number;
}

export interface LeagueOverviewData {
  readonly state: 'READY' | 'PENDING_MEMBERSHIP';
  readonly seasonId: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly leagueTier: LeagueTier | null;
  readonly groupId: string | null;
  readonly groupSize: number | null;
  readonly ownRank: number | null;
  readonly lp: number | null;
  readonly promotionZone: PromotionZone | null;
  readonly rows: readonly LeagueRowData[];
}

export interface LeagueHistoryItemData {
  readonly seasonId: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly leagueTier: LeagueTier;
  readonly lp: number;
  readonly finalRank: number;
  readonly transition: LeagueTransition;
  readonly nextTier: LeagueTier;
  readonly finalizedAt: string;
}

export interface LeagueHistoryData {
  readonly items: readonly LeagueHistoryItemData[];
  readonly nextCursor: string | null;
}

const weekFields = ({ seasonId, startsAt, endsAt }: SeasonWeek) => ({
  seasonId,
  startsAt: startsAt.toISOString(),
  endsAt: endsAt.toISOString(),
});

/** The calendar week is known, but no rank, group or point is invented. */
export function pendingOverview(week: SeasonWeek, knownTier: unknown): LeagueOverviewData {
  return {
    state: 'PENDING_MEMBERSHIP',
    ...weekFields(week),
    leagueTier: isLeagueTier(knownTier) ? knownTier : null,
    groupId: null,
    groupSize: null,
    ownRank: null,
    lp: null,
    promotionZone: null,
    rows: [],
  };
}

/** Only public profile fields; correct counts and times stay on the server. */
export function readyOverview(
  week: SeasonWeek,
  uid: string,
  { groupId, leagueTier }: LeagueGroup,
  ranked: readonly RankedMember[],
  profiles: RecordsById,
): LeagueOverviewData {
  const own = rankOf(ranked, uid);
  return {
    state: 'READY',
    ...weekFields(week),
    leagueTier,
    groupId,
    groupSize: ranked.length,
    ownRank: own.rank,
    lp: own.lp,
    promotionZone: promotionZone(leagueTier, ranked.length, own),
    rows: ranked.map(({ rank, userId, lp, wins }) => {
      const profile = profiles.get(userId);
      if (profile === undefined) {
        throw inconsistent();
      }
      const { avatarPath } = profile;
      return {
        rank,
        isSelf: userId === uid,
        userId,
        username: requireValue(profile['username'], isText),
        avatarPath: avatarPath === null ? null : requireValue(avatarPath, isText),
        title: requireValue(profile['title'], isText),
        lp,
        wins,
      };
    }),
  };
}

/** Null while the week is not completely closed, so nothing shows early. */
export function toHistoryItem(
  { seasonId, leagueTier, lp, finalResult }: LeagueMembership,
  season: StoredFields | undefined,
): LeagueHistoryItemData | null {
  if (season === undefined) {
    throw inconsistent();
  }
  const { status, ...week } = toLeagueSeason(seasonId, season);
  if (status !== 'CLOSED') {
    return null;
  }
  if (finalResult === null) {
    throw inconsistent();
  }
  const { finalRank, transition, nextTier, finalizedAt } = finalResult;
  return {
    ...weekFields(week),
    leagueTier,
    lp,
    finalRank,
    transition,
    nextTier,
    finalizedAt: finalizedAt.toISOString(),
  };
}
