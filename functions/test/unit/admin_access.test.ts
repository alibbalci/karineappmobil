import { describe, expect, it } from 'vitest';

import type { ReadyAdmin } from '../../src/core/auth/ready-admin.js';
import type { VerifiedIdentity } from '../../src/core/auth/verified-identity.js';
import { parseAdminEnvelope } from '../../src/core/contract/admin-contract.js';
import { parseEnvelope } from '../../src/core/contract/callable-contract.js';
import { instantOf } from '../../src/core/contract/stored-record.js';
import type { StoredFields } from '../../src/core/contract/stored-record.js';
import { AppError } from '../../src/core/errors/app-error.js';
import type { ConfigStore } from '../../src/features/auth/application/get-admin-mobile-config.js';
import { getAdminMobileConfig } from '../../src/features/auth/application/get-admin-mobile-config.js';
import { initialAdminDocuments } from '../../src/features/auth/domain/admin-creation.js';
import type { AdminRecords } from '../../src/features/auth/domain/admin-state.js';
import { requireReadyAdmin } from '../../src/features/auth/domain/admin-state.js';
import { initialDocuments } from '../../src/features/auth/domain/profile-creation.js';
import { parseAdminGetMobileConfig } from '../../src/features/auth/presentation/admin-requests.js';
import { operationUuid, profileInput, T0, T0_SEC } from '../fixtures/accounts.js';
import { appConfig } from '../fixtures/home.js';

const UID = 'uid-admin';
const isTimestamp = (value: unknown) => value instanceof Date;
const verified: VerifiedIdentity = { uid: UID, emailVerified: true, authTimeSec: T0_SEC };
const unverified: VerifiedIdentity = { ...verified, emailVerified: false };
const complete = { deletionJobExists: false, ...initialAdminDocuments(UID, profileInput(1), T0) };

const withUser = (overrides: StoredFields): AdminRecords => ({
  ...complete,
  user: { ...complete.user, ...overrides },
});

function codeOf(run: () => unknown): string {
  try {
    run();
    return 'accepted';
  } catch (error) {
    return error instanceof AppError ? error.code : 'defect';
  }
}

const guard = (identity: VerifiedIdentity, records: AdminRecords) =>
  codeOf(() => requireReadyAdmin(identity, records, isTimestamp));

const web = (overrides: StoredFields = {}) => ({
  contractVersion: 1,
  operationId: null,
  client: { platform: 'WEB', buildNumber: null },
  payload: {},
  ...overrides,
});

describe('WEB envelope (SEC-ROLE-TC-002)', () => {
  it('accepts exactly the admin web client', () => {
    expect(parseAdminEnvelope(web(), 'read')).toEqual({ operationId: null, payload: {} });
    const mutation = web({ operationId: operationUuid(1), payload: { a: 1 } });
    expect(parseAdminEnvelope(mutation, 'mutation')).toEqual({
      operationId: operationUuid(1),
      payload: { a: 1 },
    });
  });

  it.each([
    ['a missing body', null],
    ['an unknown top-level key', web({ role: 'APP_ADMIN' })],
    ['a missing client', { contractVersion: 1, operationId: null, payload: {} }],
    ['an Android client', web({ client: { platform: 'ANDROID', buildNumber: 1 } })],
    ['an iOS client without a build', web({ client: { platform: 'IOS', buildNumber: null } })],
    ['a WEB build number', web({ client: { platform: 'WEB', buildNumber: 1 } })],
    ['a missing build number', web({ client: { platform: 'WEB' } })],
    ['an unknown client key', web({ client: { platform: 'WEB', buildNumber: null, uid: UID } })],
    ['a read with an operation', web({ operationId: operationUuid(1) })],
    ['a payload list', web({ payload: [] })],
    ['a text version', web({ contractVersion: '1' })],
    ['a fractional version', web({ contractVersion: 1.5 })],
  ])('refuses %s', (_, data) => {
    expect(codeOf(() => parseAdminEnvelope(data, 'read'))).toBe('INVALID_INPUT');
  });

  it('needs a UUID v4 for a mutation and names another version', () => {
    for (const operationId of [null, 'x', operationUuid(1).replace('-4', '-1')]) {
      expect(codeOf(() => parseAdminEnvelope(web({ operationId }), 'mutation'))).toBe(
        'INVALID_INPUT',
      );
    }
    expect(codeOf(() => parseAdminEnvelope(web({ contractVersion: 2 }), 'read'))).toBe(
      'INVALID_CONTRACT_VERSION',
    );
  });

  it('accepts no payload field for the configuration', () => {
    expect(codeOf(() => parseAdminGetMobileConfig(web()))).toBe('accepted');
    for (const name of ['role', 'uid', 'email', 'password', 'other']) {
      const data = web({ payload: { [name]: 'x' } });
      expect(codeOf(() => parseAdminGetMobileConfig(data))).toBe('INVALID_INPUT');
    }
  });

  it('stays closed for the mobile callables', () => {
    expect(codeOf(() => parseEnvelope(web(), 'read'))).toBe('INVALID_INPUT');
    const numbered = web({ client: { platform: 'WEB', buildNumber: 1 } });
    expect(codeOf(() => parseEnvelope(numbered, 'read'))).toBe('INVALID_INPUT');
  });
});

