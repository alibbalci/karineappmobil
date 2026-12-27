import { AppError } from '../errors/app-error.js';

/** Identity proven by a revocation-checked token and the live Auth record. */
export interface VerifiedIdentity {
  readonly uid: string;
  /** True only when both the Auth record and the token claim say so. */
  readonly emailVerified: boolean;
  /** `auth_time` in epoch seconds, or null when the claim is unusable. */
  readonly authTimeSec: number | null;
}

/** Token and account problems that a retry with the same session keeps. */
const PERMANENT_AUTH_CODES: ReadonlySet<unknown> = new Set([
  'auth/argument-error',
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/invalid-id-token',
  'auth/invalid-uid',
  'auth/user-disabled',
  'auth/user-not-found',
]);

/** Separates an invalid session from a provider that is briefly unreachable. */
export function toIdentityError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }
  const code = error instanceof Error && 'code' in error ? error.code : undefined;
  return new AppError(
    PERMANENT_AUTH_CODES.has(code) ? 'SESSION_INVALID' : 'TEMPORARILY_UNAVAILABLE',
  );
}
