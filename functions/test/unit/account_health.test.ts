import { describe, expect, it } from 'vitest';

import type { AccountRecords } from '../../src/features/auth/domain/account-records.js';
import { accountHealthOf } from '../../src/features/auth/domain/account-health.js';
import { completeRecords, MISSING_RECORDS, T0 } from '../fixtures/accounts.js';

const UID = 'uid-a';
const records = completeRecords(UID, 1, T0);
const live = { disabled: false, emailVerified: true };

const judge = (changes: Partial<AccountRecords> = {}, standing: typeof live | null = live) =>
  accountHealthOf(UID, standing, { ...records, ...changes }, (value) => value instanceof Date);

describe('account health', () => {
  it('accepts a verified account with complete records', () => {
    expect(judge()).toBe('ACTIVE');
  });

  it('separates gone, blocked and only unsuitable accounts', () => {
    const user = (fields: object) => ({ user: { ...records.user, ...fields } });
    expect(judge({}, null)).toBe('DELETED');
    expect(judge(MISSING_RECORDS)).toBe('DELETED');
    expect(judge({ user: null })).toBe('DELETED');
    expect(judge({ deletionJobExists: true })).toBe('DELETED');
    expect(judge(user({ status: 'DELETING' }))).toBe('DELETED');
    expect(judge(user({ status: 'SUSPENDED' }))).toBe('SUSPENDED');
    expect(judge({}, { ...live, disabled: true })).toBe('SUSPENDED');
    expect(judge({}, { ...live, emailVerified: false })).toBe('INELIGIBLE');
    expect(judge(user({ role: 'APP_ADMIN' }))).toBe('INELIGIBLE');
    // Broken records are no proof that the account is gone.
    expect(judge({ reservation: null })).toBe('INELIGIBLE');
  });
});
