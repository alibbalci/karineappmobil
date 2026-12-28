import type { LeagueMembership } from '../../../core/contract/league-records.js';
import {
  membershipIdOf,
  openMembershipOf,
  seasonPath,
  toLeagueGroup,
} from '../../../core/contract/league-records.js';
import { requireThat } from '../../../core/contract/stored-record.js';
import { seasonWeekAt } from '../../../core/keys/season-week.js';
import type { DuelReader } from './duel-store.js';

export type WeekMemberships = ReadonlyMap<string, LeagueMembership>;

/**
 * The places of all `uids` in the open week of `now`, or null while one is
 * missing. Reading the season here makes a verdict and the weekly closing
 * exclude each other.
 */
export async function readWeekMemberships(
  reader: DuelReader,
  uids: readonly string[],
  now: Date,
): Promise<WeekMemberships | null> {
  const week = seasonWeekAt(now);
  const [season, stored] = await Promise.all([
    reader.document(seasonPath(week.seasonId)),
    reader.byIds(
      'league_memberships',
      uids.map((uid) => membershipIdOf(week.seasonId, uid)),
    ),
  ]);
  const found = uids.flatMap((uid) => {
    const fields = stored.get(membershipIdOf(week.seasonId, uid)) ?? null;
    const membership = openMembershipOf(week, uid, season, fields);
    return membership === null ? [] : [membership];
  });
  if (found.length < uids.length) {
    return null;
  }
  const groups = await reader.byIds(
    'league_groups',
    found.map(({ groupId }) => groupId),
  );
  for (const { groupId, seasonId, leagueTier } of found) {
    const group = toLeagueGroup(groupId, groups.get(groupId) ?? null);
    requireThat(group.isOpen && group.seasonId === seasonId && group.leagueTier === leagueTier);
  }
  return new Map(found.map((membership) => [membership.userId, membership]));
}
