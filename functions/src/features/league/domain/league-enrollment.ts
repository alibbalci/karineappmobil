import type {
  LeagueGroup,
  LeagueMembership,
  LeagueTier,
} from '../../../core/contract/league-records.js';
import {
  GROUP_CAPACITY,
  groupIdOf,
  groupPath,
  membershipIdOf,
  membershipPath,
  seasonPath,
} from '../../../core/contract/league-records.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import { instantOf } from '../../../core/contract/stored-record.js';
import { APP_TIME_ZONE } from '../../../core/keys/day-key.js';
import type { SeasonWeek } from '../../../core/keys/season-week.js';

/** Every field of PDD-04 7.1. */
export const newSeasonWrite = (
  { seasonId, startsAt, endsAt }: SeasonWeek,
  now: Date,
): DocumentWrite => ({
  kind: 'create',
  path: seasonPath(seasonId),
  fields: {
    startsAt,
    endsAt,
    timeZone: APP_TIME_ZONE,
    status: 'OPEN',
    createdAt: now,
    closedAt: null,
  },
});

/** The group that `uid` enters: one with room, or the next new one. */
export function groupWithNewMember(
  seasonId: string,
  leagueTier: LeagueTier,
  withRoom: LeagueGroup | null,
  lastGroupNumber: number,
): LeagueGroup {
  if (withRoom !== null) {
    return { ...withRoom, memberCount: withRoom.memberCount + 1 };
  }
  const groupNumber = lastGroupNumber + 1;
  return {
    groupId: groupIdOf(seasonId, leagueTier, groupNumber),
    seasonId,
    leagueTier,
    groupNumber,
    memberCount: 1,
    isOpen: true,
  };
}

/** A new group with every field of PDD-04 7.2, or only its new size. */
export const groupWrite = (
  { groupId, seasonId, leagueTier, groupNumber, memberCount }: LeagueGroup,
  now: Date,
): DocumentWrite =>
  memberCount > 1
    ? { kind: 'update', path: groupPath(groupId), fields: { memberCount } }
    : {
        kind: 'create',
        path: groupPath(groupId),
        fields: {
          seasonId,
          leagueTier,
          groupNumber,
          capacity: GROUP_CAPACITY,
          memberCount,
          status: 'OPEN',
          createdAt: now,
          closedAt: null,
        },
      };

/** A new week starts at zero for everybody. */
export const newMembership = (
  { seasonId, groupId, leagueTier }: LeagueGroup,
  userId: string,
  now: Date,
): LeagueMembership => ({
  membershipId: membershipIdOf(seasonId, userId),
  seasonId,
  groupId,
  userId,
  leagueTier,
  lp: 0,
  wins: 0,
  draws: 0,
  losses: 0,
  correctCount: 0,
  lpReachedAt: instantOf(now),
  finalResult: null,
});

/** Every field of PDD-04 7.3. */
export const newMembershipWrite = (
  { membershipId, seasonId, groupId, userId, leagueTier }: LeagueMembership,
  now: Date,
): DocumentWrite => ({
  kind: 'create',
  path: membershipPath(membershipId),
  fields: {
    seasonId,
    groupId,
    userId,
    leagueTier,
    lp: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    correctCount: 0,
    lpReachedAt: now,
    joinedAt: now,
    updatedAt: now,
    finalRank: null,
    transition: null,
    nextTier: null,
    finalizedAt: null,
  },
});

export const profileTierWrite = (
  uid: string,
  leagueTier: LeagueTier,
  now: Date,
): DocumentWrite => ({
  kind: 'update',
  path: `public_profiles/${uid}`,
  fields: { leagueTier, updatedAt: now },
});
