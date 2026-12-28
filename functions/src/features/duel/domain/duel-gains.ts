import type { StoredFields } from '../../../core/contract/stored-record.js';
import { dateOf } from '../../../core/contract/stored-record.js';
import {
  increment,
  nextStreak,
  requireStatistics,
  toQuestionProgress,
} from '../../../core/contract/study-progress.js';
import type { DuelAnswer, DuelOutcome, DuelRecord } from './duel-record.js';

/** The result for one player; null while there is none. */
export function outcomeOf(duel: DuelRecord, uid: string): DuelOutcome | null {
  if (duel.status !== 'RESOLVED') {
    return null;
  }
  if (duel.winnerId === null) {
    return 'DRAW';
  }
  return duel.winnerId === uid ? 'WIN' : 'LOSS';
}

/** What a resolved duel adds to the player's knowledge of each question. */
export function progressGain(
  answer: DuelAnswer,
  stored: StoredFields | undefined,
  now: Date,
): { readonly fields: StoredFields; readonly isFirstCorrect: boolean } {
  const before = toQuestionProgress(stored);
  const isCorrect = answer.result === 'CORRECT';
  const last = before.lastDuelAnsweredAt === null ? null : dateOf(before.lastDuelAnsweredAt);
  const duelFields = {
    duelAnsweredCount: before.duelAnsweredCount + 1,
    lastDuelAnsweredAt:
      last !== null && last.getTime() > answer.lockedAt.getTime() ? last : answer.lockedAt,
    hasCorrectDuel: before.hasCorrectDuel || isCorrect,
    updatedAt: now,
  };
  return {
    fields:
      stored === undefined
        ? {
            practiceAnsweredCount: 0,
            lastPracticeAnsweredAt: null,
            hasCorrectPractice: false,
            ...duelFields,
          }
        : duelFields,
    isFirstCorrect: isCorrect && !before.hasCorrectPractice && !before.hasCorrectDuel,
  };
}

const COUNTERS = {
  NORMAL: { WIN: ['wins'], DRAW: ['draws'], LOSS: ['losses'] },
  FORFEIT: { WIN: ['wins', 'forfeitWins'], DRAW: [], LOSS: ['losses', 'forfeitLosses'] },
} as const;

/**
 * The changed `user_statistics` fields. The study day counts when an answer is
 * accepted and stays even if the duel is cancelled later (PDD-11 9.6). Each
 * type of duel has its own counters.
 */
export function statisticsGain(
  stored: StoredFields | null,
  gain: {
    readonly studyDay: string | null;
    readonly verdict: { readonly duel: DuelRecord; readonly uid: string } | null;
    readonly firstCorrectCount: number;
  },
  now: Date,
): StoredFields {
  const statistics = requireStatistics(stored);
  const streak = gain.studyDay === null ? {} : nextStreak(statistics, gain.studyDay);
  if (gain.verdict === null) {
    return { ...streak, updatedAt: now };
  }
  const { duel, uid } = gain.verdict;
  const outcome = outcomeOf(duel, uid);
  const names: readonly string[] =
    outcome === null || duel.resolutionType === null ? [] : COUNTERS[duel.resolutionType][outcome];
  const mode = duel.type === 'RANKED' ? 'ranked' : 'friendly';
  return {
    ...streak,
    [mode]: names.reduce(increment, statistics[mode]),
    distinctCorrectCount: statistics.distinctCorrectCount + gain.firstCorrectCount,
    updatedAt: now,
  };
}
