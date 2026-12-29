import { hasExactKeys, isRecord } from '../../../core/contract/callable-contract.js';
import type { Instant } from '../../../core/contract/stored-record.js';
import { isCount, isInteger } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import { canonicalJson } from '../../../core/keys/payload-hash.js';
import { isDocumentId } from './admin-text.js';

const VERSION = 1;
const MAX_LENGTH = 2048;
const MAX_NANOS = 999_999_999;

export type AdminFilter = Readonly<Record<string, string | null>>;

/** The list that a cursor belongs to; it fits no other one. */
export interface ListScope {
  readonly actor: string;
  readonly query: string;
  readonly filter: AdminFilter;
}

/** The last record of a page, with the full precision of its time. */
export interface ListPosition {
  readonly at: Instant;
  readonly id: string;
}

/** Holds no secret and gives no access: every use is checked again. */
export function encodeCursor({ actor, query, filter }: ListScope, { at, id }: ListPosition) {
  const { seconds, nanoseconds: nanos } = at;
  const content = { v: VERSION, actor, query, filter, at: { seconds, nanos }, id };
  return Buffer.from(canonicalJson(content), 'utf8').toString('base64url');
}

/** Accepts only what `encodeCursor` gives for the very same list. */
export function decodeCursor(scope: ListScope, cursor: string): ListPosition {
  const position = cursor.length <= MAX_LENGTH ? positionIn(cursor) : null;
  if (position === null || encodeCursor(scope, position) !== cursor) {
    throw new AppError('INVALID_INPUT');
  }
  return position;
}

function positionIn(cursor: string): ListPosition | null {
  const content = parsed(cursor);
  if (!isRecord(content) || !isDocumentId(content['id'])) {
    return null;
  }
  const { at, id } = content;
  if (!isRecord(at) || !hasExactKeys(at, ['seconds', 'nanos'])) {
    return null;
  }
  const { seconds, nanos } = at;
  return isInteger(seconds) && isCount(nanos) && nanos <= MAX_NANOS
    ? { at: { seconds, nanoseconds: nanos }, id }
    : null;
}

function parsed(cursor: string): unknown {
  try {
    return JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}
