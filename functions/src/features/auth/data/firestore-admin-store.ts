import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { Timestamp } from 'firebase-admin/firestore';

import type { ReadReadyAdmin } from '../../../core/auth/ready-admin.js';
import { createDocumentReader } from '../../../core/contract/document-reader.js';
import type { AdminReader, AdminStore } from '../application/admin-store.js';
import { requireReadyAdmin } from '../domain/admin-state.js';
import { isUsername } from '../domain/profile-input.js';

/** The guard of every admin callable; it reads only the caller's own records. */
export const readReadyAdmin: ReadReadyAdmin = async (database, transaction, identity) => {
  const [user, deletion] = await transaction.getAll(
    database.doc(`users/${identity.uid}`),
    database.doc(`account_deletions/${identity.uid}`),
  );
  const fields = user?.data() ?? null;
  const username: unknown = fields?.['username'];
  const reservation = isUsername(username)
    ? await transaction.get(database.doc(`usernames/${username}`))
    : undefined;
  return requireReadyAdmin(
    identity,
    {
      deletionJobExists: deletion?.exists === true,
      user: fields,
      reservation: reservation?.data() ?? null,
    },
    (value) => value instanceof Timestamp,
  );
};

export function createFirestoreAdminStore(database: Firestore): AdminStore {
  return {
    read: (work) =>
      database.runTransaction((transaction) => work(createReader(database, transaction)), {
        readOnly: true,
      }),
  };
}

function createReader(database: Firestore, transaction: Transaction): AdminReader {
  const read = createDocumentReader(database, transaction);
  return {
    readyAdmin: (identity) => readReadyAdmin(database, transaction, identity),
    mobileConfig: () => read.document('app_config/mobile'),
  };
}
