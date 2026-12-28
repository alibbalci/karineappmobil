import type {
  CancellationReason,
  PracticeCounts,
  PracticeSessionRecord,
  PracticeStatus,
} from '../../../core/contract/practice-session-record.js';
import type {
  AnswerResult,
  OptionKey,
  QuestionOption,
  QuestionSource,
} from '../../../core/contract/question-content.js';
import { isWithdrawn } from '../../../core/contract/question-content.js';
import { inconsistent, toIsoTime } from '../../../core/contract/stored-record.js';
import type { PracticePosition, PracticeSession } from './practice-session.js';
import { contentOf, positionAt } from './practice-session.js';

/** The `data` objects of PDD-11 6.2-6.7, field by field. */
export interface CatalogCourseData {
  readonly courseId: string;
  readonly name: string;
  readonly displayOrder: number;
  readonly eligibleQuestionCount: number;
}

export interface CatalogTopicData {
  readonly topicId: string;
  readonly name: string;
  readonly displayOrder: number;
  readonly eligibleQuestionCount: number;
}

export interface PracticeCatalogData {
  readonly courseId: string | null;
  readonly courses: readonly CatalogCourseData[];
  readonly topics: readonly CatalogTopicData[];
  readonly allTopicsEligibleQuestionCount: number | null;
}

export interface OpenQuestionData {
  readonly questionId: string;
  readonly versionId: string;
  readonly stem: string;
  readonly options: readonly QuestionOption[];
}

export interface LockedAnswerData {
  readonly selectedOptionKey: OptionKey | null;
  readonly result: AnswerResult;
  readonly correctOptionKey: OptionKey;
  readonly explanation: string;
  readonly sources: readonly QuestionSource[];
  readonly aiAvailable: boolean;
  readonly lockedAt: string;
}

interface SessionSummaryData extends PracticeCounts {
  readonly sessionId: string;
  readonly courseId: string;
  readonly topicId: string | null;
  readonly requestedCount: number;
  readonly actualCount: number;
  readonly excludedQuestionIndexes: readonly number[];
  readonly excludedCount: number;
  readonly evaluatedCount: number;
  readonly cancellationReason: CancellationReason | null;
  readonly status: PracticeStatus;
  readonly answeredCount: number;
}

export interface PracticeSessionData extends SessionSummaryData {
  readonly currentIndex: number;
  readonly questionPhase: 'OPEN' | 'LOCKED' | null;
  readonly currentQuestion: OpenQuestionData | null;
  readonly lockedAnswer: LockedAnswerData | null;
}

export interface SubmitAnswerData extends PracticeCounts {
  readonly sessionId: string;
  readonly questionIndex: number;
  readonly lockedAnswer: LockedAnswerData;
  readonly answeredCount: number;
}

export interface PracticeHistoryItemData extends SessionSummaryData {
  readonly accuracyPercent: number | null;
  readonly createdAt: string;
  readonly finishedAt: string;
}

export interface PracticeHistoryData {
  readonly items: readonly PracticeHistoryItemData[];
  readonly nextCursor: string | null;
}

export interface ReviewedAnswerData {
  readonly questionIndex: number;
  readonly questionId: string;
  readonly versionId: string;
  readonly stem: string | null;
  readonly options: readonly QuestionOption[] | null;
  readonly lockedAnswer: LockedAnswerData | null;
  readonly contentStatus: 'AVAILABLE' | 'CONTENT_WITHDRAWN';
}

export interface PracticeReviewData extends PracticeHistoryItemData {
  readonly answers: readonly ReviewedAnswerData[];
}

/** Only the current question; its key appears once the answer is locked. */
export function toSessionData(session: PracticeSession): PracticeSessionData {
  const { record } = session;
  const summary = { ...toSummary(record), currentIndex: record.currentIndex };
  if (record.status !== 'ACTIVE') {
    return { ...summary, questionPhase: null, currentQuestion: null, lockedAnswer: null };
  }
  const position = positionAt(session, record.currentIndex);
  return {
    ...summary,
    questionPhase: position.answer === null ? 'OPEN' : 'LOCKED',
    currentQuestion: toOpenQuestion(record, position),
    lockedAnswer: position.answer === null ? null : toLockedAnswer(record, position),
  };
}

/** The stored lock with the counters of this moment. */
export function toSubmitData(session: PracticeSession, questionIndex: number): SubmitAnswerData {
  const { record } = session;
  return {
    sessionId: record.sessionId,
    questionIndex,
    lockedAnswer: toLockedAnswer(record, positionAt(session, questionIndex)),
    answeredCount: record.answeredCount,
    correctCount: record.correctCount,
    wrongCount: record.wrongCount,
    blankCount: record.blankCount,
  };
}

export function toHistoryItem(record: PracticeSessionRecord): PracticeHistoryItemData {
  if (record.finishedAt === null) {
    throw inconsistent();
  }
  return {
    ...toSummary(record),
    accuracyPercent:
      record.status === 'COMPLETED'
        ? Math.floor((100 * record.correctCount) / record.evaluatedCount)
        : null,
    createdAt: toIsoTime(record.createdAt),
    finishedAt: toIsoTime(record.finishedAt),
  };
}

/** Unanswered positions have no entry, so their solution stays unknown. */
export function toReviewData({ record, positions }: PracticeSession): PracticeReviewData {
  return {
    ...toHistoryItem(record),
    answers: positions.flatMap((position, questionIndex) =>
      position.answer === null ? [] : [toReviewedAnswer(record, position, questionIndex)],
    ),
  };
}

function toReviewedAnswer(
  record: PracticeSessionRecord,
  position: PracticePosition,
  questionIndex: number,
): ReviewedAnswerData {
  const reference = { questionIndex, ...position.ref };
  if (position.isExcluded || (position.version !== undefined && isWithdrawn(position.version))) {
    return {
      ...reference,
      stem: null,
      options: null,
      lockedAnswer: null,
      contentStatus: 'CONTENT_WITHDRAWN',
    };
  }
  const { stem, options } = contentOf(record, position);
  return {
    ...reference,
    stem,
    options,
    lockedAnswer: toLockedAnswer(record, position),
    contentStatus: 'AVAILABLE',
  };
}

function toOpenQuestion(
  record: PracticeSessionRecord,
  position: PracticePosition,
): OpenQuestionData {
  const { stem, options } = contentOf(record, position);
  return { ...position.ref, stem, options };
}

function toLockedAnswer(
  record: PracticeSessionRecord,
  position: PracticePosition,
): LockedAnswerData {
  const { answer } = position;
  if (answer === null) {
    throw inconsistent();
  }
  const { correctOptionKey, explanation, sources } = contentOf(record, position);
  return {
    selectedOptionKey: answer.selectedOptionKey,
    result: answer.result,
    correctOptionKey,
    explanation,
    sources,
    // Only says that this locked context may be asked about (PDD-11 6.4).
    aiAvailable: true,
    lockedAt: toIsoTime(answer.lockedAt),
  };
}

function toSummary(record: PracticeSessionRecord): SessionSummaryData {
  return {
    sessionId: record.sessionId,
    courseId: record.courseId,
    topicId: record.topicId,
    requestedCount: record.requestedCount,
    actualCount: record.actualCount,
    excludedQuestionIndexes: record.excludedIndexes,
    excludedCount: record.excludedIndexes.length,
    evaluatedCount: record.evaluatedCount,
    cancellationReason: record.cancellationReason,
    status: record.status,
    answeredCount: record.answeredCount,
    correctCount: record.correctCount,
    wrongCount: record.wrongCount,
    blankCount: record.blankCount,
  };
}
