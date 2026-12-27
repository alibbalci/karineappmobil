import { isWellFormed } from '../../../core/keys/key.js';

export interface ProfileInput {
  readonly firstName: string;
  readonly lastName: string;
  readonly username: string;
}

const OUTER_WHITE_SPACE = /^\p{White_Space}+|\p{White_Space}+$/gu;
const FORBIDDEN_IN_NAMES = /[\p{Cc}\u2028\u2029]/u;
const USERNAME = /^[a-z0-9_]{3,20}$/;

/** PDD-06 3.1: the trimmed name, or null when it breaks a rule. */
export function normalizeName(raw: unknown): string | null {
  if (typeof raw !== 'string' || !isWellFormed(raw) || FORBIDDEN_IN_NAMES.test(raw)) {
    return null;
  }
  const name = raw.replace(OUTER_WHITE_SPACE, '');
  const length = Array.from(name).length;
  return length >= 2 && length <= 50 ? name : null;
}

/** A full match without trimming or case folding. */
export function isUsername(value: unknown): value is string {
  return typeof value === 'string' && USERNAME.test(value);
}
