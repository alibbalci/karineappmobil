import type { AchievementEvent } from '../../../core/contract/achievement-events.js';
import type { PointEvent } from '../../../core/contract/league-points.js';
import type { LeagueMembership } from '../../../core/contract/league-records.js';
import { LEAGUE_TIERS } from '../../../core/contract/league-records.js';
import type { PracticeSessionRecord } from '../../../core/contract/practice-session-record.js';
import type { StoredRecord } from '../../../core/contract/stored-record.js';
import {
  compareInstants,
  dateOf,
  isCount,
  isInstant,
  requireValue,
} from '../../../core/contract/stored-record.js';
import { previousDayKey } from '../../../core/keys/day-key.js';
import { BADGES } from './badge-catalog.js';

/** An event of the past with the trusted time at which it happened. */
export interface ProvenEvent extends AchievementEvent {
  readonly at: Date;
}

const targetOf = (metric: AchievementEvent['metric']): number =>
  BADGES.find(({ criterionType }) => criterionType === metric)?.threshold ?? Infinity;

/** The first completed session. */
export function firstCompletion(sessions: readonly PracticeSessionRecord[]): ProvenEvent | null {
  const [first] = sessions
    .flatMap(({ sessionId, status, finishedAt }) =>
      status === 'COMPLETED' && finishedAt !== null ? [{ sessionId, finishedAt }] : [],
    )
    .sort((left, right) => compareInstants(left.finishedAt, right.finishedAt));
  return first === undefined
    ? null
    : {
        metric: 'COMPLETED_PRACTICE',
        value: 1,
        sourceEventId: first.sessionId,
        at: dateOf(first.finishedAt),
      };
}

/** The win that first completed the row; `events` are the newest first. */
export function firstWinStreak(
  events: readonly { readonly id: string; readonly event: PointEvent }[],
): ProvenEvent | null {
  const target = targetOf('RANKED_WIN_STREAK');
  let value = 0;
  for (const { id, event } of [...events].reverse()) {
    value = event.outcome === 'WIN' ? value + 1 : 0;
    if (value === target) {
      return { metric: 'RANKED_WIN_STREAK', value, sourceEventId: id, at: event.appliedAt };
    }
  }
  return null;
}

/** The day that first completed the streak; `days` are in calendar order. */
export function firstStudyStreak(days: readonly StoredRecord[]): ProvenEvent | null {
  const target = targetOf('STUDY_STREAK');
  let value = 0;
  let last: string | null = null;
  for (const { id, fields } of days) {
    const answers =
      requireValue(fields['practiceAnsweredCount'], isCount) +
      requireValue(fields['duelAnsweredCount'], isCount);
    if (answers === 0) {
      continue;
    }
    value = last === previousDayKey(id) ? value + 1 : 1;
    last = id;
    if (value === target) {
      const at = dateOf(requireValue(fields['firstActivityAt'], isInstant));
      return { metric: 'STUDY_STREAK', value, sourceEventId: id, at };
    }
  }
  return null;
}

/** The first promotion into the tier of the badge or above. */
export function firstHighPromotion(memberships: readonly LeagueMembership[]): ProvenEvent | null {
  const [first] = memberships
    .flatMap(({ seasonId, finalResult }): ProvenEvent[] =>
      finalResult?.transition === 'PROMOTED'
        ? [
            {
              metric: 'LEAGUE_TIER',
              value: LEAGUE_TIERS.indexOf(finalResult.nextTier),
              sourceEventId: seasonId,
              at: finalResult.finalizedAt,
            },
          ]
        : [],
    )
    .filter(({ value }) => value >= targetOf('LEAGUE_TIER'))
    .sort((left, right) => left.at.getTime() - right.at.getTime());
  return first ?? null;
}
