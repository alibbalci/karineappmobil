import type { DocumentWrite } from './operation-record.js';
import type { StoredFields } from './stored-record.js';
import { requireStatistics } from './study-progress.js';

/** What a badge can be measured by; also its `criterionType` (PDD-04 8.4). */
export type AchievementMetric =
  | 'COMPLETED_PRACTICE'
  | 'DUEL_CORRECT'
  | 'RANKED_WIN_STREAK'
  | 'STUDY_STREAK'
  | 'DISTINCT_CORRECT'
  | 'LEAGUE_TIER';

/** One value that the caller's transaction has just made true. */
export interface AchievementEvent {
  readonly metric: AchievementMetric;
  readonly value: number;
  /** The answer, session, duel or season behind it. */
  readonly sourceEventId: string;
}

/** One document of the caller's transaction by its full path. */
export interface AwardReader {
  document(path: string): Promise<StoredFields | null>;
}

/**
 * Gives the writes of every title and badge the events reach, each at most
 * once per user. It only reads, so it fits into any transaction before the
 * writes. The achievements feature implements it; the composition root injects
 * it into the features whose results count.
 */
export type AwardAchievements = (
  reader: AwardReader,
  uid: string,
  events: readonly AchievementEvent[],
  now: Date,
) => Promise<readonly DocumentWrite[]>;

/** What changed `user_statistics` fields mean for titles and badges. */
export function studyEvents(
  before: StoredFields | null,
  change: StoredFields,
  sourceEventId: string,
): readonly AchievementEvent[] {
  const old = requireStatistics(before);
  const next = requireStatistics({ ...before, ...change });
  const events: AchievementEvent[] = [];
  if (next.distinctCorrectCount > old.distinctCorrectCount) {
    const value = next.distinctCorrectCount;
    events.push({ metric: 'DISTINCT_CORRECT', value, sourceEventId });
  }
  if (next.lastActivityDayKey !== old.lastActivityDayKey) {
    events.push({ metric: 'STUDY_STREAK', value: next.currentStreak, sourceEventId });
  }
  return events;
}
