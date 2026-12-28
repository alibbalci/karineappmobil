import type { PoolQuestion } from '../../../core/contract/question-pool.js';
import type { RandomInt } from '../../../core/contract/random-order.js';
import { shuffled } from '../../../core/contract/random-order.js';
import { AppError } from '../../../core/errors/app-error.js';
import { QUESTION_COUNT } from './duel-record.js';

/**
 * Five questions for both players (PDD-11 7.5): first those neither answered,
 * then those one answered, then the rest, each group in random order. The
 * final order is mixed once more and never changes afterwards.
 */
export function selectDuelQuestions(
  pool: readonly PoolQuestion[],
  /** How many of the two players answered the question in any mode. */
  answeredBy: (questionId: string) => number,
  randomInt: RandomInt,
): readonly PoolQuestion[] {
  if (pool.length < QUESTION_COUNT) {
    throw new AppError('NO_DUEL_QUESTIONS');
  }
  const byPriority = [0, 1, 2].flatMap((players) =>
    shuffled(
      pool.filter(({ questionId }) => answeredBy(questionId) === players),
      randomInt,
    ),
  );
  return shuffled(byPriority.slice(0, QUESTION_COUNT), randomInt);
}
