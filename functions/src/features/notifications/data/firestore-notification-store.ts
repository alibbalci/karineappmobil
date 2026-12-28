import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { Timestamp } from 'firebase-admin/firestore';

import type { ReadReadyAccount } from '../../../core/auth/ready-account.js';
import { createDocumentReader, toRecord } from '../../../core/contract/document-reader.js';
import { applyWrites } from '../../../core/contract/document-writer.js';
import {
  unreadNotificationsOf,
  visibleNotificationsOf,
} from '../../../core/contract/notification-queries.js';
import type { NotificationReader, NotificationStore } from '../application/notification-store.js';

export function createFirestoreNotificationStore(
  database: Firestore,
  readReadyAccount: ReadReadyAccount,
): NotificationStore {
  const readerOf = (transaction: Transaction) =>
    createReader(database, transaction, readReadyAccount);
  return {
    read: (work) =>
      database.runTransaction((transaction) => work(readerOf(transaction)), { readOnly: true }),

    write: (work) =>
      database.runTransaction(async (transaction) => {
        const { writes, result } = await work(readerOf(transaction));
        applyWrites(database, transaction, writes);
        return result;
      }),
  };
}

function createReader(
  database: Firestore,
  transaction: Transaction,
  readReadyAccount: ReadReadyAccount,
): NotificationReader {
  const read = createDocumentReader(database, transaction);
  return {
    readyAccount: (identity) => readReadyAccount(database, transaction, identity),
    document: read.document,
    notificationsAfter: async (uid, now, previous, limit) => {
      const visible = visibleNotificationsOf(database, uid, now).limit(limit);
      const page =
        previous === null
          ? visible
          : visible.startAfter(previous.expiresAt, previous.notificationId);
      return (await transaction.get(page)).docs.map(toRecord);
    },
    unreadNotifications: (uid, now) =>
      read.all(unreadNotificationsOf(database, uid, now).select('userId', 'readAt', 'expiresAt')),
    unreadUpTo: async (uid, now, latestExpiry, limit) => {
      const unread = unreadNotificationsOf(database, uid, now)
        .where('expiresAt', '<=', Timestamp.fromDate(latestExpiry))
        .limit(limit);
      return (await transaction.get(unread)).docs.map(toRecord);
    },
  };
}
