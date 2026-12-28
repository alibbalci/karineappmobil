import { describe, expect, it } from 'vitest';

import {
  LOCAL_AUTH_HOST,
  LOCAL_FIRESTORE_HOST,
  LOCAL_PROJECT_ID,
} from '../../src/core/auth/local-environment.js';
import type {
  AdminProvisionStore,
  NewAuthAccount,
} from '../../src/features/auth/application/provision-local-admin.js';
import { provisionLocalAdmin } from '../../src/features/auth/application/provision-local-admin.js';
import {
  isStrongPassword,
  parseAdminArguments,
} from '../../src/features/auth/domain/admin-provision-input.js';
import { PASSWORD } from '../fixtures/accounts.js';

const ENVIRONMENT: Readonly<Record<string, string | undefined>> = {
  GCLOUD_PROJECT: LOCAL_PROJECT_ID,
  FIREBASE_AUTH_EMULATOR_HOST: LOCAL_AUTH_HOST,
  FIRESTORE_EMULATOR_HOST: LOCAL_FIRESTORE_HOST,
};
const VALUES: Readonly<Record<string, string>> = {
  '--email': 'admin@example.test',
  '--username': 'karine_admin',
  '--first-name': 'Ada',
  '--last-name': 'Yönetici',
};
const argumentsOf = (values = VALUES) => ['--admin', ...Object.entries(values).flat()];

/** Records every step; `failAt` throws there as a provider would. */
function world(
  overrides: Partial<AdminProvisionStore> = {},
  failAt?: 'name' | 'create' | 'records' | 'enable',
) {
  const steps: string[] = [];
  const accounts: NewAuthAccount[] = [];
  const step = (name: string): Promise<void> => {
    steps.push(name);
    return name === failAt
      ? Promise.reject(new Error(`provider text with ${PASSWORD}`))
      : Promise.resolve();
  };
  const store: AdminProvisionStore = {
    isUsernameTaken: async () => {
      await step('name');
      return false;
    },
    createDisabledAccount: async (account) => {
      accounts.push(account);
      await step('create');
      return 'uid-new';
    },
    createAdminRecords: () => step('records'),
    enableAccount: () => step('enable'),
    ...overrides,
  };
  const run = ({ environment = ENVIRONMENT, args = argumentsOf(), password = PASSWORD } = {}) =>
    provisionLocalAdmin({
      environment,
      args,
      readPassword: () => {
        steps.push('password');
        return Promise.resolve(password);
      },
      openStore: () => {
        steps.push('open');
        return store;
      },
    });
  return { steps, accounts, run };
}

describe('admin arguments', () => {
  it('reads every option in any order', () => {
    const profile = { firstName: 'Ada', lastName: 'Yönetici', username: 'karine_admin' };
    const input = { email: 'admin@example.test', profile };
    expect(parseAdminArguments(argumentsOf())).toEqual({ ...input, verifiedFixture: false });
    const reversed = ['--verified-fixture', ...Object.entries(VALUES).reverse().flat(), '--admin'];
    expect(parseAdminArguments(reversed)).toEqual({ ...input, verifiedFixture: true });
  });

  it.each([
    ['no --admin', argumentsOf().slice(1)],
    ['an unknown option', [...argumentsOf(), '--role', 'USER']],
    ['a password option', [...argumentsOf(), '--password', PASSWORD]],
    ['a loose value', [...argumentsOf(), 'extra']],
    ['a repeated option', [...argumentsOf(), '--email', 'other@example.test']],
    ['a repeated flag', [...argumentsOf(), '--admin']],
    ['a missing last value', argumentsOf().slice(0, -1)],
    ['a missing option', argumentsOf().slice(0, -2)],
    ['a real domain', argumentsOf({ ...VALUES, '--email': 'admin@example.com' })],
    ['a hidden real domain', argumentsOf({ ...VALUES, '--email': 'a@example.test@x.com' })],
    ['a bare top domain', argumentsOf({ ...VALUES, '--email': 'admin@test' })],
    ['a line break', argumentsOf({ ...VALUES, '--email': 'admin@example.test\n' })],
    ['an invalid username', argumentsOf({ ...VALUES, '--username': 'Admin' })],
    ['a short name', argumentsOf({ ...VALUES, '--first-name': 'A' })],
  ])('refuses %s', (_, args) => {
    expect(parseAdminArguments(args)).toBeNull();
  });

  it('applies the password policy of the app', () => {
    expect(isStrongPassword(PASSWORD)).toBe(true);
    for (const weak of ['', 'Test123', 'test1234', 'TEST1234', 'Testtest', 'Ş1şşşşşş']) {
      expect(isStrongPassword(weak)).toBe(false);
    }
  });
});

