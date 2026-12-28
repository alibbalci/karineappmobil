import type { Firestore, Query } from 'firebase-admin/firestore';
import { FieldPath, Timestamp } from 'firebase-admin/firestore';

/** QRY-19: the visible notifications of one user, the newest first. */
export const visibleNotificationsOf = (database: Firestore, uid: string, now: Date): Query =>
  newestFirst(database.collection('notifications').where('userId', '==', uid), now);

/** QRY-20: only the unread ones of the same list. */
export const unreadNotificationsOf = (database: Firestore, uid: string, now: Date): Query =>
  newestFirst(
    database.collection('notifications').where('userId', '==', uid).where('readAt', '==', null),
    now,
  );

/** Every notice lives equally long, so the expiry order is the event order. */
const newestFirst = (query: Query, now: Date): Query =>
  query
    .where('expiresAt', '>', Timestamp.fromDate(now))
    .orderBy('expiresAt', 'desc')
    .orderBy(FieldPath.documentId(), 'desc');
