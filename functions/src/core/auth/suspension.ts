import type { StoredFields } from '../contract/stored-record.js';

/** Most records that one step of the clean-up works on (PDD-06 4.4). */
export const CLEANUP_LIMIT = 25;

/** One accepted suspension; its clean-up may only run while it is current. */
export interface Suspension {
  readonly uid: string;
  /** The `api_operations` document ID in `users.accountStatusOperationId`. */
  readonly operationKey: string;
}

/**
 * Read in every transaction of the clean-up: a late worker must not touch an
 * account that was restored or suspended again since.
 */
export const isStillSuspended = (
  user: StoredFields | null,
  { operationKey }: Suspension,
): user is StoredFields =>
  user?.['status'] === 'SUSPENDED' && user['accountStatusOperationId'] === operationKey;
