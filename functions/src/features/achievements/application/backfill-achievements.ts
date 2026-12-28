import type { AwardAchievements } from '../../../core/contract/achievement-events.js';
import { toPointEvent } from '../../../core/contract/league-points.js';
import { toLeagueMembership } from '../../../core/contract/league-records.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import { toPracticeSession } from '../../../core/contract/practice-session-record.js';
import { requireStatistics } from '../../../core/contract/study-progress.js';
import type { ProvenEvent } from '../domain/proven-events.js';
import {
  firstCompletion,
  firstHighPromotion,
  firstStudyStreak,
  firstWinStreak,
} from '../domain/proven-events.js';
import type { BackfillStore, HistoryReader } from './achievement-store.js';
import { resolvedSeats } from './resolved-seats.js';

const PAGE_SIZE = 100;

export interface BackfillServices {
  readonly store: BackfillStore;
  readonly clock: () => Date;
  readonly awardAchievements: AwardAchievements;
}

export interface BackfillReport {
  readonly userCount: number;
  readonly changedCount: number;
  readonly failedCount: number;
}

/**
 * Gives the titles and badges that older records already prove. Each user has
 * an own transaction, and what was awarded before is never given again.
 */
export async function backfillAchievements(services: BackfillServices): Promise<BackfillReport> {
  const report = { userCount: 0, changedCount: 0, failedCount: 0 };
  let previous: string | null = null;
  do {
    const uids: readonly string[] = await services.store.userIdsAfter(previous, PAGE_SIZE);
    for (const uid of uids) {
      report.userCount += 1;
      try {
        const written = await services.store.write((reader) => awardsOf(services, reader, uid));
        report.changedCount += written > 0 ? 1 : 0;
      } catch {
        report.failedCount += 1;
      }
    }
    previous = uids.length === PAGE_SIZE ? (uids.at(-1) ?? null) : null;
  } while (previous !== null);
  return report;
}

async function awardsOf(
  { awardAchievements, clock }: BackfillServices,
  reader: HistoryReader,
  uid: string,
): Promise<readonly DocumentWrite[]> {
  const [user, profile] = await Promise.all([
    reader.document(`users/${uid}`),
    reader.document(`public_profiles/${uid}`),
  ]);
  if (user?.['status'] !== 'ACTIVE' || profile === null) {
    return [];
  }
  const events = await provenEvents(reader, uid, clock());
  const writes = await Promise.all(
    events.map(({ at, ...event }) => awardAchievements(reader, uid, [event], at)),
  );
  return writes.flat();
}

async function provenEvents(
  reader: HistoryReader,
  uid: string,
  now: Date,
): Promise<readonly ProvenEvent[]> {
  const [stored, sessions, points, days, memberships, perfect] = await Promise.all([
    reader.document(`user_statistics/${uid}`),
    reader.practiceSessions(uid),
    reader.pointEvents(uid),
    reader.dailyActivity(uid),
    reader.memberships(uid),
    firstPerfectDuel(reader, uid),
  ]);
  const { distinctCorrectCount } = requireStatistics(stored);
  return [
    firstCompletion(sessions.map(({ id, fields }) => toPracticeSession(id, fields))),
    perfect,
    firstWinStreak(points.map(({ id, fields }) => ({ id, event: toPointEvent(id, fields) }))),
    firstStudyStreak(days),
    firstHighPromotion(memberships.map(({ id, fields }) => toLeagueMembership(id, fields))),
    // No record says when the threshold was passed, so this counts from now.
    {
      metric: 'DISTINCT_CORRECT' as const,
      value: distinctCorrectCount,
      sourceEventId: uid,
      at: now,
    },
  ].filter((event) => event !== null);
}

async function firstPerfectDuel(reader: HistoryReader, uid: string): Promise<ProvenEvent | null> {
  let first: ProvenEvent | null = null;
  for await (const { duelId, resolvedAt } of resolvedSeats(reader, uid, 5)) {
    if (first === null || resolvedAt.getTime() < first.at.getTime()) {
      first = { metric: 'DUEL_CORRECT', value: 5, sourceEventId: duelId, at: resolvedAt };
    }
  }
  return first;
}
