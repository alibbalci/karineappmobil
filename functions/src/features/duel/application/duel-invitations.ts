import { isActiveCourse, readCoursePool } from '../../../core/contract/course-pool.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type { StoredFields } from '../../../core/contract/stored-record.js';
import { instantOf } from '../../../core/contract/stored-record.js';
import { toQuestionProgress } from '../../../core/contract/study-progress.js';
import { AppError } from '../../../core/errors/app-error.js';
import { countUse } from '../domain/abuse-window.js';
import type { DuelBoard } from '../domain/duel-board.js';
import { INVITATION_MS, isOverdue, recipientOf } from '../domain/duel-board.js';
import type { DuelLobbyItemData, DuelOpponentData } from '../domain/duel-data.js';
import { FRIENDLY_LIMIT, toLobbyItem, toOpponent } from '../domain/duel-data.js';
import { accept, reject, withdraw } from '../domain/duel-moves.js';
import { selectDuelQuestions } from '../domain/duel-questions.js';
import type { DuelRecord } from '../domain/duel-record.js';
import { duelPath, participantIdOf, toFriendlyDuel, toParticipant } from '../domain/duel-record.js';
import { moveDuel, noticeWrites, settleDuel, slotWrite } from './commit-duel.js';
import type { DuelContext, DuelEffect, DuelRequest, DuelScope } from './duel-request.js';
import { runCountedRead, runMutation } from './duel-request.js';
import {
  describeDuel,
  readBoard,
  readOwnDuel,
  readSlotDuels,
  slotsOf,
  viewerOf,
} from './load-duel.js';

export type OpponentInput = { readonly username: string };
export type InvitationInput = {
  readonly opponentUserId: string;
  readonly opponentUsername: string;
  readonly courseId: string;
};
export type ResponseInput = { readonly duelId: string; readonly decision: 'ACCEPT' | 'REJECT' };
export type DuelInput = { readonly duelId: string };

/** Slots that only wait for a verdict; it is given first, then we retry. */
class OverdueSlots extends Error {
  readonly duelIds: readonly string[];

  constructor(duelIds: readonly string[]) {
    super('overdue slots');
    this.duelIds = duelIds;
  }
}

const SLOT_ATTEMPTS = 3;

/** Each overdue duel gets its own transaction (PDD-DUEL-001 7). */
async function withSettledSlots<T>(context: DuelContext, work: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await work();
    } catch (error) {
      if (!(error instanceof OverdueSlots) || attempt === SLOT_ATTEMPTS) {
        throw error;
      }
      for (const duelId of error.duelIds) {
        await settleDuel(context, duelId);
      }
    }
  }
}

function requireSettled(duels: readonly DuelRecord[], now: Date): void {
  const overdue = duels.filter((duel) => isOverdue(duel, now));
  if (overdue.length > 0) {
    throw new OverdueSlots(overdue.map(({ duelId }) => duelId));
  }
}

/** The one answer for every account that cannot be invited (PDD-11 7.2). */
async function findProfile(
  { reader, uid }: DuelScope<unknown>,
  username: string,
): Promise<{ readonly userId: string; readonly profile: StoredFields } | null> {
  const userId = (await reader.document(`usernames/${username}`))?.['uid'];
  if (typeof userId !== 'string' || userId === uid) {
    return null;
  }
  const [health, profile] = await Promise.all([
    reader.accountHealth(userId),
    reader.document(`public_profiles/${userId}`),
  ]);
  return health === 'ACTIVE' && profile?.['username'] === username ? { userId, profile } : null;
}

/** Every valid search counts, also one that finds nobody. */
export function findDuelOpponent(
  context: DuelContext,
  parse: () => DuelRequest<OpponentInput>,
): Promise<DuelOpponentData> {
  return runCountedRead(context, parse, async (scope) => {
    const now = context.clock();
    const abuseWindows = countUse(scope.user['abuseWindows'], 'opponentLookup', now);
    const found = await findProfile(scope, scope.input.username);
    return {
      writes: [slotWrite(scope.uid, { abuseWindows }, now)],
      respond: () => {
        if (found === null) {
          throw new AppError('OPPONENT_UNAVAILABLE');
        }
        return toOpponent(found.userId, found.profile);
      },
    };
  });
}

export function createDuelInvitation(
  context: DuelContext,
  parse: () => DuelRequest<InvitationInput>,
): Promise<DuelLobbyItemData> {
  return withSettledSlots(context, () =>
    runMutation(
      context,
      { functionName: 'createDuelInvitation', maintenanceOf: () => 'BLOCK_NEW' },
      parse,
      (scope) => invite(context, scope),
      (scope, duelId) => describeOwnDuel(context, scope, duelId),
    ),
  );
}

