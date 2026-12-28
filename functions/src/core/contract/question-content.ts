import type { StoredFields } from './stored-record.js';
import { hasInstant, isFields, isList } from './stored-record.js';

export const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'] as const;

export type OptionKey = (typeof OPTION_KEYS)[number];

export interface QuestionOption {
  readonly key: OptionKey;
  readonly text: string;
}

export interface QuestionSource {
  readonly name: string;
  readonly version: string;
}

/** One immutable question version together with its solution. */
export interface QuestionContent {
  readonly stem: string;
  readonly options: readonly QuestionOption[];
  readonly correctOptionKey: OptionKey;
  readonly explanation: string;
  readonly sources: readonly QuestionSource[];
}

export const isOptionKey = (value: unknown): value is OptionKey =>
  OPTION_KEYS.some((key) => key === value);

export type AnswerResult = 'CORRECT' | 'WRONG' | 'BLANK';

export function judge(selected: OptionKey | null, correct: OptionKey): AnswerResult {
  if (selected === null) {
    return 'BLANK';
  }
  return selected === correct ? 'CORRECT' : 'WRONG';
}

const isWritten = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

export const isWithdrawn = (version: StoredFields): boolean => hasInstant(version['withdrawnAt']);

/** The content, or null when any part breaks the publication contract. */
export function readQuestionContent(
  questionId: string,
  version: StoredFields | undefined,
  solution: StoredFields | undefined,
): QuestionContent | null {
  if (version?.['questionId'] !== questionId || solution?.['questionId'] !== questionId) {
    return null;
  }
  const { stem } = version;
  const { correctOptionKey, explanation } = solution;
  const options = readOptions(version['options']);
  const sources = readSources(solution['sources']);
  if (
    !isWritten(stem) ||
    !isWritten(explanation) ||
    !isOptionKey(correctOptionKey) ||
    options === null ||
    sources === null
  ) {
    return null;
  }
  return { stem, options, correctOptionKey, explanation, sources };
}

/** Exactly A to E, in this order. */
function readOptions(value: unknown): readonly QuestionOption[] | null {
  if (!isList(value) || value.length !== OPTION_KEYS.length) {
    return null;
  }
  const options: QuestionOption[] = [];
  for (const [index, key] of OPTION_KEYS.entries()) {
    const option = value[index];
    if (!isFields(option) || option['key'] !== key || !isWritten(option['text'])) {
      return null;
    }
    options.push({ key, text: option['text'] });
  }
  return options;
}

function readSources(value: unknown): readonly QuestionSource[] | null {
  if (!isList(value)) {
    return null;
  }
  const sources: QuestionSource[] = [];
  for (const source of value) {
    if (!isFields(source) || !isWritten(source['name']) || !isWritten(source['version'])) {
      return null;
    }
    sources.push({ name: source['name'], version: source['version'] });
  }
  return sources;
}
