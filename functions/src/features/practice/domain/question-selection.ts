import type { RandomInt } from '../../../core/contract/random-order.js';
import { shuffled } from '../../../core/contract/random-order.js';
import type { Instant } from '../../../core/contract/stored-record.js';
import { compareInstants } from '../../../core/contract/stored-record.js';

/** The individual answer history of one question; duels do not count. */
export interface AnswerHistory {
  readonly answeredCount: number;
  readonly lastAnsweredAt: Instant | null;
}

/**
 * Picks up to `count` distinct questions with the least repetition
 * (PDD-11 6.3) and returns them in random order.
 */
export function selectQuestions<TQuestion extends { readonly questionId: string }>(
  pool: readonly TQuestion[],
  count: number,
  historyOf: (questionId: string) => AnswerHistory,
  lastSessionQuestionIds: ReadonlySet<string>,
  randomInt: RandomInt,
): readonly TQuestion[] {
  const ranked = shuffled(pool, randomInt).map((question) => {
    const history = historyOf(question.questionId);
    const answeredRank = history.answeredCount === 0 ? 0 : 2;
    const lastSessionRank = lastSessionQuestionIds.has(question.questionId) ? 1 : 0;
    return { question, history, group: answeredRank + lastSessionRank };
  });
  // The sort is stable, so the shuffle above decides every complete tie.
  ranked.sort(
    (left, right) =>
      left.group - right.group ||
      compareLastAnswered(left.history, right.history) ||
      left.history.answeredCount - right.history.answeredCount,
  );
  return shuffled(
    ranked.slice(0, count).map(({ question }) => question),
    randomInt,
  );
}

function compareLastAnswered(left: AnswerHistory, right: AnswerHistory): number {
  return left.lastAnsweredAt === null || right.lastAnsweredAt === null
    ? 0
    : compareInstants(left.lastAnsweredAt, right.lastAnsweredAt);
}