async function invite(
  context: DuelContext,
  scope: DuelScope<InvitationInput>,
): Promise<DuelEffect<DuelLobbyItemData>> {
  const { reader, uid, user, input } = scope;
  const { opponentUserId, opponentUsername, courseId } = input;
  const opponent = await findProfile(scope, opponentUsername);
  if (opponent?.userId !== opponentUserId) {
    throw new AppError('OPPONENT_UNAVAILABLE');
  }
  if (!(await isActiveCourse(reader, courseId))) {
    throw new AppError('RESOURCE_NOT_FOUND');
  }
  // Both users are read here, so crossing invitations cannot both succeed.
  const opponentUser = await reader.document(`users/${opponentUserId}`);
  const [ownDuels, opponentDuels] = await Promise.all([
    readSlotDuels(reader, uid, slotsOf(user)),
    readSlotDuels(reader, opponentUserId, slotsOf(opponentUser ?? {})),
  ]);
  const now = context.clock();
  const between = opponentDuels.filter(({ participantIds }) => participantIds.includes(uid));
  requireSettled([...ownDuels, ...between], now);
  if (
    between.length > 0 ||
    ownDuels.some(({ participantIds }) => participantIds.includes(opponentUserId))
  ) {
    throw new AppError('DUPLICATE_DUEL');
  }
  if (ownDuels.length >= FRIENDLY_LIMIT) {
    throw new AppError('FRIENDLY_LIMIT_REACHED');
  }
  const abuseWindows = countUse(user['abuseWindows'], 'duelInvite', now);
  const refs = await pickQuestions(context, scope);
  const duelId = context.newDuelId();
  const { duelFields, participantFields } = initialDocuments(duelId, uid, input, refs, now);
  const duel = toFriendlyDuel(duelId, stored(duelFields));
  if (duel === null) {
    throw new AppError('INTERNAL_ERROR');
  }
  const participantOf = (userId: string) =>
    toParticipant(duel, userId, stored(participantFields(userId)));
  const slots = [...slotsOf(user), duelId];
  const viewer = {
    uid,
    now,
    isMaintenance: false,
    hasFreeSlot: slots.length < FRIENDLY_LIMIT,
  };
  const item = toLobbyItem(
    duel,
    participantOf(uid),
    participantOf(opponentUserId),
    toOpponent(opponentUserId, opponent.profile),
    viewer,
  );
  return {
    duelId,
    isAccepted: true,
    resultMeta: {},
    writes: [
      { kind: 'create', path: duelPath(duelId), fields: duelFields },
      ...duel.participantIds.map((userId): DocumentWrite => ({
        kind: 'create',
        path: `duel_participants/${participantIdOf(duelId, userId)}`,
        fields: participantFields(userId),
      })),
      slotWrite(uid, { activeFriendlyDuelIds: slots, abuseWindows }, now),
      ...(await noticeWrites(reader, null, duel, new Map(), now)),
    ],
    respond: () => item,
  };
}

/** New documents hold dates; the record readers expect stored times. */
const stored = (fields: StoredFields): StoredFields =>
  Object.fromEntries(
    Object.entries(fields).map(([name, value]) => [
      name,
      value instanceof Date ? instantOf(value) : value,
    ]),
  );

type QuestionRefs = readonly { readonly questionId: string; readonly versionId: string }[];

async function pickQuestions(
  { randomInt, reportEvent }: DuelContext,
  { reader, uid, input: { opponentUserId, courseId } }: DuelScope<InvitationInput>,
): Promise<QuestionRefs> {
  const { questions } = await readCoursePool(reader, courseId, () => {
    reportEvent('DUEL_CANDIDATE_INVALID');
  });
  const ids = questions.map(({ questionId }) => questionId);
  const histories = await Promise.all(
    [uid, opponentUserId].map((userId) => reader.byIds(`users/${userId}/question_progress`, ids)),
  );
  const answeredBy = (questionId: string) =>
    histories.filter((history) => {
      const progress = toQuestionProgress(history.get(questionId));
      return progress.answeredCount + progress.duelAnsweredCount > 0;
    }).length;
  return selectDuelQuestions(questions, answeredBy, randomInt).map(({ questionId, versionId }) => ({
    questionId,
    versionId,
  }));
}

