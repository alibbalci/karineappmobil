import type { PracticeSessionRecord } from '../../../core/contract/practice-session-record.js';
import type { Instant, StoredFields } from '../../../core/contract/stored-record.js';
import {
  hasInstant,
  inconsistent,
  isInstant,
  requireThat,
  requireValue,
} from '../../../core/contract/stored-record.js';
import type { OptionKey } from './question-content.js';
import { isOptionKey } from './question-content.js';

export type AnswerResult = 'CORRECT' | 'WRONG' | 'BLANK';

export interface PracticeAnswer {
  /** Null when the question was left blank. */
  readonly selectedOptionKey: OptionKey | null;
  readonly result: AnswerResult;
  readonly lockedAt: Instant;
  /** True once a withdrawal took the answer out of every counter. */
  readonly isExcluded: boolean;
}

export function judge(selected: OptionKey | null, correct: OptionKey): AnswerResult {
  if (selected === null) {
    return 'BLANK';
  }
  return selected === correct ? 'CORRECT' : 'WRONG';
}

/** Reads PDD-04 5.2 and checks that the answer belongs to its position. */
export function toPracticeAnswer(
  session: PracticeSessionRecord,
  index: number,
  fields: StoredFields,
): PracticeAnswer {
  const ref = session.questionRefs[index];
  requireThat(ref !== undefined);
  requireThat(fields['sessionId'] === session.sessionId && fields['userId'] === session.userId);
  requireThat(fields['questionIndex'] === index);
  requireThat(fields['questionId'] === ref.questionId && fields['versionId'] === ref.versionId);
  const selected = fields['selectedOptionKey'];
  const selectedOptionKey = selected === null ? null : requireValue(selected, isOptionKey);
  const { result, excludedAt } = fields;
  if (result !== 'CORRECT' && result !== 'WRONG' && result !== 'BLANK') {
    throw inconsistent();
  }
  requireThat((result === 'BLANK') === (selectedOptionKey === null));
  return {
    selectedOptionKey,
    result,
    lockedAt: requireValue(fields['lockedAt'], isInstant),
    isExcluded: hasInstant(excludedAt),
  };
}
