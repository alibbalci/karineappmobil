import type {
  LeagueGroup,
  LeagueMembership,
  LeagueTier,
  LeagueTransition,
} from './league-records.js';
import { GROUP_CAPACITY, LEAGUE_TIERS } from './league-records.js';
import { compareInstants, compareUtf8, requireThat } from './stored-record.js';

const MIN_GROUP_FOR_TRANSITION = 6;
const PROMOTED_RANKS = 3;
const DEMOTED_RANKS = 2;

export type PromotionZone = 'IN_ZONE' | 'OUT_OF_ZONE' | 'NOT_APPLICABLE';

export interface RankedMember extends LeagueMembership {
  /** From 1 on; two members never share a rank. */
  readonly rank: number;
}

/**
 * The whole open group in the approved order of PDD-11 9.2. Home, the league
 * page and the weekly closing all rank here, so they can never disagree.
 */
export function rankGroup(
  group: LeagueGroup,
  members: readonly LeagueMembership[],
): readonly RankedMember[] {
  requireThat(group.isOpen && group.memberCount === members.length);
  requireThat(members.length >= 1 && members.length <= GROUP_CAPACITY);
  requireThat(
    members.every(
      ({ seasonId, groupId, leagueTier, finalResult }) =>
        seasonId === group.seasonId &&
        groupId === group.groupId &&
        leagueTier === group.leagueTier &&
        finalResult === null,
    ),
  );
  requireThat(new Set(members.map(({ userId }) => userId)).size === members.length);
  return [...members].sort(compareMembers).map((member, index) => ({ ...member, rank: index + 1 }));
}

function compareMembers(left: LeagueMembership, right: LeagueMembership): number {
  return (
    right.lp - left.lp ||
    right.wins - left.wins ||
    right.correctCount - left.correctCount ||
    compareInstants(left.lpReachedAt, right.lpReachedAt) ||
    compareUtf8(left.userId, right.userId)
  );
}

export function rankOf(ranked: readonly RankedMember[], uid: string): RankedMember {
  const own = ranked.find(({ userId }) => userId === uid);
  requireThat(own !== undefined);
  return own;
}

/** Where the member stands now; only the closing really promotes. */
export function promotionZone(
  tier: LeagueTier,
  groupSize: number,
  { rank, lp }: Pick<RankedMember, 'rank' | 'lp'>,
): PromotionZone {
  if (groupSize < MIN_GROUP_FOR_TRANSITION || tierAt(tier, 1) === null) {
    return 'NOT_APPLICABLE';
  }
  return rank <= PROMOTED_RANKS && lp > 0 ? 'IN_ZONE' : 'OUT_OF_ZONE';
}

/** The result of the finished week for one member (PDD-11 9.4). */
export function transitionOf(
  tier: LeagueTier,
  groupSize: number,
  member: Pick<RankedMember, 'rank' | 'lp'>,
): { readonly transition: LeagueTransition; readonly nextTier: LeagueTier } {
  const [above, below] = [tierAt(tier, 1), tierAt(tier, -1)];
  if (above !== null && promotionZone(tier, groupSize, member) === 'IN_ZONE') {
    return { transition: 'PROMOTED', nextTier: above };
  }
  const isLast = groupSize >= MIN_GROUP_FOR_TRANSITION && member.rank > groupSize - DEMOTED_RANKS;
  return isLast && below !== null
    ? { transition: 'DEMOTED', nextTier: below }
    : { transition: 'STAYED', nextTier: tier };
}

const tierAt = (tier: LeagueTier, step: 1 | -1): LeagueTier | null =>
  LEAGUE_TIERS[LEAGUE_TIERS.indexOf(tier) + step] ?? null;
