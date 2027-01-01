import { assertLocalEnvironment } from '../../../core/auth/local-environment.js';
import type { ProfileInput } from '../domain/profile-input.js';
import { isStrongPassword, parseAdminArguments } from '../domain/admin-provision-input.js';

export interface NewAuthAccount {
  readonly email: string;
  readonly password: string;
  readonly emailVerified: boolean;
}

/** Auth and Firestore of one environment. No method changes an existing account. */
export interface AdminProvisionStore {
  isUsernameTaken(username: string): Promise<boolean>;
  /** Creates a disabled account and gives its UID; null when the e-mail is taken. */
  createDisabledAccount(account: NewAuthAccount): Promise<string | null>;
  /** Creates both admin documents or none; fails when any related one exists. */
  createAdminRecords(uid: string, input: ProfileInput): Promise<void>;
  enableAccount(uid: string): Promise<void>;
}

export interface ProvisionDependencies {
  readonly environment: Readonly<Record<string, string | undefined>>;
  readonly args: readonly string[];
  readonly readPassword: () => Promise<string>;
  /** Built only after the environment check has passed. */
  readonly openStore: () => AdminProvisionStore;
}

export interface ProvisionedAdmin {
  readonly uid: string;
  readonly email: string;
  readonly username: string;
  readonly emailVerified: boolean;
}

const MESSAGES = {
  INVALID_ARGUMENTS:
    'usage: --admin --email <name@example.test> --username <3-20 of a-z 0-9 _> ' +
    '--first-name <name> --last-name <name> [--verified-fixture]; the password comes from stdin',
  INVALID_PASSWORD:
    'the password needs one line with 8 or more characters, an upper case letter, ' +
    'a lower case letter and a digit',
  EMAIL_TAKEN: 'this e-mail already has an account; nothing was changed',
  USERNAME_TAKEN: 'this username is already reserved; nothing was changed',
  NOT_CREATED: 'the Auth account could not be created',
  INCOMPLETE:
    'provisioning did not finish, so this account is not a usable administrator. ' +
    'Remove it by hand in the local Emulator UI, or restart the emulators, then try again',
} as const;

/** Its message is fixed text; it never holds the password or a provider's error. */
export class AdminProvisionError extends Error {
  readonly code: keyof typeof MESSAGES;

  constructor(code: keyof typeof MESSAGES, uid?: string) {
    super(uid === undefined ? MESSAGES[code] : `${MESSAGES[code]} (uid ${uid})`);
    this.name = 'AdminProvisionError';
    this.code = code;
  }
}

/**
 * Creates one new administrator in the local emulators. The account is enabled
 * only after its documents are committed. After an unclear failure it is left
 * as it is, because deleting or reusing it could touch someone else's data.
 */
export async function provisionLocalAdmin(
  dependencies: ProvisionDependencies,
): Promise<ProvisionedAdmin> {
  assertLocalEnvironment(dependencies.environment);
  const input = parseAdminArguments(dependencies.args);
  if (input === null) {
    throw new AdminProvisionError('INVALID_ARGUMENTS');
  }
  const password = await dependencies.readPassword();
  if (!isStrongPassword(password)) {
    throw new AdminProvisionError('INVALID_PASSWORD');
  }

  const { email, profile, verifiedFixture: emailVerified } = input;
  const account = { email, password, emailVerified };
  const uid = await createAdministrator(dependencies.openStore(), account, profile);
  return { uid, email, username: profile.username, emailVerified };
}

/** The steps after every check, without any knowledge of the environment. */
export async function createAdministrator(
  store: AdminProvisionStore,
  account: NewAuthAccount,
  profile: ProfileInput,
): Promise<string> {
  const uid = await createAccount(store, account, profile.username);
  try {
    await store.createAdminRecords(uid, profile);
    await store.enableAccount(uid);
  } catch {
    throw new AdminProvisionError('INCOMPLETE', uid);
  }
  return uid;
}

async function createAccount(
  store: AdminProvisionStore,
  account: NewAuthAccount,
  username: string,
): Promise<string> {
  let uid: string | null;
  try {
    // Only avoids a useless account; the transaction decides about the name.
    if (await store.isUsernameTaken(username)) {
      throw new AdminProvisionError('USERNAME_TAKEN');
    }
    uid = await store.createDisabledAccount(account);
  } catch (error) {
    throw error instanceof AdminProvisionError ? error : new AdminProvisionError('NOT_CREATED');
  }
  if (uid === null) {
    throw new AdminProvisionError('EMAIL_TAKEN');
  }
  return uid;
}
