import { readCoursePool } from '../../../core/contract/course-pool.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type { StoredFields } from '../../../core/contract/stored-record.js';
import { instantOf } from '../../../core/contract/stored-record.js';
import { toQuestionProgress } from '../../../core/contract/study-progress.js';
import { isOverdue } from '../domain/duel-board.js';
import { selectDuelQuestions } from '../domain/duel-questions.js';
import type { DuelParticipant, DuelRecord } from '../domain/duel-record.js';
import { duelPath, participantIdOf, toDuel, toParticipant } from '../domain/duel-record.js';
import { settleDuel } from './commit-duel.js';
import type { DuelContext, DuelServices } from './duel-request.js';
import type { DuelReader } from './duel-store.js';

/** Slots that only wait for a verdict; it is given first, then we retry. */
export class OverdueSlots extends Error {
  readonly duelIds: readonly string[];

  constructor(duelIds: readonly string[]) {
    super('overdue slots');
    this.duelIds = duelIds;
  }
}

const SLOT_ATTEMPTS = 3;

/** Each overdue duel gets its own transaction (PDD-DUEL-001 7). */
export async function withSettledSlots<T>(
  context: DuelServices,
  work: () => Promise<T>,
): Promise<T> {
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

export function requireSettled(duels: readonly DuelRecord[], now: Date): void {
  const overdue = duels.filter((duel) => isOverdue(duel, now));
  if (overdue.length > 0) {
    throw new OverdueSlots(overdue.map(({ duelId }) => duelId));
  }
}

type QuestionRefs = DuelRecord['questionRefs'];

/** Five shared questions, chosen by what both players answered before. */
export async function pickQuestions(
  { randomInt, reportEvent }: Pick<DuelContext, 'randomInt' | 'reportEvent'>,
  reader: DuelReader,
  courseId: string,
  playerIds: readonly string[],
): Promise<QuestionRefs> {
  const { questions } = await readCoursePool(reader, courseId, () => {
    reportEvent('DUEL_CANDIDATE_INVALID');
  });
  const ids = questions.map(({ questionId }) => questionId);
  const histories = await Promise.all(
    playerIds.map((userId) => reader.byIds(`users/${userId}/question_progress`, ids)),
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

/** What differs between an invitation and a ranked match. */
type DuelStart = Pick<
  DuelRecord,
  | 'type'
  | 'courseId'
  | 'participantIds'
  | 'initiatorId'
  | 'questionRefs'
  | 'status'
  | 'invitationExpiresAt'
  | 'acceptedAt'
  | 'completionDeadlineAt'
>;

/** A new duel with every field of PDD-04 6.1 and 6.2, and how to store it. */
export function buildDuel(
  duelId: string,
  start: DuelStart,
  now: Date,
): {
  readonly duel: DuelRecord;
  readonly participantOf: (userId: string) => DuelParticipant;
  readonly writes: readonly DocumentWrite[];
} {
  const duelFields = {
    ...start,
    deletedParticipantCount: 0,
    questionVersionIds: start.questionRefs.map(({ versionId }) => versionId),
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
  const duel = toDuel(duelId, stored(duelFields));
  return {
    duel,
    participantOf: (userId) => toParticipant(duel, userId, stored(participantFields(userId))),
    writes: [
      { kind: 'create', path: duelPath(duelId), fields: duelFields },
      ...duel.participantIds.map((userId): DocumentWrite => ({
        kind: 'create',
        path: `duel_participants/${participantIdOf(duelId, userId)}`,
        fields: participantFields(userId),
      })),
    ],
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
