import { APP_TIME_ZONE } from '../keys/day-key.js';
import { key } from '../keys/key.js';
import type { SeasonWeek } from '../keys/season-week.js';
import { seasonWeekAt } from '../keys/season-week.js';
import type { Instant, StoredFields } from './stored-record.js';
import {
  dateOf,
  isCount,
  isInstant,
  isInteger,
  isText,
  requireThat,
  requireValue,
} from './stored-record.js';

/** From the lowest to the highest tier. */
export const LEAGUE_TIERS = ['SULH', 'ASLIYE', 'ISTINAF', 'YARGITAY', 'GENEL_KURUL'] as const;
const SEASON_STATUSES = ['OPEN', 'CLOSING', 'CLOSED'] as const;
const TRANSITIONS = ['PROMOTED', 'DEMOTED', 'STAYED'] as const;

export type LeagueTier = (typeof LEAGUE_TIERS)[number];
export type SeasonStatus = (typeof SEASON_STATUSES)[number];
export type LeagueTransition = (typeof TRANSITIONS)[number];

export const FIRST_TIER: LeagueTier = 'SULH';
export const GROUP_CAPACITY = 8;

const isOneOf =
  <T extends string>(allowed: readonly T[]) =>
  (value: unknown): value is T =>
    allowed.some((item) => item === value);

export const isLeagueTier = isOneOf(LEAGUE_TIERS);

export const seasonPath = (seasonId: string): string => `league_seasons/${seasonId}`;
export const groupPath = (groupId: string): string => `league_groups/${groupId}`;
export const membershipPath = (membershipId: string): string =>
  `league_memberships/${membershipId}`;
export const membershipIdOf = (seasonId: string, uid: string): string =>
  key('league-membership', seasonId, uid);
export const groupIdOf = (seasonId: string, tier: LeagueTier, groupNumber: number): string =>
  key('league-group', seasonId, tier, groupNumber);

/** `league_seasons/{seasonId}` of PDD-04 7.1. */
export interface LeagueSeason extends SeasonWeek {
  readonly status: SeasonStatus;
}

/** `league_groups/{groupId}` of PDD-04 7.2. */
export interface LeagueGroup {
  readonly groupId: string;
  readonly seasonId: string;
  readonly leagueTier: LeagueTier;
  readonly groupNumber: number;
  readonly memberCount: number;
  readonly isOpen: boolean;
}

/** What the weekly closing decided about one member. */
export interface FinalResult {
  readonly finalRank: number;
  readonly transition: LeagueTransition;
  readonly nextTier: LeagueTier;
  readonly finalizedAt: Date;
}

/** `league_memberships/{membershipId}` of PDD-04 7.3. */
export interface LeagueMembership {
  readonly membershipId: string;
  readonly seasonId: string;
  readonly groupId: string;
  readonly userId: string;
  readonly leagueTier: LeagueTier;
  readonly lp: number;
  readonly wins: number;
  readonly draws: number;
  readonly losses: number;
  readonly correctCount: number;
  readonly lpReachedAt: Instant;
  /** Null until the week is closed. */
  readonly finalResult: FinalResult | null;
}

/** Start and end always belong to the calendar week the ID names. */
export function toLeagueSeason(seasonId: string, fields: StoredFields): LeagueSeason {
  const startsAt = dateOf(requireValue(fields['startsAt'], isInstant));
  const endsAt = dateOf(requireValue(fields['endsAt'], isInstant));
  const week = seasonWeekAt(startsAt);
  requireThat(
    week.seasonId === seasonId &&
      week.startsAt.getTime() === startsAt.getTime() &&
      week.endsAt.getTime() === endsAt.getTime() &&
      fields['timeZone'] === APP_TIME_ZONE,
  );
  return { ...week, status: requireValue(fields['status'], isOneOf(SEASON_STATUSES)) };
}

export function toLeagueGroup(groupId: string, fields: StoredFields | null): LeagueGroup {
  requireThat(fields !== null);
  const group: LeagueGroup = {
    groupId,
    seasonId: requireValue(fields['seasonId'], isText),
    leagueTier: requireValue(fields['leagueTier'], isLeagueTier),
    groupNumber: requireValue(fields['groupNumber'], isInteger),
    memberCount: requireValue(fields['memberCount'], isCount),
    isOpen: fields['status'] === 'OPEN',
  };
  requireThat(group.isOpen || fields['status'] === 'CLOSED');
  requireThat(fields['capacity'] === GROUP_CAPACITY && group.memberCount <= GROUP_CAPACITY);
  requireThat(groupId === groupIdOf(group.seasonId, group.leagueTier, group.groupNumber));
  return group;
}

export function toLeagueMembership(membershipId: string, fields: StoredFields): LeagueMembership {
  const membership: LeagueMembership = {
    membershipId,
    seasonId: requireValue(fields['seasonId'], isText),
    groupId: requireValue(fields['groupId'], isText),
    userId: requireValue(fields['userId'], isText),
    leagueTier: requireValue(fields['leagueTier'], isLeagueTier),
    lp: requireValue(fields['lp'], isCount),
    wins: requireValue(fields['wins'], isCount),
    draws: requireValue(fields['draws'], isCount),
    losses: requireValue(fields['losses'], isCount),
    correctCount: requireValue(fields['correctCount'], isCount),
    lpReachedAt: requireValue(fields['lpReachedAt'], isInstant),
    finalResult: toFinalResult(fields),
  };
  requireThat(membershipId === membershipIdOf(membership.seasonId, membership.userId));
  return membership;
}

/** The four closing fields are set together or not at all. */
function toFinalResult(fields: StoredFields): FinalResult | null {
  const { finalRank, transition, nextTier, finalizedAt } = fields;
  if (finalizedAt === null) {
    requireThat(finalRank === null && transition === null && nextTier === null);
    return null;
  }
  const rank = requireValue(finalRank, isCount);
  requireThat(rank >= 1 && rank <= GROUP_CAPACITY);
  return {
    finalRank: rank,
    transition: requireValue(transition, isOneOf(TRANSITIONS)),
    nextTier: requireValue(nextTier, isLeagueTier),
    finalizedAt: dateOf(requireValue(finalizedAt, isInstant)),
  };
}

/**
 * The own membership that counts right now, or null while the week is not
 * open for the user yet. A record that contradicts its week is an error.
 */
export function openMembershipOf(
  { seasonId }: SeasonWeek,
  uid: string,
  season: StoredFields | null,
  membership: StoredFields | null,
): LeagueMembership | null {
  if (season === null || toLeagueSeason(seasonId, season).status !== 'OPEN') {
    return null;
  }
  if (membership === null) {
    return null;
  }
  const own = toLeagueMembership(membershipIdOf(seasonId, uid), membership);
  requireThat(own.userId === uid && own.seasonId === seasonId && own.finalResult === null);
  return own;
}
