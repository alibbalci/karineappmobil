import type { AccountHealth } from '../../../core/auth/account-health.js';
import type { Suspension } from '../../../core/auth/suspension.js';
import { isStillSuspended } from '../../../core/auth/suspension.js';
import type { AchievementEvent } from '../../../core/contract/achievement-events.js';
import { studyEvents } from '../../../core/contract/achievement-events.js';
import { toPointEvent, winStreakOf } from '../../../core/contract/league-points.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type { StoredFields } from '../../../core/contract/stored-record.js';
import { isText, requireValue } from '../../../core/contract/stored-record.js';
import { nextActivity } from '../../../core/contract/study-progress.js';
import { AppError } from '../../../core/errors/app-error.js';
import { dayKeyAt } from '../../../core/keys/day-key.js';
import type { DuelBoard, DuelSeat } from '../domain/duel-board.js';
import { awaitsVerdict, cancel, giveVerdict, recipientOf, settle } from '../domain/duel-board.js';
import { outcomeOf, progressGain, statisticsGain } from '../domain/duel-gains.js';
import { noticesOf, notificationWrite } from '../domain/duel-notification.js';
import { pointWrites } from '../domain/duel-points.js';
import type { DuelAnswer, DuelParticipant, DuelRecord } from '../domain/duel-record.js';
import {
  answerIdOf,
  duelPath,
  isTerminal,
  participantIdOf,
  toDuel,
} from '../domain/duel-record.js';
import type { DuelScope, DuelServices } from './duel-request.js';
import type { DuelReader } from './duel-store.js';
import { readBoard, readHealths, readOwnDuel, slotsOf } from './load-duel.js';
import type { WeekMemberships } from './week-memberships.js';
import { readWeekMemberships } from './week-memberships.js';

/** The longest row of wins that any badge asks for, without the new one. */
const WINS_BEFORE = 4;

export interface DuelMove {
  /** The duel after this move, or after what time decided when refused. */
  readonly board: DuelBoard;
  readonly refusal: AppError | null;
  readonly now: Date;
  readonly writes: readonly DocumentWrite[];
}

interface Decision {
  readonly board: DuelBoard;
  /** Where the points of a ranked verdict go; null without one. */
  readonly memberships: WeekMemberships | null;
}

/**
 * Settles the board. A due ranked verdict is given only when both players
 * have a place in this week's league; until then the duel stays active.
 */
async function decide(
  reader: DuelReader,
  board: DuelBoard,
  healthOf: ReadonlyMap<string, AccountHealth>,
  now: Date,
): Promise<Decision> {
  const settled = settle(board, now, healthOf);
  const memberships = awaitsVerdict(settled, now)
    ? await readWeekMemberships(reader, settled.duel.participantIds, now)
    : null;
  return { board: memberships === null ? settled : giveVerdict(settled, now), memberships };
}

/**
 * Settles the caller's duel, makes the move and settles again, so that the
 * last answer also gives the verdict. A refused move keeps what time decided.
 */
export async function moveDuel(
  services: DuelServices,
  scope: DuelScope<unknown>,
  duelId: string,
  move: (board: DuelBoard, now: Date) => DuelBoard | Promise<DuelBoard>,
): Promise<DuelMove> {
  const { reader, uid } = scope;
  const duel = await readOwnDuel(scope, duelId);
  const before = await readBoard(reader, duel);
  const healthOf = await readHealths(reader, duel, uid);
  const now = services.clock();
  const settled = await decide(reader, before, healthOf, now);
  let decision = settled;
  let refusal: AppError | null = null;
  try {
    const moved = await decide(reader, await move(settled.board, now), healthOf, now);
    decision = { ...moved, memberships: moved.memberships ?? settled.memberships };
  } catch (error) {
    if (!(error instanceof AppError) || error.code === 'INTERNAL_ERROR') {
      throw error;
    }
    refusal = error;
  }
  const writes = await writesOf(services, reader, before, decision, healthOf, now);
  return { board: decision.board, refusal, now, writes };
}

/**
 * Lets time decide about one duel without a caller; repeating it is safe.
 * Gives the players whose ranked verdict still waits for the league.
 */
export function settleDuel(services: DuelServices, duelId: string): Promise<readonly string[]> {
  return services.store.write(async (reader) => {
    const fields = await reader.document(duelPath(duelId));
    const duel = fields === null ? null : toDuel(duelId, fields);
    if (duel === null || isTerminal(duel)) {
      return { writes: [], respond: () => [] };
    }
    const before = await readBoard(reader, duel);
    const healthOf = await readHealths(reader, duel, null);
    const now = services.clock();
    const decision = await decide(reader, before, healthOf, now);
    const waiting = awaitsVerdict(decision.board, now) ? duel.participantIds : [];
    return {
      writes: await writesOf(services, reader, before, decision, healthOf, now),
      respond: () => waiting,
    };
  });
}