/** Every field of PDD-04 6.1 and 6.2. */
function initialDocuments(
  duelId: string,
  uid: string,
  { opponentUserId, courseId }: InvitationInput,
  questionRefs: QuestionRefs,
  now: Date,
) {
  const duelFields = {
    type: 'FRIENDLY',
    courseId,
    participantIds: [uid, opponentUserId],
    deletedParticipantCount: 0,
    initiatorId: uid,
    questionRefs,
    questionVersionIds: questionRefs.map(({ versionId }) => versionId),
    status: 'PENDING_ACCEPTANCE',
    invitationExpiresAt: new Date(now.getTime() + INVITATION_MS),
    acceptedAt: null,
    completionDeadlineAt: null,
    resolutionType: null,
    winnerId: null,
    cancellationReason: null,
    createdAt: now,
    updatedAt: now,
    resolvedAt: null,
  };
  const participantFields = (userId: string) => ({
    duelId,
    userId,
    status: 'NOT_STARTED',
    currentIndex: 0,
    currentQuestionStartedAt: null,
    currentQuestionDeadlineAt: null,
    correctCount: 0,
    wrongCount: 0,
    blankCount: 0,
    startedAt: null,
    completedAt: null,
    updatedAt: now,
    retainedResult: null,
  });
  return { duelFields, participantFields };
}

export function respondToDuelInvitation(
  context: DuelContext,
  parse: () => DuelRequest<ResponseInput>,
): Promise<DuelLobbyItemData> {
  return withSettledSlots(context, () =>
    runMutation(
      context,
      {
        functionName: 'respondToDuelInvitation',
        maintenanceOf: ({ decision }) => (decision === 'ACCEPT' ? 'BLOCK_NEW' : 'ALLOW_EXISTING'),
      },
      parse,
      (scope) =>
        answerInvitation(context, scope, async (board, now) => {
          const { reader, uid, user, input } = scope;
          if (recipientOf(board.duel) !== uid) {
            throw new AppError('ACCESS_DENIED');
          }
          if (input.decision === 'REJECT') {
            return reject(board, now);
          }
          const accepted = accept(board, now);
          const slotDuels = await readSlotDuels(reader, uid, slotsOf(user));
          requireSettled(slotDuels, now);
          if (slotDuels.length >= FRIENDLY_LIMIT) {
            throw new AppError('FRIENDLY_LIMIT_REACHED');
          }
          return accepted;
        }),
      (scope, duelId) => describeOwnDuel(context, scope, duelId),
    ),
  );
}

export function cancelDuelInvitation(
  context: DuelContext,
  parse: () => DuelRequest<DuelInput>,
): Promise<DuelLobbyItemData> {
  return runMutation(
    context,
    { functionName: 'cancelDuelInvitation', maintenanceOf: () => 'ALLOW_EXISTING' },
    parse,
    (scope) =>
      answerInvitation(context, scope, (board, now) => {
        if (board.duel.initiatorId !== scope.uid) {
          throw new AppError('ACCESS_DENIED');
        }
        return withdraw(board, now);
      }),
    (scope, duelId) => describeOwnDuel(context, scope, duelId),
  );
}

async function answerInvitation(
  context: DuelContext,
  scope: DuelScope<DuelInput>,
  move: (board: DuelBoard, now: Date) => DuelBoard | Promise<DuelBoard>,
): Promise<DuelEffect<DuelLobbyItemData>> {
  const { duelId } = scope.input;
  const { board, refusal, now, writes } = await moveDuel(context, scope, duelId, move);
  if (refusal !== null) {
    return refusedEffect(duelId, writes, refusal);
  }
  const { uid, isMaintenance } = scope;
  // An answered invitation cannot be accepted again, so slots do not matter.
  const viewer = { uid, now, isMaintenance, hasFreeSlot: false };
  const item = await describeDuel(scope.reader, board, viewer);
  return { duelId, isAccepted: true, resultMeta: {}, writes, respond: () => item };
}

/** What time decided is stored first; only then the caller is refused. */
export function refusedEffect(
  duelId: string,
  writes: readonly DocumentWrite[],
  refusal: AppError,
): DuelEffect<never> {
  return {
    duelId,
    isAccepted: false,
    resultMeta: {},
    writes,
    respond: () => {
      throw refusal;
    },
  };
}

/** The current view for a repeated request; it changes nothing. */
async function describeOwnDuel(
  { clock }: DuelContext,
  scope: DuelScope<unknown>,
  duelId: string,
): Promise<DuelLobbyItemData> {
  const board = await readBoard(scope.reader, await readOwnDuel(scope, duelId));
  return describeDuel(scope.reader, board, await viewerOf(scope, clock()));
}
