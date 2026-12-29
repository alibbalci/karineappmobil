import type { Auth } from 'firebase-admin/auth';

import { AppError } from '../errors/app-error.js';
import type { VerifiedIdentity } from './verified-identity.js';
import { toIdentityError } from './verified-identity.js';

/** Verifies the raw ID token with a revocation check (PDD-06 3.4). */
export async function verifyIdentity(auth: Auth, rawToken: string): Promise<VerifiedIdentity> {
  try {
    const token = await auth.verifyIdToken(rawToken, true);
    const user = await auth.getUser(token.uid);
    const hasPassword = user.providerData.some((provider) => provider.providerId === 'password');
    if (user.disabled || user.email === undefined || !hasPassword) {
      throw new AppError('SESSION_INVALID');
    }
    return {
      uid: token.uid,
      emailVerified: user.emailVerified && token.email_verified === true,
      authTimeSec: Number.isSafeInteger(token.auth_time) ? token.auth_time : null,
    };
  } catch (error) {
    throw toIdentityError(error);
  }
}

/** The account's address, which only its owner may see (PDD-11 4.3). */
export async function readOwnEmail(auth: Auth, uid: string): Promise<string> {
  try {
    const { email } = await auth.getUser(uid);
    if (email === undefined) {
      throw new AppError('SESSION_INVALID');
    }
    return email;
  } catch (error) {
    throw toIdentityError(error);
  }
}

/** What the backend itself needs from an Auth account. */
export interface AuthRecord {
  readonly email: string | null;
  readonly emailVerified: boolean;
  readonly disabled: boolean;
}

/** Up to 100 accounts; one that does not exist has no entry. */
export async function readAuthRecords(
  auth: Auth,
  uids: readonly string[],
): Promise<ReadonlyMap<string, AuthRecord>> {
  if (uids.length === 0) {
    return new Map();
  }
  try {
    const { users } = await auth.getUsers(uids.map((uid) => ({ uid })));
    return new Map(
      users.map(({ uid, email, emailVerified, disabled }) => [
        uid,
        { email: email ?? null, emailVerified, disabled },
      ]),
    );
  } catch {
    // Missing accounts are no error here, so whatever failed may pass.
    throw new AppError('TEMPORARILY_UNAVAILABLE');
  }
}
