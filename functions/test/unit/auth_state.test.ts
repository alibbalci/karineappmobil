import { describe, expect, it } from 'vitest';

import type { VerifiedIdentity } from '../../src/core/auth/verified-identity.js';
import { AppError } from '../../src/core/errors/app-error.js';
import { key } from '../../src/core/keys/key.js';
import type {
  AccountStore,
  CreationSnapshot,
  CreationWrites,
} from '../../src/features/auth/application/account-store.js';
import {
  assertProfileWorkAllowed,
  createUserProfile,
} from '../../src/features/auth/application/create-user-profile.js';
import { getSessionState } from '../../src/features/auth/application/get-session-state.js';
import type { AccountRecords } from '../../src/features/auth/domain/account-records.js';
import { resolveAccountState } from '../../src/features/auth/domain/account-state.js';
import {
  completeRecords,
  MISSING_RECORDS,
  operationUuid,
  profileInput,
  T0,
  T0_SEC,
} from '../fixtures/accounts.js';

const UID = 'uid-a';
const isTimestamp = (value: unknown) => value instanceof Date;
const verified: VerifiedIdentity = { uid: UID, emailVerified: true, authTimeSec: T0_SEC };
const unverified: VerifiedIdentity = { ...verified, emailVerified: false };
const complete = completeRecords(UID, 1, T0);

const withUser = (overrides: Readonly<Record<string, unknown>>): AccountRecords => ({
  ...complete,
  user: { ...complete.user, ...overrides },
});

/** The wire state, or the refusal code. */
function outcome(identity: VerifiedIdentity, records: AccountRecords): string {
  try {
    return resolveAccountState(identity, records, isTimestamp);
  } catch (error) {
    return error instanceof AppError ? `throws ${error.code}` : 'defect';
  }
}

describe('session priority (SEC-AUTH-TC-007/008/014)', () => {
  it('needs a profile when only the Auth account exists', () => {
    expect(outcome(verified, MISSING_RECORDS)).toBe('PROFILE_REQUIRED');
    expect(outcome(unverified, MISSING_RECORDS)).toBe('PROFILE_REQUIRED');
  });

  it('lets each blocking state win over the later ones', () => {
    const blocked = { status: 'DELETING', role: 'APP_ADMIN', minAuthTimeSec: T0_SEC + 1 };
    expect(outcome(unverified, { ...withUser(blocked), deletionJobExists: true })).toBe(
      'ACCOUNT_DELETING',
    );
    expect(outcome(verified, { ...MISSING_RECORDS, deletionJobExists: true })).toBe(
      'ACCOUNT_DELETING',
    );
    expect(outcome(unverified, withUser(blocked))).toBe('ACCOUNT_DELETING');
    expect(outcome(unverified, withUser({ ...blocked, status: 'SUSPENDED' }))).toBe(
      'ACCOUNT_SUSPENDED',
    );
    expect(outcome(unverified, withUser({ ...blocked, status: 'ACTIVE' }))).toBe(
      'ROLE_NOT_ALLOWED',
    );
    const stale = withUser({ minAuthTimeSec: T0_SEC + 1 });
    expect(outcome(unverified, stale)).toBe('EMAIL_VERIFICATION_REQUIRED');
    expect(outcome(verified, stale)).toBe('throws SESSION_INVALID');
  });

  it('is ready only when everything is valid', () => {
    expect(outcome(verified, complete)).toBe('READY');
    expect(outcome(verified, withUser({ minAuthTimeSec: T0_SEC }))).toBe('READY');
    expect(outcome({ ...verified, authTimeSec: null }, complete)).toBe('throws SESSION_INVALID');
    for (const minAuthTimeSec of [undefined, -1, 1.5, '0']) {
      expect(outcome(verified, withUser({ minAuthTimeSec }))).toBe('throws SESSION_INVALID');
    }
  });

  it('accepts later values of the profile lifecycle', () => {
    const later = withUser({
      activeFriendlyDuelIds: ['duel-1'],
      avatarUpload: { operationId: operationUuid(3), expiresAt: T0 },
      avatarUploadRate: { windowStartAt: T0, count: 1 },
      abuseWindows: { aiRequest: { windowStartSec: 1, count: 2 } },
      futureField: 1,
    });
    expect(outcome(verified, later)).toBe('READY');
  });

  it.each([
    ['a missing public profile', { ...complete, publicProfile: null }],
    ['missing statistics', { ...complete, statistics: null }],
    ['a missing reservation', { ...complete, reservation: null }],
    ['an orphan public profile', { ...complete, user: null }],
    ['orphan statistics', { ...MISSING_RECORDS, statistics: complete.statistics }],
    ['a foreign reservation', { ...complete, reservation: { uid: 'uid-b', createdAt: T0 } }],
    [
      'different usernames',
      { ...complete, publicProfile: { ...complete.publicProfile, username: 'karine_test_002' } },
    ],
    ['an unknown role', withUser({ role: 'OWNER' })],
    ['an unknown status', withUser({ status: 'PAUSED' })],
    ['a deletion mark without a job', withUser({ deletionRequestedAt: T0 })],
    ['an unnormalized name', withUser({ firstName: ' Ada' })],
    ['a wrong timestamp type', withUser({ createdAt: '2026-01-15' })],
    ['an unknown abuse window', withUser({ abuseWindows: { x: { windowStartSec: 1, count: 1 } } })],
    ['too many friendly duels', withUser({ activeFriendlyDuelIds: ['1', '2', '3', '4'] })],
    [
      'a negative counter',
      { ...complete, statistics: { ...complete.statistics, currentStreak: -1 } },
    ],
  ])('fails safely on %s', (_, records) => {
    expect(outcome(verified, records)).toBe('throws INTERNAL_ERROR');
  });
});

