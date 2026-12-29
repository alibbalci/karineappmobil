import type { FunctionsErrorCode } from 'firebase-functions/v2/https';

/** Wire application codes of PDD-11 2.4 and 5.2 used by the callables. */
export type AppCode =
  | 'AUTH_REQUIRED'
  | 'SESSION_INVALID'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_DELETING'
  | 'ROLE_NOT_ALLOWED'
  | 'EMAIL_NOT_VERIFIED'
  | 'PROFILE_REQUIRED'
  | 'UPDATE_REQUIRED'
  | 'MAINTENANCE'
  | 'INVALID_INPUT'
  | 'INVALID_CONTRACT_VERSION'
  | 'USERNAME_TAKEN'
  | 'PROFILE_ALREADY_CREATED'
  | 'OPERATION_ID_REUSED'
  | 'OPERATION_CONFLICT'
  | 'RESOURCE_NOT_FOUND'
  | 'ACCESS_DENIED'
  | 'INVALID_STATE'
  | 'NO_ELIGIBLE_QUESTIONS'
  | 'ACTIVE_PRACTICE_EXISTS'
  | 'ANSWER_ALREADY_LOCKED'
  | 'CONTENT_WITHDRAWN'
  | 'OPPONENT_UNAVAILABLE'
  | 'DUPLICATE_DUEL'
  | 'FRIENDLY_LIMIT_REACHED'
  | 'NO_DUEL_QUESTIONS'
  | 'INVITATION_EXPIRED'
  | 'QUESTION_TIME_EXPIRED'
  | 'RESULT_NOT_READY'
  | 'LEAGUE_MEMBERSHIP_PENDING'
  | 'ACTIVE_RANKED_EXISTS'
  | 'QUEUE_ALREADY_WAITING'
  | 'QUEUE_ALREADY_MATCHED'
  | 'RATE_LIMITED'
  | 'TEMPORARILY_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export const TRANSPORT_CODES: Readonly<Record<AppCode, FunctionsErrorCode>> = {
  AUTH_REQUIRED: 'unauthenticated',
  SESSION_INVALID: 'unauthenticated',
  ACCOUNT_SUSPENDED: 'permission-denied',
  ACCOUNT_DELETING: 'permission-denied',
  ROLE_NOT_ALLOWED: 'permission-denied',
  EMAIL_NOT_VERIFIED: 'permission-denied',
  PROFILE_REQUIRED: 'failed-precondition',
  UPDATE_REQUIRED: 'failed-precondition',
  MAINTENANCE: 'failed-precondition',
  INVALID_INPUT: 'invalid-argument',
  INVALID_CONTRACT_VERSION: 'invalid-argument',
  USERNAME_TAKEN: 'already-exists',
  PROFILE_ALREADY_CREATED: 'already-exists',
  OPERATION_ID_REUSED: 'failed-precondition',
  OPERATION_CONFLICT: 'aborted',
  RESOURCE_NOT_FOUND: 'not-found',
  ACCESS_DENIED: 'permission-denied',
  INVALID_STATE: 'failed-precondition',
  NO_ELIGIBLE_QUESTIONS: 'failed-precondition',
  ACTIVE_PRACTICE_EXISTS: 'failed-precondition',
  ANSWER_ALREADY_LOCKED: 'failed-precondition',
  CONTENT_WITHDRAWN: 'failed-precondition',
  OPPONENT_UNAVAILABLE: 'not-found',
  DUPLICATE_DUEL: 'already-exists',
  FRIENDLY_LIMIT_REACHED: 'failed-precondition',
  NO_DUEL_QUESTIONS: 'failed-precondition',
  INVITATION_EXPIRED: 'failed-precondition',
  QUESTION_TIME_EXPIRED: 'failed-precondition',
  RESULT_NOT_READY: 'failed-precondition',
  LEAGUE_MEMBERSHIP_PENDING: 'failed-precondition',
  ACTIVE_RANKED_EXISTS: 'failed-precondition',
  QUEUE_ALREADY_WAITING: 'failed-precondition',
  QUEUE_ALREADY_MATCHED: 'failed-precondition',
  RATE_LIMITED: 'resource-exhausted',
  TEMPORARILY_UNAVAILABLE: 'unavailable',
  INTERNAL_ERROR: 'internal',
};

export interface AppErrorDetails {
  readonly appCode: AppCode;
  readonly operationId: string | null;
  readonly fieldErrors: Readonly<Record<string, string>>;
  readonly retryAfterSeconds: number | null;
  /** Only with ACTIVE_PRACTICE_EXISTS: the caller's own session (PDD-11 6.3). */
  readonly sessionId?: string;
  /** Only with ACTIVE_RANKED_EXISTS and QUEUE_ALREADY_MATCHED: the own duel. */
  readonly duelId?: string;
}

/** An expected refusal. It carries only fixed codes, never user input. */
export class AppError extends Error {
  readonly code: AppCode;
  readonly fieldErrors: Readonly<Record<string, string>>;

  constructor(code: AppCode, fieldErrors: Readonly<Record<string, string>> = {}) {
    super(code);
    this.name = 'AppError';
    this.code = code;
    this.fieldErrors = fieldErrors;
  }

  toDetails(operationId: string | null): AppErrorDetails {
    return {
      appCode: this.code,
      operationId,
      fieldErrors: this.fieldErrors,
      retryAfterSeconds: null,
    };
  }
}

/** Refuses a second session and names the caller's own active one. */
export class ActivePracticeError extends AppError {
  readonly sessionId: string;

  constructor(sessionId: string) {
    super('ACTIVE_PRACTICE_EXISTS');
    this.sessionId = sessionId;
  }

  override toDetails(operationId: string | null): AppErrorDetails {
    return { ...super.toDetails(operationId), sessionId: this.sessionId };
  }
}

/** Refuses ranked work and names the caller's own ranked duel (PDD-11 7.5). */
export class OwnRankedDuelError extends AppError {
  readonly duelId: string;

  constructor(code: 'ACTIVE_RANKED_EXISTS' | 'QUEUE_ALREADY_MATCHED', duelId: string) {
    super(code);
    this.duelId = duelId;
  }

  override toDetails(operationId: string | null): AppErrorDetails {
    return { ...super.toDetails(operationId), duelId: this.duelId };
  }
}

/** Refuses until the current abuse window ends (PDD-06 10.2). */
export class RateLimitedError extends AppError {
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super('RATE_LIMITED');
    this.retryAfterSeconds = retryAfterSeconds;
  }

  override toDetails(operationId: string | null): AppErrorDetails {
    return { ...super.toDetails(operationId), retryAfterSeconds: this.retryAfterSeconds };
  }
}

/** gRPC status codes of Firestore failures that a later retry may clear. */
const TRANSIENT_GRPC_CODES: ReadonlySet<unknown> = new Set([4, 8, 10, 14]);

/** Maps anything thrown to a safe error; the original text is dropped. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }
  const code = error instanceof Error && 'code' in error ? error.code : undefined;
  return new AppError(
    TRANSIENT_GRPC_CODES.has(code) ? 'TEMPORARILY_UNAVAILABLE' : 'INTERNAL_ERROR',
  );
}
