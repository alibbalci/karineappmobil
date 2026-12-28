import type { AwardAchievements } from '../../../core/contract/achievement-events.js';
import type { RankedMember } from '../../../core/contract/league-ranking.js';
import { rankGroup } from '../../../core/contract/league-ranking.js';
import type { LeagueGroup, LeagueMembership } from '../../../core/contract/league-records.js';
import {
  FIRST_TIER,
  groupPath,
  membershipIdOf,
  membershipPath,
  openMembershipOf,
  seasonPath,
  toLeagueGroup,
  toLeagueMembership,
  toLeagueSeason,
} from '../../../core/contract/league-records.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type { StoredFields } from '../../../core/contract/stored-record.js';
import { requireThat } from '../../../core/contract/stored-record.js';
import type { SeasonWeek } from '../../../core/keys/season-week.js';
import { seasonWeekAt } from '../../../core/keys/season-week.js';
import {
  groupWithNewMember,
  groupWrite,
  newMembership,
  newMembershipWrite,
  newSeasonWrite,
  profileTierWrite,
} from '../domain/league-enrollment.js';
import type { LeagueReader, LeagueStore } from './league-store.js';

/** What the league work needs, with or without a caller. */
export interface LeagueServices {
  readonly store: LeagueStore;
  /** Asked again on every transaction attempt. */
  readonly clock: () => Date;
}

/** Only the closing promotes, so only it can earn something. */
export interface ClosingServices extends LeagueServices {
  readonly awardAchievements: AwardAchievements;
}

/** What is stored about one user in the current week. */
export interface OwnWeek {
  readonly week: SeasonWeek;
  readonly season: StoredFields | null;
  readonly membership: LeagueMembership | null;
}

export interface GroupStanding {
  readonly group: LeagueGroup;
  readonly ranked: readonly RankedMember[];
}

export async function readOwnWeek(reader: LeagueReader, uid: string, now: Date): Promise<OwnWeek> {
  const week = seasonWeekAt(now);
  const [season, stored] = await Promise.all([
    reader.document(seasonPath(week.seasonId)),
    reader.document(membershipPath(membershipIdOf(week.seasonId, uid))),
  ]);
  return { week, season, membership: openMembershipOf(week, uid, season, stored) };
}

export async function readStanding(
  reader: LeagueReader,
  { groupId }: LeagueMembership,
): Promise<GroupStanding> {
  const [stored, members] = await Promise.all([
    reader.document(groupPath(groupId)),
    readMembers(reader, groupId),
  ]);
  const group = toLeagueGroup(groupId, stored);
  return { group, ranked: rankGroup(group, members) };
}

export const readMembers = async (
  reader: LeagueReader,
  groupId: string,
): Promise<readonly LeagueMembership[]> =>
  (await reader.groupMembers(groupId)).map(({ id, fields }) => toLeagueMembership(id, fields));

/**
 * Places the user in this week's league (PDD-11 9.2), or gives null while
 * the last week still has to be closed. Group size, membership and profile
 * change together, so a group never gets a ninth member.
 */
export async function enroll(
  reader: LeagueReader,
  uid: string,
  { week, season }: OwnWeek,
  publicProfile: StoredFields,
  now: Date,
): Promise<(GroupStanding & { readonly writes: readonly DocumentWrite[] }) | null> {
  const { seasonId } = week;
  if (season === null) {
    if (await reader.hasUnclosedSeason(now)) {
      return null;
    }
  } else if (toLeagueSeason(seasonId, season).status !== 'OPEN') {
    return null;
  }
  const [latest] = await reader.membershipsAfter(uid, null, 1);
  const previous = latest === undefined ? null : toLeagueMembership(latest.id, latest.fields);
  requireThat(previous === null || previous.userId === uid);
  if (previous !== null && previous.finalResult === null) {
    return null;
  }
  const tier = previous?.finalResult?.nextTier ?? FIRST_TIER;

  const stored = await reader.groupWithRoom(seasonId, tier);
  const withRoom = stored === null ? null : toLeagueGroup(stored.id, stored.fields);
  const last = withRoom === null ? await reader.lastGroup(seasonId, tier) : null;
  const lastNumber = last === null ? 0 : toLeagueGroup(last.id, last.fields).groupNumber;
  const group = groupWithNewMember(seasonId, tier, withRoom, lastNumber);
  // Reading the free path too makes two first members meet in one conflict.
  requireThat(withRoom !== null || (await reader.document(groupPath(group.groupId))) === null);
  const members = withRoom === null ? [] : await readMembers(reader, group.groupId);
  const own = newMembership(group, uid, now);
  return {
    group,
    ranked: rankGroup(group, [...members, own]),
    writes: [
      ...(season === null ? [newSeasonWrite(week, now)] : []),
      groupWrite(group, now),
      newMembershipWrite(own, now),
      ...(publicProfile['leagueTier'] === tier ? [] : [profileTierWrite(uid, tier, now)]),
    ],
  };
}

/**
 * The same enrollment for the internal worker, when a finished ranked duel
 * needs the current week of a player who has not opened the app.
 */
export function enrollInternally({ store, clock }: LeagueServices, uid: string): Promise<void> {
  return store.write(async (reader) => {
    const now = clock();
    const [health, profile, own] = await Promise.all([
      reader.accountHealth(uid),
      reader.document(`public_profiles/${uid}`),
      readOwnWeek(reader, uid, now),
    ]);
    const enrollment =
      health !== 'ACTIVE' || profile === null || own.membership !== null
        ? null
        : await enroll(reader, uid, own, profile, now);
    return { writes: enrollment?.writes ?? [], result: undefined };
  });
}
