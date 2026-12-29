import type { Firestore, Query, Transaction } from 'firebase-admin/firestore';
import { FieldPath, Timestamp } from 'firebase-admin/firestore';

import type { ReadReadyAdmin } from '../../../core/auth/ready-admin.js';
import { createDocumentReader, toRecord } from '../../../core/contract/document-reader.js';
import { applyWrites } from '../../../core/contract/document-writer.js';
import type { StoredRecord } from '../../../core/contract/stored-record.js';
import type { AdminReader, AdminWorkStore } from '../application/admin-store.js';
import { requireReadyAdmin } from '../domain/admin-state.js';
import { SET_USER_STATUS } from '../domain/managed-user.js';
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

export function createFirestoreAdminStore(database: Firestore): AdminWorkStore {
  return {
    read: (work) =>
      database.runTransaction((transaction) => work(createReader(database, transaction)), {
        readOnly: true,
      }),

    write: (work) =>
      database.runTransaction(async (transaction) => {
        const { writes, result } = await work(createReader(database, transaction));
        applyWrites(database, transaction, writes);
        return result;
      }),

    // QRY-49
    pendingSuspensions: (previous, limit) =>
      oldestFirst(
        database
          .collection('api_operations')
          .where('functionName', '==', SET_USER_STATUS)
          .where('status', '==', 'PENDING'),
        previous,
        limit,
      ),

    // QRY-50
    pendingAnnouncements: (previous, limit) =>
      oldestFirst(
        database
          .collection('announcements')
          .where('status', '==', 'PUBLISHED')
          .where('distributionStatus', '==', 'PENDING'),
        previous,
        limit,
      ),

    // QRY-27
    usersAfter: async (uid, limit) => {
      const users = database.collection('users').orderBy(FieldPath.documentId()).limit(limit);
      return (await (uid === null ? users : users.startAfter(uid)).get()).docs.map(toRecord);
    },
  };
}

async function oldestFirst(
  query: Query,
  previous: StoredRecord | null,
  limit: number,
): Promise<readonly StoredRecord[]> {
  const ordered = query.orderBy('createdAt').orderBy(FieldPath.documentId()).limit(limit);
  const page =
    previous === null ? ordered : ordered.startAfter(previous.fields['createdAt'], previous.id);
  return (await page.get()).docs.map(toRecord);
}

function createReader(database: Firestore, transaction: Transaction): AdminReader {
  const read = createDocumentReader(database, transaction);
  const find = async (query: Query) => (await transaction.get(query)).docs;
  return {
    readyAdmin: (identity) => readReadyAdmin(database, transaction, identity),
    mobileConfig: () => read.document('app_config/mobile'),
    document: read.document,
    byIds: (collection, ids) => read.byIds(collection, ids),

    // QRY-25, QRY-26, QRY-45, QRY-47 and QRY-48
    page: async ({ collection, filters, orderField, after, limit }) => {
      let query: Query = database.collection(collection);
      for (const [name, value] of Object.entries(filters)) {
        query = query.where(name, '==', value);
      }
      const ordered = query
        .orderBy(orderField, 'desc')
        .orderBy(FieldPath.documentId(), 'desc')
        .limit(limit);
      const page =
        after === null
          ? ordered
          : ordered.startAfter(new Timestamp(after.at.seconds, after.at.nanoseconds), after.id);
      return (await find(page)).map(toRecord);
    },

    // QRY-39 and the devices of the same user
    deviceLinks: async (uid, limit) => {
      const [devices, bindings] = await Promise.all([
        find(
          database
            .collection(`users/${uid}/device_tokens`)
            .where('enabled', '==', true)
            .limit(limit),
        ),
        find(database.collection('push_token_bindings').where('userId', '==', uid).limit(limit)),
      ]);
      const pathsOf = (found: typeof devices) => found.map(({ ref }) => ref.path);
      return { devices: pathsOf(devices), bindings: pathsOf(bindings) };
    },

    hasOpenWork: async (uid) => {
      const [sessions, duels, queue] = await Promise.all([
        find(
          database
            .collection('practice_sessions')
            .where('userId', '==', uid)
            .where('status', '==', 'ACTIVE')
            .limit(1),
        ),
        find(
          database
            .collection('duels')
            .where('participantIds', 'array-contains', uid)
            .where('status', 'in', ['PENDING_ACCEPTANCE', 'ACTIVE'])
            .limit(1),
        ),
        read.document(`match_queue/${uid}`),
      ]);
      return sessions.length > 0 || duels.length > 0 || queue?.['status'] === 'WAITING';
    },
  };
}
