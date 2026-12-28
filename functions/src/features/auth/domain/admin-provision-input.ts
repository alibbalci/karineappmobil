import { normalizeName } from '../../../core/contract/person-name.js';
import type { ProfileInput } from './profile-input.js';
import { isUsername } from './profile-input.js';

export interface AdminProvisionInput {
  readonly email: string;
  readonly profile: ProfileInput;
  /** Only for synthetic emulator accounts: the address counts as verified. */
  readonly verifiedFixture: boolean;
}

const VALUE_OPTIONS = ['--email', '--username', '--first-name', '--last-name'];
/** The reserved `.test` domain can never belong to a real person. */
const TEST_EMAIL = /^[a-z0-9._+-]{1,64}@(?:[a-z0-9-]{1,63}\.)+test$/;

/** The options of `seed:local -- --admin`, or null when anything is wrong. */
export function parseAdminArguments(args: readonly string[]): AdminProvisionInput | null {
  const values = new Map<string, string>();
  const flags = new Set<string>();
  for (let index = 0; index < args.length; index += 1) {
    const name = args[index] ?? '';
    if (values.has(name) || flags.has(name)) {
      return null;
    }
    if (name === '--admin' || name === '--verified-fixture') {
      flags.add(name);
    } else if (VALUE_OPTIONS.includes(name)) {
      index += 1;
      values.set(name, args[index] ?? '');
    } else {
      return null;
    }
  }
  const email = values.get('--email') ?? '';
  const username = values.get('--username');
  const firstName = normalizeName(values.get('--first-name'));
  const lastName = normalizeName(values.get('--last-name'));
  if (
    !flags.has('--admin') ||
    !TEST_EMAIL.test(email) ||
    !isUsername(username) ||
    firstName === null ||
    lastName === null
  ) {
    return null;
  }
  return {
    email,
    profile: { firstName, lastName, username },
    verifiedFixture: flags.has('--verified-fixture'),
  };
}

/** PDD-06 3.1: 8 code points with an upper case letter, a lower case one and a digit. */
export function isStrongPassword(password: string): boolean {
  return (
    Array.from(password).length >= 8 &&
    [/[A-Z]/, /[a-z]/, /[0-9]/].every((pattern) => pattern.test(password))
  );
}