describe('local admin provisioning', () => {
  it('enables the account only after its documents', async () => {
    const { steps, accounts, run } = world();
    expect(await run()).toEqual({
      uid: 'uid-new',
      email: 'admin@example.test',
      username: 'karine_admin',
      emailVerified: false,
    });
    expect(steps).toEqual(['password', 'open', 'name', 'create', 'records', 'enable']);
    expect(accounts).toEqual([
      { email: 'admin@example.test', password: PASSWORD, emailVerified: false },
    ]);
  });

  it('marks the address as verified only for the explicit fixture', async () => {
    const { accounts, run } = world();
    expect(await run({ args: [...argumentsOf(), '--verified-fixture'] })).toMatchObject({
      emailVerified: true,
    });
    expect(accounts[0]?.emailVerified).toBe(true);
  });

  it('does nothing outside the local emulators', async () => {
    for (const change of [
      { GCLOUD_PROJECT: 'karine-prod' },
      { FIREBASE_AUTH_EMULATOR_HOST: undefined },
      { FIRESTORE_EMULATOR_HOST: 'firestore.example.test:8080' },
    ]) {
      const { steps, run } = world();
      const environment = { ...ENVIRONMENT, ...change };
      await expect(run({ environment })).rejects.toMatchObject({ name: 'EnvironmentError' });
      expect(steps).toEqual([]);
    }
  });

  it('reads no password for bad arguments and opens nothing for a weak one', async () => {
    const bad = world();
    await expect(bad.run({ args: ['--admin'] })).rejects.toMatchObject({
      code: 'INVALID_ARGUMENTS',
    });
    expect(bad.steps).toEqual([]);
    const weak = world();
    await expect(weak.run({ password: 'short' })).rejects.toMatchObject({
      code: 'INVALID_PASSWORD',
    });
    expect(weak.steps).toEqual(['password']);
  });

  it('creates nothing for a taken username and writes nothing for a taken e-mail', async () => {
    const name = world({ isUsernameTaken: () => Promise.resolve(true) });
    await expect(name.run()).rejects.toMatchObject({ code: 'USERNAME_TAKEN' });
    expect(name.steps).toEqual(['password', 'open']);
    const email = world({ createDisabledAccount: () => Promise.resolve(null) });
    await expect(email.run()).rejects.toMatchObject({ code: 'EMAIL_TAKEN' });
    expect(email.steps).toEqual(['password', 'open', 'name']);
  });

  it.each([
    ['name', 'NOT_CREATED', 'name'],
    ['create', 'NOT_CREATED', 'create'],
    ['records', 'INCOMPLETE', 'records'],
    ['enable', 'INCOMPLETE', 'enable'],
  ] as const)('stops safely when %s fails', async (failAt, code, last) => {
    const { steps, run } = world({}, failAt);
    const error = await run().then(
      () => null,
      (reason: unknown) => reason,
    );
    expect(error).toMatchObject({ code });
    expect(steps.at(-1)).toBe(last);
    expect(String(error)).not.toContain(PASSWORD);
    expect(String(error)).not.toContain('provider text');
    if (code === 'INCOMPLETE') {
      expect(String(error)).toContain('uid-new');
    }
  });
});
