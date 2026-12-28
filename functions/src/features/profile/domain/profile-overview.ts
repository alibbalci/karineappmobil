import type { ReadyAccount } from '../../../core/auth/ready-account.js';
import type { LeagueTier } from '../../../core/contract/league-records.js';
import { isLeagueTier } from '../../../core/contract/league-records.js';
import type { StoredFields } from '../../../core/contract/stored-record.js';
import {
  isCount,
  isText,
  requireThat,
  requireValue,
} from '../../../core/contract/stored-record.js';
import type { UserStatistics } from '../../../core/contract/study-progress.js';
import { requireStatistics, visibleStreak } from '../../../core/contract/study-progress.js';
import type { TitleCode, TitleProgressData } from '../../../core/contract/title-progress.js';
import { titleProgress } from '../../../core/contract/title-progress.js';
import type { AnswerTotals } from './answer-totals.js';
import { answerTotals, percentOf } from './answer-totals.js';
import type { CoursePerformanceData } from './course-performance.js';

/** The `data` object of PDD-11 4.3, field by field. */
export interface ProfileData {
  readonly firstName: string;
  readonly lastName: string;
  readonly username: string;
  /** Only the owner ever receives it; it is not stored in Firestore. */
  readonly email: string;
  readonly avatarPath: string | null;
  readonly leagueTier: LeagueTier;
  readonly title: TitleCode;
  readonly membershipPlan: 'FREE';
}

export interface PracticeTotalsData extends AnswerTotals {
  readonly completedSessionCount: number;
  readonly abandonedSessionCount: number;
}

export interface DuelTotalsData {
  readonly wins: number;
  readonly draws: number;
  readonly losses: number;
  readonly forfeitWins: number;
  readonly forfeitLosses: number;
  readonly totalCount: number;
  readonly winRatePercent: number | null;
}

export interface ProfileOverviewData {
  readonly profile: ProfileData;
  readonly practice: PracticeTotalsData;
  readonly friendly: DuelTotalsData;
  readonly ranked: DuelTotalsData;
  readonly streak: { readonly currentDays: number; readonly lastActivityDayKey: string | null };
  readonly titleProgress: TitleProgressData;
  readonly coursePerformance: readonly CoursePerformanceData[];
}

/** Forfeits are already part of the wins and losses. */
function duelTotals(counters: StoredFields): DuelTotalsData {
  const count = (name: string) => requireValue(counters[name], isCount);
  const [wins, draws, losses] = [count('wins'), count('draws'), count('losses')];
  const [forfeitWins, forfeitLosses] = [count('forfeitWins'), count('forfeitLosses')];
  requireThat(forfeitWins <= wins && forfeitLosses <= losses);
  const totalCount = wins + draws + losses;
  return {
    wins,
    draws,
    losses,
    forfeitWins,
    forfeitLosses,
    totalCount,
    winRatePercent: percentOf(wins, totalCount),
  };
}

function practiceTotals({ practice }: UserStatistics): PracticeTotalsData {
  return {
    ...answerTotals(practice),
    completedSessionCount: requireValue(practice['completedSessionCount'], isCount),
    abandonedSessionCount: requireValue(practice['abandonedSessionCount'], isCount),
  };
}

export function toProfileOverview(
  { user, publicProfile }: ReadyAccount,
  email: string,
  storedStatistics: StoredFields | null,
  coursePerformance: readonly CoursePerformanceData[],
  today: string,
): ProfileOverviewData {
  const statistics = requireStatistics(storedStatistics);
  const practice = practiceTotals(statistics);
  // A lost course projection would otherwise look like an untouched course.
  for (const name of ['correctCount', 'wrongCount', 'blankCount'] as const) {
    const sum = coursePerformance.reduce((total, course) => total + course[name], 0);
    requireThat(sum === practice[name]);
  }
  const { avatarPath, title } = publicProfile;
  const progress = titleProgress(title, statistics.distinctCorrectCount);
  requireThat(user['membershipPlan'] === 'FREE');
  return {
    profile: {
      firstName: requireValue(user['firstName'], isText),
      lastName: requireValue(user['lastName'], isText),
      username: requireValue(user['username'], isText),
      email,
      avatarPath: avatarPath === null ? null : requireValue(avatarPath, isText),
      leagueTier: requireValue(publicProfile['leagueTier'], isLeagueTier),
      title: progress.currentTitle,
      membershipPlan: 'FREE',
    },
    practice,
    friendly: duelTotals(statistics.friendly),
    ranked: duelTotals(statistics.ranked),
    streak: {
      currentDays: visibleStreak(statistics, today),
      lastActivityDayKey: statistics.lastActivityDayKey,
    },
    titleProgress: progress,
    coursePerformance,
  };
}
