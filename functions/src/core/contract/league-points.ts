import { key } from '../keys/key.js';
import type { StoredFields } from './stored-record.js';
import { dateOf, isCount, isInstant, isText, requireThat, requireValue } from './stored-record.js';

/** League points of one ranked result (PDD-11 8.6). */
export const LP_OF = { WIN: 3, DRAW: 1, LOSS: 0 } as const;

export type PointOutcome = keyof typeof LP_OF;
export type LpDelta = (typeof LP_OF)[PointOutcome];

/** `league_point_events/{eventId}` of PDD-04 7.4. */
export interface PointEvent {
  readonly duelId: string;
  readonly userId: string;
  readonly seasonId: string;
  readonly membershipId: string;
  readonly outcome: PointOutcome;
  readonly resolutionType: 'NORMAL' | 'FORFEIT';
  readonly delta: LpDelta;
  readonly correctCount: number;
  readonly appliedAt: Date;
}

/** One duel gives one user at most one event, also for zero points. */
export const pointEventIdOf = (duelId: string, uid: string): string =>
  key('league-point', duelId, uid);

const isOutcome = (value: unknown): value is PointOutcome =>
  value === 'WIN' || value === 'DRAW' || value === 'LOSS';
const isResolution = (value: unknown): value is PointEvent['resolutionType'] =>
  value === 'NORMAL' || value === 'FORFEIT';

export function toPointEvent(eventId: string, fields: StoredFields | undefined): PointEvent {
  requireThat(fields !== undefined);
  const outcome = requireValue(fields['outcome'], isOutcome);
  const event: PointEvent = {
    duelId: requireValue(fields['duelId'], isText),
    userId: requireValue(fields['userId'], isText),
    seasonId: requireValue(fields['seasonId'], isText),
    membershipId: requireValue(fields['membershipId'], isText),
    outcome,
    resolutionType: requireValue(fields['resolutionType'], isResolution),
    delta: LP_OF[outcome],
    correctCount: requireValue(fields['correctCount'], isCount),
    appliedAt: dateOf(requireValue(fields['appliedAt'], isInstant)),
  };
  requireThat(fields['delta'] === event.delta);
  requireThat(eventId === pointEventIdOf(event.duelId, event.userId));
  return event;
}

/** Wins since the last other result; `events` are the newest first. */
export function winStreakOf(events: readonly PointEvent[]): number {
  const end = events.findIndex(({ outcome }) => outcome !== 'WIN');
  return end < 0 ? events.length : end;
}