describe('admin guard (SEC-ROLE-TC-003/005/009)', () => {
  it('accepts a complete administrator and gives only its own record', () => {
    expect(requireReadyAdmin(verified, complete, isTimestamp)).toEqual({
      uid: UID,
      user: complete.user,
    });
    expect(guard(verified, withUser({ minAuthTimeSec: T0_SEC }))).toBe('accepted');
  });

  it('lets each problem win over the later ones', () => {
    const worst = { status: 'DELETING', role: 'USER', username: 'X', minAuthTimeSec: T0_SEC + 1 };
    const missing = { deletionJobExists: false, user: null, reservation: null };
    expect(guard(unverified, { ...missing, deletionJobExists: true })).toBe('ACCOUNT_DELETING');
    expect(guard(unverified, { ...withUser(worst), deletionJobExists: true })).toBe(
      'ACCOUNT_DELETING',
    );
    expect(guard(unverified, withUser(worst))).toBe('ACCOUNT_DELETING');
    expect(guard(unverified, missing)).toBe('PROFILE_REQUIRED');
    expect(guard(unverified, withUser({ ...worst, status: 'SUSPENDED' }))).toBe(
      'ACCOUNT_SUSPENDED',
    );
    const active = { ...worst, status: 'ACTIVE' };
    expect(guard(unverified, withUser(active))).toBe('ROLE_NOT_ALLOWED');
    expect(guard(unverified, withUser({ ...active, role: 'APP_ADMIN' }))).toBe('INTERNAL_ERROR');
    const stale = withUser({ minAuthTimeSec: T0_SEC + 1 });
    expect(guard(unverified, stale)).toBe('EMAIL_NOT_VERIFIED');
    expect(guard(verified, stale)).toBe('SESSION_INVALID');
  });

  it('refuses an unusable session time', () => {
    expect(guard({ ...verified, authTimeSec: null }, complete)).toBe('SESSION_INVALID');
    for (const minAuthTimeSec of [undefined, -1, 1.5, '0']) {
      expect(guard(verified, withUser({ minAuthTimeSec }))).toBe('SESSION_INVALID');
    }
  });

  it.each([
    ['an unknown role', withUser({ role: 'OWNER' })],
    ['a missing role', withUser({ role: undefined })],
    ['an unknown status', withUser({ status: 'PAUSED' })],
    ['a missing reservation', { ...complete, reservation: null }],
    ['a foreign reservation', { ...complete, reservation: { uid: 'uid-b', createdAt: T0 } }],
    ['a reservation without a time', { ...complete, reservation: { uid: UID } }],
    ['a missing name', withUser({ firstName: undefined })],
    ['another plan', withUser({ membershipPlan: 'PREMIUM' })],
    ['a deletion mark without a job', withUser({ deletionRequestedAt: T0 })],
  ])('gives no access with %s', (_, records) => {
    expect(guard(verified, records)).toBe('INTERNAL_ERROR');
  });
});

describe('initial admin documents', () => {
  it('differ from a mobile user only in the role and have no public part', () => {
    const { user, reservation } = initialDocuments(UID, profileInput(1), T0);
    expect(initialAdminDocuments(UID, profileInput(1), T0)).toEqual({
      user: { ...user, role: 'APP_ADMIN' },
      reservation,
    });
    expect(user).toMatchObject({ role: 'USER', membershipPlan: 'FREE' });
  });
});

describe('adminGetMobileConfig', () => {
  const AT = instantOf(T0);

  function run(config: StoredFields | null, refuse?: AppError) {
    const steps: string[] = [];
    const store: ConfigStore = {
      read: (work) =>
        work({
          readyAdmin: ({ uid }): Promise<ReadyAdmin> => {
            steps.push('guard');
            return refuse ? Promise.reject(refuse) : Promise.resolve({ uid, user: {} });
          },
          mobileConfig: () => {
            steps.push('config');
            return Promise.resolve(config);
          },
        }),
    };
    const result = getAdminMobileConfig(store, verified, () => {
      steps.push('parse');
    });
    return { steps, result };
  }

  it('gives exactly the contract fields, also in maintenance with high builds', async () => {
    const overrides = {
      androidMinBuild: 900,
      iosMinBuild: 901,
      maintenanceEnabled: true,
      maintenanceMessage: 'Bakım',
      configVersion: 7,
      internalNote: 'hidden',
    };
    const { steps, result } = run(appConfig(AT, overrides));
    expect(await result).toEqual({
      androidMinBuild: 900,
      iosMinBuild: 901,
      maintenanceEnabled: true,
      maintenanceMessage: 'Bakım',
      configVersion: 7,
      updatedAt: T0.toISOString(),
    });
    expect(steps).toEqual(['guard', 'parse', 'config']);
  });

  it('refuses before the request and the configuration are read', async () => {
    const { steps, result } = run(appConfig(AT), new AppError('ROLE_NOT_ALLOWED'));
    await expect(result).rejects.toMatchObject({ code: 'ROLE_NOT_ALLOWED' });
    expect(steps).toEqual(['guard']);
  });

  it.each([
    ['a missing', null],
    ['a zero build in the', appConfig(AT, { iosMinBuild: 0 })],
    ['a text flag in the', appConfig(AT, { maintenanceEnabled: 'no' })],
    ['an empty message in the', appConfig(AT, { maintenanceMessage: '' })],
    ['a missing time in the', appConfig(AT, { updatedAt: null })],
  ])('does not guess with %s configuration', async (_, config) => {
    await expect(run(config).result).rejects.toMatchObject({ code: 'TEMPORARILY_UNAVAILABLE' });
  });
});
