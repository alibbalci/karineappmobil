import type { Auth } from 'firebase-admin/auth';
import type {
  DocumentReference,
  DocumentSnapshot,
  Firestore,
  Transaction,
} from 'firebase-admin/firestore';
import { Timestamp } from 'firebase-admin/firestore';

import type { AccountHealth } from '../../../core/auth/account-health.js';
import type { ReadyAccount } from '../../../core/auth/ready-account.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { AccountStore, CreationKeys } from '../application/account-store.js';
import type { AuthStanding } from '../domain/account-health.js';
import { accountHealthOf } from '../domain/account-health.js';
import type { AccountRecords } from '../domain/account-records.js';
import { requireOpenAccount, resolveAccountState } from '../domain/account-state.js';
import { isUsername } from '../domain/profile-input.js';

type ReadAll = (...references: DocumentReference[]) => Promise<DocumentSnapshot[]>;

const isTimestamp = (value: unknown): boolean => value instanceof Timestamp;

const references = (database: Firestore, uid: string) => ({
  user: database.doc(`users/${uid}`),
  publicProfile: database.doc(`public_profiles/${uid}`),
  statistics: database.doc(`user_statistics/${uid}`),
  deletion: database.doc(`account_deletions/${uid}`),
});

async function readRecords(
  database: Firestore,
  uid: string,
  readAll: ReadAll,
): Promise<AccountRecords> {
  const { user, publicProfile, statistics, deletion } = references(database, uid);
  const [userDocument, profileDocument, statisticsDocument, deletionDocument] = await readAll(
    user,
    publicProfile,
    statistics,
    deletion,
  );
  const userData = dataOf(userDocument);
  const username = userData?.['username'];
  const [reservation] = isUsername(username)
    ? await readAll(database.doc(`usernames/${username}`))
    : [];
  return {
    deletionJobExists: deletionDocument?.exists === true,
    user: userData,
    publicProfile: dataOf(profileDocument),
    statistics: dataOf(statisticsDocument),
    reservation: dataOf(reservation),
  };
}

/**
 * The account guard of protected callables. It reads inside the caller's
 * transaction, so the account and the business data belong to one moment.
 */
export async function readReadyAccount(
  database: Firestore,
  transaction: Transaction,
  identity: VerifiedIdentity,
): Promise<ReadyAccount> {
  const records = await readRecords(database, identity.uid, (...targets) =>
    transaction.getAll(...targets),
  );
  const state = requireOpenAccount(resolveAccountState(identity, records, isTimestamp));
  if (state !== 'READY') {
    throw new AppError(state === 'PROFILE_REQUIRED' ? state : 'EMAIL_NOT_VERIFIED');
  }
  if (records.user === null || records.publicProfile === null) {
    throw new AppError('INTERNAL_ERROR');
  }
  return { user: records.user, publicProfile: records.publicProfile };
}

/** Whether another account can start or continue a duel right now. */
export async function readAccountHealth(
  auth: Auth,
  database: Firestore,
  transaction: Transaction,
  uid: string,
): Promise<AccountHealth> {
  const [standing, records] = await Promise.all([
    readAuthStanding(auth, uid),
    readRecords(database, uid, (...targets) => transaction.getAll(...targets)),
  ]);
  return accountHealthOf(uid, standing, records, isTimestamp);
}

/** Only a confirmed missing account is gone; other failures may pass. */
async function readAuthStanding(auth: Auth, uid: string): Promise<AuthStanding | null> {
  try {
    const { disabled, emailVerified } = await auth.getUser(uid);
    return { disabled, emailVerified };
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'auth/user-not-found') {
      return null;
    }
    throw new AppError('TEMPORARILY_UNAVAILABLE');
  }
}

export function createFirestoreAccountStore(database: Firestore, now: () => Date): AccountStore {
  return {
    isTimestamp,

    // One read-only transaction, so the documents belong to one moment.
    readRecords: (uid) =>
      database.runTransaction(
        (transaction) => readRecords(database, uid, (...targets) => transaction.getAll(...targets)),
        { readOnly: true },
      ),

    runCreation: (keys: CreationKeys, decide) =>
      database.runTransaction(async (transaction) => {
        const reservation = database.doc(`usernames/${keys.username}`);
        const operation = database.doc(`api_operations/${keys.operationKey}`);
        const [records, [reservationDocument, operationDocument]] = await Promise.all([
          readRecords(database, keys.uid, (...targets) => transaction.getAll(...targets)),
          transaction.getAll(reservation, operation),
        ]);
        const { writes, result } = decide({
          records,
          requestedReservation: dataOf(reservationDocument),
          operation: dataOf(operationDocument),
          at: Timestamp.fromDate(now()),
        });
        if (writes.documents !== null) {
          const target = references(database, keys.uid);
          transaction.create(target.user, writes.documents.user);
          transaction.create(target.publicProfile, writes.documents.publicProfile);
          transaction.create(target.statistics, writes.documents.statistics);
          transaction.create(reservation, writes.documents.reservation);
        }
        if (writes.operation !== null) {
          transaction.create(operation, writes.operation);
        }
        return result;
      }),
  };
}

function dataOf(snapshot: DocumentSnapshot | undefined): Readonly<Record<string, unknown>> | null {
  return snapshot?.data() ?? null;
}
