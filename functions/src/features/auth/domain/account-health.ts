import type { AccountHealth } from '../../../core/auth/account-health.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { AccountRecords, IsTimestamp } from './account-records.js';
import { resolveAccountState } from './account-state.js';

/** The parts of a live Auth record that matter; null means it is gone. */
export interface AuthStanding {
  readonly disabled: boolean;
  readonly emailVerified: boolean;
}

/** Judges an account that did not make the request itself. */
export function accountHealthOf(
  uid: string,
  standing: AuthStanding | null,
  records: AccountRecords,
  isTimestamp: IsTimestamp,
): AccountHealth {
  if (standing === null || records.user === null) {
    return 'DELETED';
  }
  // There is no session here, so its age cannot be a reason to refuse.
  const identity = {
    uid,
    emailVerified: standing.emailVerified,
    authTimeSec: Number.MAX_SAFE_INTEGER,
  };
  try {
    switch (resolveAccountState(identity, records, isTimestamp)) {
      case 'ACCOUNT_DELETING':
        return 'DELETED';
      case 'ACCOUNT_SUSPENDED':
        return 'SUSPENDED';
      case 'READY':
        return standing.disabled ? 'SUSPENDED' : 'ACTIVE';
      default:
        return standing.disabled ? 'SUSPENDED' : 'INELIGIBLE';
    }
  } catch (error) {
    if (error instanceof AppError) {
      return 'INELIGIBLE';
    }
    throw error;
  }
}
