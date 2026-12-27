import type { DocumentReference, DocumentSnapshot, Firestore } from 'firebase-admin/firestore';
import { Timestamp } from 'firebase-admin/firestore';

import type { AccountStore, CreationKeys } from '../application/account-store.js';
import type { AccountRecords } from '../domain/account-records.js';
import { isUsername } from '../domain/profile-input.js';

type ReadAll = (...references: DocumentReference[]) => Promise<DocumentSnapshot[]>;

export function createFirestoreAccountStore(database: Firestore, now: () => Date): AccountStore {
  const references = (uid: string) => ({
    user: database.doc(`users/${uid}`),
    publicProfile: database.doc(`public_profiles/${uid}`),
    statistics: database.doc(`user_statistics/${uid}`),
    deletion: database.doc(`account_deletions/${uid}`),
  });

  const readRecords = async (uid: string, readAll: ReadAll): Promise<AccountRecords> => {
    const { user, publicProfile, statistics, deletion } = references(uid);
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
  };

  return {
    isTimestamp: (value) => value instanceof Timestamp,

    // One read-only transaction, so the documents belong to one moment.
    readRecords: (uid) =>
      database.runTransaction(
        (transaction) => readRecords(uid, (...targets) => transaction.getAll(...targets)),
        { readOnly: true },
      ),

    runCreation: (keys: CreationKeys, decide) =>
      database.runTransaction(async (transaction) => {
        const reservation = database.doc(`usernames/${keys.username}`);
        const operation = database.doc(`api_operations/${keys.operationKey}`);
        const [records, [reservationDocument, operationDocument]] = await Promise.all([
          readRecords(keys.uid, (...targets) => transaction.getAll(...targets)),
          transaction.getAll(reservation, operation),
        ]);
        const { writes, result } = decide({
          records,
          requestedReservation: dataOf(reservationDocument),
          operation: dataOf(operationDocument),
          at: Timestamp.fromDate(now()),
        });
        if (writes.documents !== null) {
          const target = references(keys.uid);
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
