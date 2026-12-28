import { toPracticeSession } from '../../../core/contract/practice-session-record.js';
import type { StoredRecord } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type {
  PracticeHistoryData,
  PracticeReviewData,
  PracticeSessionData,
} from '../domain/practice-data.js';
import { toHistoryItem, toReviewData, toSessionData } from '../domain/practice-data.js';
import { readOwnSession, sessionPath } from './own-session.js';
import type { PracticeContext, PracticeRequest } from './practice-request.js';
import { runRead } from './practice-request.js';
import type { PracticeReader } from './practice-store.js';

const PAGE_SIZE = 20;

export interface SessionInput {
  readonly sessionId: string;
}

export function getPracticeSession(
  context: PracticeContext,
  parse: () => PracticeRequest<SessionInput>,
): Promise<PracticeSessionData> {
  return runRead(context, parse, async (scope) =>
    toSessionData(await readOwnSession(scope, scope.input.sessionId)),
  );
}

export function getPracticeReview(
  context: PracticeContext,
  parse: () => PracticeRequest<SessionInput>,
): Promise<PracticeReviewData> {
  return runRead(context, parse, async (scope) => {
    const session = await readOwnSession(scope, scope.input.sessionId);
    if (session.record.status === 'ACTIVE') {
      throw new AppError('INVALID_STATE');
    }
    return toReviewData(session);
  });
}

export function getPracticeHistory(
  context: PracticeContext,
  parse: () => PracticeRequest<{ readonly cursor: string | null }>,
): Promise<PracticeHistoryData> {
  return runRead(context, parse, async ({ reader, uid, input: { cursor } }) => {
    const previous = cursor === null ? null : await readCursor(reader, uid, cursor);
    // One more for the next page and one for the only active session.
    const records = (await reader.sessionsAfter(uid, previous, PAGE_SIZE + 2))
      .map(({ id, fields }) => toPracticeSession(id, fields))
      .filter(({ status }) => status !== 'ACTIVE');
    const page = records.slice(0, PAGE_SIZE);
    return {
      items: page.map(toHistoryItem),
      nextCursor: records.length > PAGE_SIZE ? (page.at(-1)?.sessionId ?? null) : null,
    };
  });
}

/** The cursor names an own finished session; its position is read here. */
async function readCursor(
  reader: PracticeReader,
  uid: string,
  sessionId: string,
): Promise<StoredRecord> {
  const fields = await reader.document(sessionPath(sessionId));
  if (fields?.['userId'] !== uid || fields['status'] === 'ACTIVE') {
    throw new AppError('INVALID_INPUT');
  }
  return { id: sessionId, fields };
}
