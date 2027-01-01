import { requireDevCli } from '../../../core/auth/dev-cli-environment.js';
import { DEV_PROJECT_ID } from '../../../core/auth/runtime-environment.js';
import { normalizeName } from '../../../core/contract/person-name.js';
import { isStrongPassword } from '../domain/admin-provision-input.js';
import type { ProfileInput } from '../domain/profile-input.js';
import { isUsername } from '../domain/profile-input.js';
import type { AdminProvisionStore } from './provision-local-admin.js';
import { AdminProvisionError, createAdministrator } from './provision-local-admin.js';

/** The owner's terminal. What it reads is never logged or passed on. */
export interface OwnerTerminal {
  readonly isInteractive: boolean;
  ask(prompt: string): Promise<string>;
  askHidden(prompt: string): Promise<string>;
}

export interface DevProvisionDependencies {
  readonly environment: Readonly<Record<string, string | undefined>>;
  readonly args: readonly string[];
  readonly terminal: OwnerTerminal;
  /** Fails when Firebase Authentication does not accept the owner's login. */
  readonly verifyCredentials: () => Promise<void>;
  /** Built only after every check has passed. */
  readonly openStore: () => AdminProvisionStore;
}

const MESSAGES = {
  INVALID_ARGUMENTS:
    'usage: --project karine-dev --username <3-20 of a-z 0-9 _> --first-name <name> ' +
    '--last-name <name>; the e-mail and the password are asked in the terminal',
  NOT_INTERACTIVE: 'an interactive terminal is required; nothing was read',
  INVALID_EMAIL: 'this needs the address of a real inbox that you can open; nothing was changed',
  NOT_CONFIRMED: 'not confirmed; nothing was changed',
  INVALID_PASSWORD:
    'the password needs 8 or more characters, an upper case letter, a lower case letter ' +
    'and a digit; nothing was changed',
  NO_CREDENTIALS:
    'Firebase Authentication did not accept the application default credentials. Sign in with ' +
    "the project's own OAuth client, as the README describes; nothing was changed",
  EMAIL_TAKEN: 'this e-mail already has an account; nothing was changed',
  USERNAME_TAKEN: 'this username is already reserved; nothing was changed',
  NOT_CREATED:
    'the Auth account was not confirmed. Look for a disabled account in the Firebase Console ' +
    'before you try again',
  INCOMPLETE:
    'provisioning did not finish, so the new account is not a usable administrator. Nothing ' +
    'was deleted; look at it in the Firebase Console before you try again',
} as const;

/** Fixed texts only: no address, UID, password or provider error. */
export class DevAdminProvisionError extends Error {
  readonly code: keyof typeof MESSAGES;

  constructor(code: keyof typeof MESSAGES) {
    super(MESSAGES[code]);
    this.name = 'DevAdminProvisionError';
    this.code = code;
  }
}

const OPTIONS = ['--username', '--first-name', '--last-name'];
const EMAIL = /^[a-z0-9._+-]{1,64}@(?:[a-z0-9-]{1,63}\.)+[a-z]{2,63}$/;
/** Nobody can open an inbox there, so the address could never be verified. */
const RESERVED_DOMAIN = /(?:\.(?:test|example|invalid|localhost)|[@.]example\.(?:com|net|org))$/;

/** The profile, or null when an option is missing, unknown or repeated. */
export function parseDevAdminArguments(args: readonly string[]): ProfileInput | null {
  const values = new Map<string, string>();
  for (let index = 0; index < args.length; index += 2) {
    const name = args[index] ?? '';
    if (!OPTIONS.includes(name) || values.has(name)) {
      return null;
    }
    values.set(name, args[index + 1] ?? '');
  }
  const username = values.get('--username');
  const firstName = normalizeName(values.get('--first-name'));
  const lastName = normalizeName(values.get('--last-name'));
  return isUsername(username) && firstName !== null && lastName !== null
    ? { username, firstName, lastName }
    : null;
}

/**
 * Creates one new administrator in the dev project. It never changes an
 * account that exists, and the address always starts as not verified.
 */
export async function provisionDevAdmin(dependencies: DevProvisionDependencies): Promise<void> {
  const { environment, args, terminal, verifyCredentials, openStore } = dependencies;
  const profile = parseDevAdminArguments(requireDevCli(environment, args));
  if (profile === null) {
    throw new DevAdminProvisionError('INVALID_ARGUMENTS');
  }
  if (!terminal.isInteractive) {
    throw new DevAdminProvisionError('NOT_INTERACTIVE');
  }
  // An argument would stay in the shell history and in the output of npm.
  const email = (await terminal.ask('E-mail of the new administrator: ')).trim();
  if (!EMAIL.test(email) || RESERVED_DOMAIN.test(email)) {
    throw new DevAdminProvisionError('INVALID_EMAIL');
  }
  const answer = await terminal.ask(`Type ${DEV_PROJECT_ID} to create it in that project: `);
  if (answer.trim() !== DEV_PROJECT_ID) {
    throw new DevAdminProvisionError('NOT_CONFIRMED');
  }
  const password = await terminal.askHidden('Password (hidden): ');
  if (!isStrongPassword(password)) {
    throw new DevAdminProvisionError('INVALID_PASSWORD');
  }
  try {
    await verifyCredentials();
  } catch {
    throw new DevAdminProvisionError('NO_CREDENTIALS');
  }
  try {
    await createAdministrator(openStore(), { email, password, emailVerified: false }, profile);
  } catch (error) {
    // The shared error names the UID, which stays out of every output here.
    throw new DevAdminProvisionError(
      error instanceof AdminProvisionError ? error.code : 'NOT_CREATED',
    );
  }
}
