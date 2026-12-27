import type { AccountRecords } from '../../src/features/auth/domain/account-records.js';
import { initialDocuments } from '../../src/features/auth/domain/profile-creation.js';

/** Synthetic values only; `.test` domains can never receive mail. */
export const T0 = new Date('2026-01-15T09:00:00.000Z');
export const T0_SEC = T0.getTime() / 1000;
export const PASSWORD = 'Test1234';

/** Deterministic UUID v4 sequence. */
export function operationUuid(index: number): string {
  return `00000000-0000-4000-8000-${index.toString(16).padStart(12, '0')}`;
}

export function profileInput(index: number) {
  return {
    firstName: 'Ada',
    lastName: 'Test',
    username: `karine_test_${String(index).padStart(3, '0')}`,
  };
}

export function emailOf(index: number): string {
  return `${profileInput(index).username}@example.test`;
}

/** The four consistent documents of a new account. */
export function completeRecords<TTimestamp>(uid: string, index: number, at: TTimestamp) {
  return {
    deletionJobExists: false,
    ...initialDocuments(uid, profileInput(index), at),
  } satisfies AccountRecords;
}

export const MISSING_RECORDS: AccountRecords = {
  deletionJobExists: false,
  user: null,
  publicProfile: null,
  statistics: null,
  reservation: null,
};
