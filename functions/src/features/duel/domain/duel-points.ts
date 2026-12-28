import type { LpDelta } from '../../../core/contract/league-points.js';
import { LP_OF, pointEventIdOf, toPointEvent } from '../../../core/contract/league-points.js';
import type { LeagueMembership } from '../../../core/contract/league-records.js';
import { membershipPath } from '../../../core/contract/league-records.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type { RecordsById } from '../../../core/contract/stored-record.js';
import { inconsistent, requireThat } from '../../../core/contract/stored-record.js';
import { seasonWeekAt } from '../../../core/keys/season-week.js';
import { outcomeOf } from './duel-gains.js';
import type { DuelParticipant, DuelRecord } from './duel-record.js';

/** What the duel gave the player in the league. */
export interface DuelPoints {
  readonly lpDelta: LpDelta;
  /** The week that received the points; null when there are none to give. */
  readonly seasonId: string | null;
}

const NO_POINTS: DuelPoints = { lpDelta: 0, seasonId: null };

const givesPoints = ({ type, status }: DuelRecord): boolean =>
  type === 'RANKED' && status === 'RESOLVED';

export const pointEventIdsOf = (duel: DuelRecord): readonly string[] =>
  givesPoints(duel) ? duel.participantIds.map((uid) => pointEventIdOf(duel.duelId, uid)) : [];

/**
 * The event and the weekly score of one player at the verdict. A loss gives
 * an event too, but only a gain moves the time the score was reached.
 */
export function pointWrites(
  duel: DuelRecord,
  { userId, correctCount }: DuelParticipant,
  membership: LeagueMembership | undefined,
  now: Date,
): readonly DocumentWrite[] {
  const outcome = outcomeOf(duel, userId);
  if (outcome === null || membership === undefined) {
    throw inconsistent();
  }
  const { membershipId, seasonId } = membership;
  const delta = LP_OF[outcome];
  const counters = {
    WIN: { wins: membership.wins + 1 },
    DRAW: { draws: membership.draws + 1 },
    LOSS: { losses: membership.losses + 1 },
  };
  return [
    {
      kind: 'create',
      path: `league_point_events/${pointEventIdOf(duel.duelId, userId)}`,
      fields: {
        duelId: duel.duelId,
        userId,
        seasonId,
        membershipId,
        outcome,
        resolutionType: duel.resolutionType,
        delta,
        correctCount,
        appliedAt: now,
      },
    },
    {
      kind: 'update',
      path: membershipPath(membershipId),
      fields: {
        ...counters[outcome],
        lp: membership.lp + delta,
        correctCount: membership.correctCount + correctCount,
        ...(delta > 0 ? { lpReachedAt: now } : {}),
        updatedAt: now,
      },
    },
  ];
}

/**
 * The own points as the events prove them. Every remaining player needs an
 * event that agrees with the verdict, otherwise nothing is shown.
 */
export function pointsOf(
  duel: DuelRecord,
  own: DuelParticipant,
  participants: readonly DuelParticipant[],
  events: RecordsById,
): DuelPoints {
  const { resolvedAt } = duel;
  if (!givesPoints(duel) || resolvedAt === null) {
    return NO_POINTS;
  }
  const { seasonId } = seasonWeekAt(resolvedAt);
  requireThat(participants.length === duel.participantIds.length);
  for (const { userId, correctCount, retained } of participants) {
    const eventId = pointEventIdOf(duel.duelId, userId);
    const event = toPointEvent(eventId, events.get(eventId));
    requireThat(
      event.duelId === duel.duelId &&
        event.userId === userId &&
        event.seasonId === seasonId &&
        event.outcome === (retained?.outcome ?? outcomeOf(duel, userId)) &&
        event.resolutionType === duel.resolutionType &&
        event.correctCount === correctCount &&
        event.appliedAt.getTime() === resolvedAt.getTime(),
    );
  }
  const outcome = own.retained?.outcome ?? outcomeOf(duel, own.userId);
  requireThat(outcome !== null && (own.retained?.seasonId ?? seasonId) === seasonId);
  return { lpDelta: LP_OF[outcome], seasonId };
}
