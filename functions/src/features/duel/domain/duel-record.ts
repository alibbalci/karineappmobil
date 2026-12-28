import type { QuestionRef } from '../../../core/contract/practice-session-record.js';
import type { AnswerResult, OptionKey } from '../../../core/contract/question-content.js';
import { isOptionKey } from '../../../core/contract/question-content.js';
import type { StoredFields } from '../../../core/contract/stored-record.js';
import {
  dateOf,
  isCount,
  isFields,
  isInstant,
  isList,
  isText,
  requireThat,
  requireValue,
} from '../../../core/contract/stored-record.js';
import { key } from '../../../core/keys/key.js';

export const QUESTION_COUNT = 5;

const STATUSES = ['PENDING_ACCEPTANCE', 'ACTIVE', 'RESOLVED', 'CANCELLED'] as const;
const PROGRESS = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'] as const;
const RESOLUTIONS = ['NORMAL', 'FORFEIT'] as const;
const OUTCOMES = ['WIN', 'DRAW', 'LOSS'] as const;
const RESULTS = ['CORRECT', 'WRONG', 'BLANK'] as const satisfies readonly AnswerResult[];
const CANCELLATION_REASONS = [
  'INVITE_REJECTED',
  'INVITE_WITHDRAWN',
  'INVITE_EXPIRED',
  'BOTH_INCOMPLETE',
  'CONTENT_WITHDRAWN',
  'ACCOUNT_SUSPENDED',
  'ACCOUNT_DELETED',
] as const;

export type DuelStatus = (typeof STATUSES)[number];
export type DuelProgress = (typeof PROGRESS)[number];
export type DuelResolution = (typeof RESOLUTIONS)[number];
export type DuelOutcome = (typeof OUTCOMES)[number];
export type DuelCancellation = (typeof CANCELLATION_REASONS)[number];

/** `duels/{duelId}` of PDD-04 6.1, FRIENDLY only. */
export interface DuelRecord {
  readonly duelId: string;
  readonly courseId: string;
  /** Two users, or only the remaining one after an account deletion. */
  readonly participantIds: readonly string[];
  readonly initiatorId: string | null;
  readonly questionRefs: readonly QuestionRef[];
  readonly status: DuelStatus;
  readonly createdAt: Date;
  readonly invitationExpiresAt: Date;
  readonly acceptedAt: Date | null;
  readonly completionDeadlineAt: Date | null;
  readonly resolutionType: DuelResolution | null;
  readonly winnerId: string | null;
  readonly cancellationReason: DuelCancellation | null;
  readonly resolvedAt: Date | null;
}

/** `duel_participants/{participantId}` of PDD-04 6.2. */
export interface DuelParticipant {
  readonly userId: string;
  readonly status: DuelProgress;
  readonly currentIndex: number;
  readonly questionStartedAt: Date | null;
  readonly questionDeadlineAt: Date | null;
  readonly correctCount: number;
  readonly wrongCount: number;
  readonly blankCount: number;
  readonly startedAt: Date | null;
  readonly completedAt: Date | null;
  /** The kept outcome once the opponent's account was deleted (PDD-06 5.4). */
  readonly retainedOutcome: DuelOutcome | null;
}

/** `duel_answers/{answerId}` of PDD-04 6.3. */
export interface DuelAnswer {
  readonly questionIndex: number;
  readonly selectedOptionKey: OptionKey | null;
  readonly result: AnswerResult;
  readonly questionStartedAt: Date;
  readonly questionDeadlineAt: Date;
  readonly lockedAt: Date;
}

export const duelPath = (duelId: string): string => `duels/${duelId}`;
export const participantIdOf = (duelId: string, uid: string): string =>
  key('duel-participant', duelId, uid);
export const answerIdOf = (duelId: string, uid: string, index: number): string =>
  key('duel-answer', duelId, uid, index);

export const isTerminal = ({ status }: Pick<DuelRecord, 'status'>): boolean =>
  status === 'RESOLVED' || status === 'CANCELLED';

export const answeredCountOf = (participant: DuelParticipant): number =>
  participant.correctCount + participant.wrongCount + participant.blankCount;

const isOneOf =
  <T extends string>(allowed: readonly T[]) =>
  (value: unknown): value is T =>
    allowed.some((item) => item === value);

function enumOrNull<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return value === null ? null : requireValue(value, isOneOf(allowed));
}

const requireDate = (value: unknown): Date => dateOf(requireValue(value, isInstant));
const dateOrNull = (value: unknown): Date | null => (value === null ? null : requireDate(value));

/**
 * Reads a friendly duel. A RANKED one belongs to a later task and gives null,
 * so nothing here can show or change it.
 */
export function toFriendlyDuel(duelId: string, fields: StoredFields): DuelRecord | null {
  if (fields['type'] === 'RANKED') {
    return null;
  }
  requireThat(fields['type'] === 'FRIENDLY');
  const { initiatorId, winnerId } = fields;
  const duel: DuelRecord = {
    duelId,
    courseId: requireValue(fields['courseId'], isText),
    participantIds: requireValue(fields['participantIds'], isList).map((uid) =>
      requireValue(uid, isText),
    ),
    initiatorId: initiatorId === null ? null : requireValue(initiatorId, isText),
    questionRefs: requireValue(fields['questionRefs'], isList).map(toQuestionRef),
    status: requireValue(fields['status'], isOneOf(STATUSES)),
    createdAt: requireDate(fields['createdAt']),
    invitationExpiresAt: requireDate(fields['invitationExpiresAt']),
    acceptedAt: dateOrNull(fields['acceptedAt']),
    completionDeadlineAt: dateOrNull(fields['completionDeadlineAt']),
    resolutionType: enumOrNull(fields['resolutionType'], RESOLUTIONS),
    winnerId: winnerId === null ? null : requireValue(winnerId, isText),
    cancellationReason: enumOrNull(fields['cancellationReason'], CANCELLATION_REASONS),
    resolvedAt: dateOrNull(fields['resolvedAt']),
  };
  assertConsistent(duel, requireValue(fields['deletedParticipantCount'], isCount));
  const versionIds = requireValue(fields['questionVersionIds'], isList);
  requireThat(
    versionIds.length === QUESTION_COUNT &&
      duel.questionRefs.every(({ versionId }, index) => versionIds[index] === versionId),
  );
  return duel;
}

