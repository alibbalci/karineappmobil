import { promotionZone, rankGroup, rankOf } from '../../../core/contract/league-ranking.js';
import type { LeagueMembership } from '../../../core/contract/league-records.js';
import {
  isLeagueTier,
  toLeagueGroup,
  toLeagueMembership,
} from '../../../core/contract/league-records.js';
import type { StoredFields, StoredRecord } from '../../../core/contract/stored-record.js';
import type { SeasonWeek } from '../../../core/keys/season-week.js';
import type { LeagueStanding } from './home-overview.js';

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

/** The own row of the ranking that the league page shows as a whole. */
export function readyStanding(
  { userId, seasonId, groupId, leagueTier }: LeagueMembership,
  group: StoredFields | null,
  members: readonly StoredRecord[],
): LeagueStanding {
  const ranked = rankGroup(
    toLeagueGroup(groupId, group),
    members.map(({ id, fields }) => toLeagueMembership(id, fields)),
  );
  const own = rankOf(ranked, userId);
  return {
    state: 'READY',
    leagueTier,
    seasonId,
    lp: own.lp,
    rank: own.rank,
    groupSize: ranked.length,
    promotionZone: promotionZone(leagueTier, ranked.length, own),
  };
}