/** Runs the real use cases against fixed records and captures the writes. */
function storeOf(snapshot: Partial<CreationSnapshot> = {}) {
  const captured: { writes: CreationWrites | null; keys: unknown } = { writes: null, keys: null };
  const records = snapshot.records ?? MISSING_RECORDS;
  const store: AccountStore = {
    isTimestamp,
    readRecords: () => Promise.resolve(records),
    runCreation: (keys, decide) => {
      captured.keys = keys;
      const { writes, result } = decide({
        requestedReservation: null,
        operation: null,
        at: T0,
        ...snapshot,
        records,
      });
      captured.writes = writes;
      return Promise.resolve(result);
    },
  };
  return { store, captured };
}

describe('getSessionState', () => {
  it('returns only the three safe fields', async () => {
    expect(await getSessionState(storeOf({ records: complete }).store, verified)).toEqual({
      state: 'READY',
      profileComplete: true,
      emailVerified: true,
    });
    expect(await getSessionState(storeOf().store, unverified)).toEqual({
      state: 'PROFILE_REQUIRED',
      profileComplete: false,
      emailVerified: false,
    });
  });
});

describe('createUserProfile decisions (API-AUTH-TC-001-004)', () => {
  const create = (store: AccountStore, identity = unverified, input = profileInput(1)) =>
    createUserProfile(store, identity, operationUuid(1), input);

  async function createdOperation() {
    const { store, captured } = storeOf();
    await create(store);
    return captured.writes?.operation ?? null;
  }

  it('creates the four documents and one operation record', async () => {
    const { store, captured } = storeOf();
    expect(await create(store)).toEqual({
      profileStatus: 'CREATED',
      nextState: 'EMAIL_VERIFICATION_REQUIRED',
    });
    expect({ deletionJobExists: false, ...captured.writes?.documents }).toEqual(complete);
    expect(captured.writes?.operation).toMatchObject({
      actorUserId: UID,
      operationId: operationUuid(1),
      status: 'SUCCEEDED',
      resourceType: 'PROFILE',
      resourceId: UID,
      resultMeta: { profileStatus: 'CREATED' },
      errorCode: null,
      completedAt: T0,
    });
    expect(JSON.stringify(captured.writes?.operation)).not.toContain('Ada');
    expect(captured.keys).toEqual({
      uid: UID,
      username: 'karine_test_001',
      operationKey: key('api-operation', UID, operationUuid(1)),
    });
  });

  it('replays the same operation without any write', async () => {
    const operation = await createdOperation();
    const { store, captured } = storeOf({ records: complete, operation });
    expect(await create(store, verified)).toEqual({
      profileStatus: 'ALREADY_CREATED',
      nextState: 'READY',
    });
    expect(captured.writes).toEqual({ documents: null, operation: null });
  });

  it('records a new operation for the same profile, without touching it', async () => {
    const { store, captured } = storeOf({ records: complete });
    expect((await create(store)).profileStatus).toBe('ALREADY_CREATED');
    expect(captured.writes?.documents).toBeNull();
    expect(captured.writes?.operation?.resultMeta).toEqual({ profileStatus: 'ALREADY_CREATED' });
  });

  it('refuses every conflicting request without a write', async () => {
    const operation = await createdOperation();
    const cases = [
      ['OPERATION_ID_REUSED', { records: complete, operation }, profileInput(2)],
      [
        'OPERATION_ID_REUSED',
        { records: complete, operation: { ...operation, functionName: 'other' } },
        profileInput(1),
      ],
      ['PROFILE_ALREADY_CREATED', { records: complete }, profileInput(2)],
      ['USERNAME_TAKEN', { requestedReservation: { uid: 'uid-b' } }, profileInput(1)],
      ['INTERNAL_ERROR', { requestedReservation: { uid: UID } }, profileInput(1)],
      ['INTERNAL_ERROR', { operation }, profileInput(1)],
    ] as const;
    for (const [code, snapshot, input] of cases) {
      const { store, captured } = storeOf(snapshot);
      await expect(create(store, unverified, input)).rejects.toMatchObject({ code });
      expect(captured.writes).toBeNull();
    }
  });

  it('refuses blocked accounts before and inside the transaction', async () => {
    for (const [code, records] of [
      ['ACCOUNT_DELETING', { ...MISSING_RECORDS, deletionJobExists: true }],
      ['ACCOUNT_SUSPENDED', withUser({ status: 'SUSPENDED' })],
      ['ROLE_NOT_ALLOWED', withUser({ role: 'APP_ADMIN' })],
    ] as const) {
      const { store } = storeOf({ records });
      await expect(assertProfileWorkAllowed(store, verified)).rejects.toMatchObject({ code });
      await expect(create(store)).rejects.toMatchObject({ code });
    }
    await expect(assertProfileWorkAllowed(storeOf().store, unverified)).resolves.toBeUndefined();
  });
});