/**
 * Cancels one open duel of a suspended user, whatever time would have decided.
 * Gives false once the suspension is not the current one any more.
 */
export function cancelSuspendedDuel(
  services: DuelServices,
  duelId: string,
  suspension: Suspension,
): Promise<boolean> {
  const { uid } = suspension;
  return services.store.write(async (reader) => {
    const user = await reader.document(`users/${uid}`);
    if (!isStillSuspended(user, suspension)) {
      return { writes: [], respond: () => false };
    }
    const fields = await reader.document(duelPath(duelId));
    const duel = fields === null ? null : toDuel(duelId, fields);
    if (duel === null || isTerminal(duel) || !duel.participantIds.includes(uid)) {
      return { writes: [], respond: () => true };
    }
    const before = await readBoard(reader, duel);
    const now = services.clock();
    const board = cancel(before, 'ACCOUNT_SUSPENDED', now);
    const decision = { board, memberships: null };
    const writes = await writesOf(services, reader, before, decision, new Map(), now);
    return { writes, respond: () => true };
  });
}

/** Every document that differs between the two boards, with its effects. */
async function writesOf(
  services: DuelServices,
  reader: DuelReader,
  before: DuelBoard,
  { board: after, memberships }: Decision,
  healthOf: ReadonlyMap<string, AccountHealth>,
  now: Date,
): Promise<readonly DocumentWrite[]> {
  const { duel } = after;
  const changes = after.seats.map((seat, index) => ({ seat, previous: before.seats[index] }));
  const perSeat = await Promise.all(
    changes.map(async ({ seat, previous }) => {
      const added = seat.answers.slice(previous?.answers.length ?? 0);
      return [
        ...(seat === previous ? [] : [participantWrite(duel, seat, now)]),
        ...added.map((answer) => answerWrite(duel, seat.participant.userId, answer)),
        ...(await gainWrites(services, reader, before.duel, duel, seat, added, now)),
        ...(memberships === null
          ? []
          : pointWrites(duel, seat.participant, memberships.get(seat.participant.userId), now)),
        ...(await slotWrites(reader, before.duel, duel, seat.participant.userId, now)),
      ];
    }),
  );
  return [
    ...(duel === before.duel ? [] : [duelWrite(duel, now)]),
    ...perSeat.flat(),
    ...(await noticeWrites(reader, before.duel, duel, healthOf, now)),
  ];
}

const duelWrite = (duel: DuelRecord, now: Date): DocumentWrite => ({
  kind: 'update',
  path: duelPath(duel.duelId),
  fields: {
    status: duel.status,
    acceptedAt: duel.acceptedAt,
    completionDeadlineAt: duel.completionDeadlineAt,
    resolutionType: duel.resolutionType,
    winnerId: duel.winnerId,
    cancellationReason: duel.cancellationReason,
    resolvedAt: duel.resolvedAt,
    updatedAt: now,
  },
});

const participantWrite = (
  { duelId }: DuelRecord,
  { participant }: DuelSeat,
  now: Date,
): DocumentWrite => ({
  kind: 'update',
  path: `duel_participants/${participantIdOf(duelId, participant.userId)}`,
  fields: {
    status: participant.status,
    currentIndex: participant.currentIndex,
    currentQuestionStartedAt: participant.questionStartedAt,
    currentQuestionDeadlineAt: participant.questionDeadlineAt,
    correctCount: participant.correctCount,
    wrongCount: participant.wrongCount,
    blankCount: participant.blankCount,
    startedAt: participant.startedAt,
    completedAt: participant.completedAt,
    updatedAt: now,
  },
});

const answerWrite = (
  { duelId, questionRefs }: DuelRecord,
  userId: string,
  answer: DuelAnswer,
): DocumentWrite => ({
  kind: 'create',
  path: `duel_answers/${answerIdOf(duelId, userId, answer.questionIndex)}`,
  fields: { duelId, userId, ...questionRefs[answer.questionIndex], ...answer },
});

/**
 * The study day of a new choice, and all counters once at the verdict. Titles
 * and badges follow the same change, so nothing correct shows before it.
 */
