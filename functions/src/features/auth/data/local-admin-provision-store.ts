import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import { Timestamp } from 'firebase-admin/firestore';

import type { AdminProvisionStore } from '../application/provision-local-admin.js';
import { initialAdminDocuments } from '../domain/admin-creation.js';

const EMAIL_EXISTS = 'auth/email-already-exists';

export function createLocalAdminProvisionStore(
  auth: Auth,
  database: Firestore,
): AdminProvisionStore {
  return {
    isUsernameTaken: async (username) => (await database.doc(`usernames/${username}`).get()).exists,

    createDisabledAccount: async (account) => {
      try {
        return (await auth.createUser({ ...account, disabled: true })).uid;
      } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === EMAIL_EXISTS) {
          return null;
        }
        throw error;
      }
    },

    createAdminRecords: (uid, input) =>
      database.runTransaction(async (transaction) => {
        const user = database.doc(`users/${uid}`);
        const reservation = database.doc(`usernames/${input.username}`);
        const stored = await transaction.getAll(
          user,
          reservation,
          database.doc(`account_deletions/${uid}`),
          database.doc(`public_profiles/${uid}`),
          database.doc(`user_statistics/${uid}`),
        );
        if (stored.some(({ exists }) => exists)) {
          throw new Error('a related document already exists');
        }
        const documents = initialAdminDocuments(uid, input, Timestamp.now());
        transaction.create(user, documents.user);
        transaction.create(reservation, documents.reservation);
      }),

    enableAccount: async (uid) => {
      await auth.updateUser(uid, { disabled: false });
    },
  };
}
