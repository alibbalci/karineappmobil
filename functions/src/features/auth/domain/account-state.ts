import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { AccountRecords, IsTimestamp } from './account-records.js';
import { areRecordsConsistent } from './account-records.js';

export type SessionState =
  | 'PROFILE_REQUIRED'
  | 'EMAIL_VERIFICATION_REQUIRED'
  | 'READY'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_DELETING'
  | 'ROLE_NOT_ALLOWED';

/**
 * The first matching row of PDD-06 3.4, from priority 3 on. Rows without a
 * wire state (8 and 10) throw; READY needs every check to pass.
 *
 * An admin provisioning reservation has no approved path yet, so only an
 * existing APP_ADMIN profile is recognized.
 */
export function resolveAccountState(
  identity: VerifiedIdentity,
  records: AccountRecords,
  isTimestamp: IsTimestamp,
): SessionState {
  const { user } = records;
  if (records.deletionJobExists) {
    return 'ACCOUNT_DELETING';
  }
  if (user === null) {
    if (records.publicProfile !== null || records.statistics !== null) {
      throw new AppError('INTERNAL_ERROR');
    }
    return 'PROFILE_REQUIRED';
  }
  if (user['status'] === 'DELETING') {
    return 'ACCOUNT_DELETING';
  }
  if (user['status'] === 'SUSPENDED') {
    return 'ACCOUNT_SUSPENDED';
  }
  if (user['role'] === 'APP_ADMIN') {
    return 'ROLE_NOT_ALLOWED';
  }
  if (
    user['status'] !== 'ACTIVE' ||
    user['role'] !== 'USER' ||
    !areRecordsConsistent(identity.uid, records, isTimestamp)
  ) {
    throw new AppError('INTERNAL_ERROR');
  }
  if (!identity.emailVerified) {
    return 'EMAIL_VERIFICATION_REQUIRED';
  }
  assertCurrentAuthTime(identity, user['minAuthTimeSec']);
  return 'READY';
}

export function assertCurrentAuthTime(identity: VerifiedIdentity, minAuthTimeSec: unknown): void {
  if (
    typeof minAuthTimeSec !== 'number' ||
    !Number.isSafeInteger(minAuthTimeSec) ||
    minAuthTimeSec < 0 ||
    identity.authTimeSec === null ||
    identity.authTimeSec < minAuthTimeSec
  ) {
    throw new AppError('SESSION_INVALID');
  }
}

/** Refuses profile work for a blocked account; returns the open states. */
export function requireOpenAccount(
  state: SessionState,
): Exclude<SessionState, 'ACCOUNT_SUSPENDED' | 'ACCOUNT_DELETING' | 'ROLE_NOT_ALLOWED'> {
  switch (state) {
    case 'ACCOUNT_SUSPENDED':
    case 'ACCOUNT_DELETING':
    case 'ROLE_NOT_ALLOWED':
      throw new AppError(state);
    default:
      return state;
  }
}
