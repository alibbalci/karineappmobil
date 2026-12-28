import { isWellFormed } from '../keys/key.js';

const OUTER_WHITE_SPACE = /^\p{White_Space}+|\p{White_Space}+$/gu;
const FORBIDDEN_IN_NAMES = /[\p{Cc}\u2028\u2029]/u;

/** PDD-06 3.1: the trimmed name, or null when it breaks a rule. */
export function normalizeName(raw: unknown): string | null {
  if (typeof raw !== 'string' || !isWellFormed(raw) || FORBIDDEN_IN_NAMES.test(raw)) {
    return null;
  }
  const name = raw.replace(OUTER_WHITE_SPACE, '');
  const length = Array.from(name).length;
  return length >= 2 && length <= 50 ? name : null;
}