async function gainWrites(
  { awardAchievements }: DuelServices,
  reader: DuelReader,
  before: DuelRecord,
  after: DuelRecord,
  { participant, answers }: DuelSeat,
  added: readonly DuelAnswer[],
  now: Date,
): Promise<readonly DocumentWrite[]> {
  const { userId } = participant;
  const chosen = added.find(({ result }) => result !== 'BLANK');
  const isResolvedNow = before.status !== 'RESOLVED' && after.status === 'RESOLVED';
  if (chosen === undefined && !isResolvedNow) {
    return [];
  }
  const studyDay = chosen === undefined ? null : dayKeyAt(chosen.lockedAt);
  const answered = isResolvedNow ? answers.filter(({ result }) => result !== 'BLANK') : [];
  const questionIdAt = (index: number) => after.questionRefs[index]?.questionId ?? '';
  const activityPath = `users/${userId}/daily_activity/${studyDay ?? ''}`;
  const [statistics, activity, progress] = await Promise.all([
    reader.document(`user_statistics/${userId}`),
    studyDay === null ? null : reader.document(activityPath),
    reader.byIds(
      `users/${userId}/question_progress`,
      answered.map(({ questionIndex }) => questionIdAt(questionIndex)),
    ),
  ]);
  const gains = answered.map((answer) => {
    const questionId = questionIdAt(answer.questionIndex);
    const stored = progress.get(questionId);
    return { questionId, exists: stored !== undefined, ...progressGain(answer, stored, now) };
  });
  const writes: DocumentWrite[] = gains.map(({ questionId, exists, fields }) => ({
    kind: exists ? 'update' : 'create',
    path: `users/${userId}/question_progress/${questionId}`,
    fields,
  }));
  if (chosen !== undefined) {
    writes.push({
      kind: activity === null ? 'create' : 'update',
      path: activityPath,
      fields: nextActivity(activity, 'duelAnsweredCount', chosen.lockedAt),
    });
  }
  const gain = {
    studyDay,
    verdict: isResolvedNow ? { duel: after, uid: userId } : null,
    firstCorrectCount: gains.filter(({ isFirstCorrect }) => isFirstCorrect).length,
  };
  const fields = statisticsGain(statistics, gain, now);
  const events = [
    ...studyEvents(statistics, fields, after.duelId),
    ...(isResolvedNow ? await verdictEvents(reader, after, participant) : []),
  ];
  return [
    ...writes,
    { kind: 'update', path: `user_statistics/${userId}`, fields },
    ...(await awardAchievements(reader, userId, events, now)),
  ];
}

/** What a verdict proves beyond the counters. */
async function verdictEvents(
  reader: DuelReader,
  duel: DuelRecord,
  { userId, status, correctCount }: DuelParticipant,
): Promise<readonly AchievementEvent[]> {
  const sourceEventId = duel.duelId;
  const events: AchievementEvent[] = [];
  if (status === 'COMPLETED') {
    events.push({ metric: 'DUEL_CORRECT', value: correctCount, sourceEventId });
  }
  if (duel.type === 'RANKED' && outcomeOf(duel, userId) === 'WIN') {
    // A user has one ranked duel at a time, so this win is the newest result.
    const earlier = await reader.latestPointEvents(userId, WINS_BEFORE);
    const streak = winStreakOf(earlier.map(({ id, fields }) => toPointEvent(id, fields)));
    events.push({ metric: 'RANKED_WIN_STREAK', value: streak + 1, sourceEventId });
  }
  return events;
}

/** The recipient's slot starts with the acceptance; the end frees both. */
async function slotWrites(
  reader: DuelReader,
  before: DuelRecord,
  after: DuelRecord,
  uid: string,
  now: Date,
): Promise<readonly DocumentWrite[]> {
  const isAcceptance = before.acceptedAt === null && after.acceptedAt !== null;
  const isEnd = !isTerminal(before) && isTerminal(after);
  if (!isEnd && !(isAcceptance && recipientOf(after) === uid)) {
    return [];
  }
  const user = await reader.document(`users/${uid}`);
  if (user === null) {
    return [];
  }
  if (after.type === 'RANKED') {
    return user['activeRankedDuelId'] === after.duelId
      ? [slotWrite(uid, { activeRankedDuelId: null }, now)]
      : [];
  }
  const others = slotsOf(user).filter((id) => id !== after.duelId);
  const slots = isEnd ? others : [...others, after.duelId];
  return slots.length === slotsOf(user).length
    ? []
    : [slotWrite(uid, { activeFriendlyDuelIds: slots }, now)];
}

export const slotWrite = (uid: string, fields: StoredFields, now: Date): DocumentWrite => ({
  kind: 'update',
  path: `users/${uid}`,
  fields: { ...fields, updatedAt: now },
});

export async function noticeWrites(
  reader: DuelReader,
  before: DuelRecord | null,
  after: DuelRecord,
  healthOf: ReadonlyMap<string, AccountHealth>,
  now: Date,
): Promise<readonly DocumentWrite[]> {
  return Promise.all(
    noticesOf(before, after, healthOf).map(async (notice) => {
      const { aboutUserId } = notice;
      const profile =
        aboutUserId === null ? null : await reader.document(`public_profiles/${aboutUserId}`);
      const username = profile === null ? null : requireValue(profile['username'], isText);
      return notificationWrite(after, notice, username, now);
    }),
  );
}
