import type { ReadyAdmin } from '../../../core/auth/ready-admin.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { AccountRecords, IsTimestamp } from './account-records.js';
import { isPrivateRecordConsistent } from './account-records.js';
import { assertCurrentAuthTime } from './account-state.js';

/** An administrator has no public profile and no statistics to check. */
export type AdminRecords = Pick<AccountRecords, 'deletionJobExists' | 'user' | 'reservation'>;

/** Accepts only a complete, ACTIVE and verified APP_ADMIN; the first problem wins. */
export function requireReadyAdmin(
  identity: VerifiedIdentity,
  records: AdminRecords,
  isTimestamp: IsTimestamp,
): ReadyAdmin {
  const { user } = records;
  if (records.deletionJobExists || user?.['status'] === 'DELETING') {
    throw new AppError('ACCOUNT_DELETING');
  }
  if (user === null) {
    throw new AppError('PROFILE_REQUIRED');
  }
  if (user['status'] === 'SUSPENDED') {
    throw new AppError('ACCOUNT_SUSPENDED');
  }
  if (user['role'] === 'USER') {
    throw new AppError('ROLE_NOT_ALLOWED');
  }
  if (
    user['role'] !== 'APP_ADMIN' ||
    user['status'] !== 'ACTIVE' ||
    !isPrivateRecordConsistent(identity.uid, records, isTimestamp)
  ) {
    throw new AppError('INTERNAL_ERROR');
  }
  if (!identity.emailVerified) {
    throw new AppError('EMAIL_NOT_VERIFIED');
  }
  assertCurrentAuthTime(identity, user['minAuthTimeSec']);
  return { uid: identity.uid, user };
}