function toQuestionRef(value: unknown): QuestionRef {
  const ref = requireValue(value, isFields);
  return {
    questionId: requireValue(ref['questionId'], isText),
    versionId: requireValue(ref['versionId'], isText),
  };
}

function assertConsistent(duel: DuelRecord, deletedParticipantCount: number): void {
  const { participantIds, status, initiatorId, winnerId } = duel;
  const isWhole = deletedParticipantCount === 0;
  requireThat(isWhole || (deletedParticipantCount === 1 && isTerminal(duel)));
  requireThat(
    participantIds.length === 2 - deletedParticipantCount &&
      new Set(participantIds).size === participantIds.length,
  );
  requireThat(initiatorId === null ? !isWhole : participantIds.includes(initiatorId));
  requireThat(winnerId === null || participantIds.includes(winnerId));
  requireThat(
    duel.questionRefs.length === QUESTION_COUNT &&
      new Set(duel.questionRefs.map(({ questionId }) => questionId)).size === QUESTION_COUNT,
  );
  requireThat((duel.acceptedAt === null) === (duel.completionDeadlineAt === null));
  requireThat(status !== 'PENDING_ACCEPTANCE' || duel.acceptedAt === null);
  requireThat((status !== 'ACTIVE' && status !== 'RESOLVED') || duel.acceptedAt !== null);
  requireThat((duel.resolutionType !== null) === (status === 'RESOLVED'));
  requireThat(winnerId === null || status === 'RESOLVED');
  requireThat((duel.cancellationReason !== null) === (status === 'CANCELLED'));
  requireThat((duel.resolvedAt !== null) === isTerminal(duel));
}

export function toParticipant(
  duel: DuelRecord,
  userId: string,
  fields: StoredFields,
): DuelParticipant {
  requireThat(fields['duelId'] === duel.duelId && fields['userId'] === userId);
  const participant: DuelParticipant = {
    userId,
    status: requireValue(fields['status'], isOneOf(PROGRESS)),
    currentIndex: requireValue(fields['currentIndex'], isCount),
    questionStartedAt: dateOrNull(fields['currentQuestionStartedAt']),
    questionDeadlineAt: dateOrNull(fields['currentQuestionDeadlineAt']),
    correctCount: requireValue(fields['correctCount'], isCount),
    wrongCount: requireValue(fields['wrongCount'], isCount),
    blankCount: requireValue(fields['blankCount'], isCount),
    startedAt: dateOrNull(fields['startedAt']),
    completedAt: dateOrNull(fields['completedAt']),
    retainedOutcome: toRetainedOutcome(duel, fields['retainedResult']),
  };
  const { status, currentIndex, questionStartedAt, questionDeadlineAt } = participant;
  const answered = answeredCountOf(participant);
  requireThat((questionStartedAt === null) === (questionDeadlineAt === null));
  requireThat(questionStartedAt === null || (status === 'IN_PROGRESS' && !isTerminal(duel)));
  requireThat((participant.startedAt === null) === (status === 'NOT_STARTED'));
  requireThat((participant.completedAt !== null) === (status === 'COMPLETED'));
  requireThat(
    status === 'COMPLETED'
      ? answered === QUESTION_COUNT && currentIndex === QUESTION_COUNT - 1
      : answered === currentIndex && currentIndex < QUESTION_COUNT,
  );
  requireThat(status !== 'NOT_STARTED' || currentIndex === 0);
  return participant;
}

/** Present exactly on a resolved duel whose opponent was deleted. */
function toRetainedOutcome(duel: DuelRecord, value: unknown): DuelOutcome | null {
  const isRetained = duel.status === 'RESOLVED' && duel.participantIds.length === 1;
  requireThat((value !== null) === isRetained);
  if (value === null) {
    return null;
  }
  const retained = requireValue(value, isFields);
  requireThat(
    retained['resolutionType'] === duel.resolutionType &&
      retained['lpDelta'] === 0 &&
      retained['seasonId'] === null,
  );
  return requireValue(retained['outcome'], isOneOf(OUTCOMES));
}

export function toDuelAnswer(
  duel: DuelRecord,
  userId: string,
  questionIndex: number,
  fields: StoredFields,
): DuelAnswer {
  const ref = duel.questionRefs[questionIndex];
  const { selectedOptionKey } = fields;
  requireThat(
    fields['duelId'] === duel.duelId &&
      fields['userId'] === userId &&
      fields['questionIndex'] === questionIndex &&
      ref !== undefined &&
      fields['questionId'] === ref.questionId &&
      fields['versionId'] === ref.versionId,
  );
  const answer: DuelAnswer = {
    questionIndex,
    selectedOptionKey:
      selectedOptionKey === null ? null : requireValue(selectedOptionKey, isOptionKey),
    result: requireValue(fields['result'], isOneOf(RESULTS)),
    questionStartedAt: requireDate(fields['questionStartedAt']),
    questionDeadlineAt: requireDate(fields['questionDeadlineAt']),
    lockedAt: requireDate(fields['lockedAt']),
  };
  requireThat((answer.selectedOptionKey === null) === (answer.result === 'BLANK'));
  return answer;
}
