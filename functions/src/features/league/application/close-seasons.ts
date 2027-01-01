import { rankGroup } from '../../../core/contract/league-ranking.js';
import {
  groupPath,
  seasonPath,
  toLeagueGroup,
  toLeagueSeason,
} from '../../../core/contract/league-records.js';
import { requireThat } from '../../../core/contract/stored-record.js';
import { assertPointsMatch, closingWrites, promotionsOf } from '../domain/league-closing.js';
import type { ClosingServices, LeagueServices } from './enroll-member.js';
import { readMembers } from './enroll-member.js';
import type { LeagueReader } from './league-store.js';

/** One round closes at most this many groups, each in its own transaction. */
export const BATCH_LIMIT = 100;

export interface ClosingReport {
  readonly closedSeasonCount: number;
  readonly closedGroupCount: number;
  readonly failedCount: number;
}

/**
 * One round of the weekly closing (PDD-11 9.4), oldest week first. A group
 * that contradicts its points stays open and keeps its season from closing;
 * the others go on. Whatever is left is taken by the next round. Nothing new
 * starts once `isInTime` says no.
 */
export async function closeDueSeasons(
  services: ClosingServices,
  isInTime: () => boolean = () => true,
): Promise<ClosingReport> {
  const { store, clock } = services;
  const report = { closedSeasonCount: 0, closedGroupCount: 0, failedCount: 0 };
  let left = BATCH_LIMIT;
  for (const seasonId of await store.dueSeasonIds(clock(), BATCH_LIMIT)) {
    if (!isInTime()) {
      break;
    }
    try {
      await startClosing(services, seasonId);
      const groupIds = left > 0 ? await store.openGroupIds(seasonId, left) : [];
      left -= groupIds.length;
      for (const groupId of groupIds) {
        if (!isInTime()) {
          return report;
        }
        const isClosed = await closeGroup(services, seasonId, groupId).then(
          () => true,
          () => false,
        );
        report[isClosed ? 'closedGroupCount' : 'failedCount'] += 1;
      }
      // A later week may only follow when this one is completely decided.
      if (!(await finishClosing(services, seasonId))) {
        break;
      }
      report.closedSeasonCount += 1;
    } catch {
      report.failedCount += 1;
      break;
    }
  }
  return report;
}

const readSeason = async (reader: LeagueReader, seasonId: string) => {
  const fields = await reader.document(seasonPath(seasonId));
  requireThat(fields !== null);
  return toLeagueSeason(seasonId, fields);
};

/** From here on no enrollment or point can enter the old week. */
function startClosing({ store, clock }: LeagueServices, seasonId: string): Promise<void> {
  return store.write(async (reader) => {
    const { status, endsAt } = await readSeason(reader, seasonId);
    const isDue = status === 'OPEN' && clock().getTime() >= endsAt.getTime();
    return {
      writes: isDue
        ? [{ kind: 'update', path: seasonPath(seasonId), fields: { status: 'CLOSING' } }]
        : [],
      result: undefined,
    };
  });
}

function closeGroup(
  { store, clock, awardAchievements }: ClosingServices,
  seasonId: string,
  groupId: string,
): Promise<void> {
  return store.write(async (reader) => {
    const [{ status }, stored, members] = await Promise.all([
      readSeason(reader, seasonId),
      reader.document(groupPath(groupId)),
      readMembers(reader, groupId),
    ]);
    const group = toLeagueGroup(groupId, stored);
    if (status !== 'CLOSING' || !group.isOpen) {
      return { writes: [], result: undefined };
    }
    requireThat(group.seasonId === seasonId);
    const ranked = rankGroup(group, members);
    const events = await Promise.all(
      members.map(({ membershipId }) => reader.pointEvents(membershipId)),
    );
    members.forEach((member, index) => {
      assertPointsMatch(member, events[index] ?? []);
    });
    const profiles = await reader.byIds(
      'public_profiles',
      members.map(({ userId }) => userId),
    );
    const now = clock();
    const awards = await Promise.all(
      promotionsOf(group, ranked)
        .filter(({ userId }) => profiles.has(userId))
        .map(({ userId, event }) => awardAchievements(reader, userId, [event], now)),
    );
    const writes = closingWrites(group, ranked, (uid) => profiles.has(uid), now);
    return { writes: [...writes, ...awards.flat()], result: undefined };
  });
}

/** Whether the season is closed now. */
function finishClosing({ store, clock }: LeagueServices, seasonId: string): Promise<boolean> {
  return store.write(async (reader) => {
    const [{ status }, hasOpenGroup] = await Promise.all([
      readSeason(reader, seasonId),
      reader.hasOpenGroup(seasonId),
    ]);
    if (status !== 'CLOSING' || hasOpenGroup) {
      return { writes: [], result: status === 'CLOSED' };
    }
    const fields = { status: 'CLOSED', closedAt: clock() };
    return {
      writes: [{ kind: 'update', path: seasonPath(seasonId), fields }],
      result: true,
    };
  });
}
