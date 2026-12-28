import type { NotificationType } from '../../src/core/contract/notification-record.js';
import {
  notificationIdOf,
  notificationPath,
  RETENTION_MS,
  TARGET_TYPES,
} from '../../src/core/contract/notification-record.js';
import type { Instant, StoredRecord } from '../../src/core/contract/stored-record.js';
import { compareInstants, compareUtf8, instantOf } from '../../src/core/contract/stored-record.js';
import { AppError } from '../../src/core/errors/app-error.js';
import { key } from '../../src/core/keys/key.js';
import type {
  NotificationReader,
  NotificationStore,
} from '../../src/features/notifications/application/notification-store.js';
import type { MemoryDuelStore } from './duel.js';
import type { Documents, Fields } from './home.js';

export const ANNOUNCEMENT = '40000000-0000-4000-8000-000000000001';

/** The ID the backend gives the notice of one event. */
export const noticeIdOf = (uid: string, type: NotificationType, domainId: string): string =>
  notificationIdOf(uid, key('notification-event', type, domainId));

/** A stored notice as its producer writes it; `timeOf` makes the SDK's times. */
export function notice<T>(
  uid: string,
  type: NotificationType,
  domainId: string,
  createdAt: Date,
  timeOf: (date: Date) => T,
  overrides: Fields = {},
): Documents {
  const targetType = TARGET_TYPES[type];
  const isOwnProfile = targetType === 'PROFILE' || targetType === 'BADGES';
  return {
    [notificationPath(noticeIdOf(uid, type, domainId))]: {
      userId: uid,
      eventId: key('notification-event', type, domainId),
      type,
      title: 'Yerel test bildirimi',
      body: `Yerel test metni: ${domainId}`,
      targetType,
      targetId: isOwnProfile ? null : domainId,
      readAt: null,
      createdAt: timeOf(createdAt),
      expiresAt: timeOf(new Date(createdAt.getTime() + RETENTION_MS)),
      ...overrides,
    },
  };
}

export const announcement = <T>(at: T, overrides: Fields = {}): Documents => ({
  [`announcements/${ANNOUNCEMENT}`]: {
    title: 'Yerel test duyurusu',
    body: 'Yerel test duyurusunun metni.',
    audience: 'ALL_ACTIVE_USERS',
    status: 'PUBLISHED',
    createdBy: 'uid-admin',
    createdAt: at,
    updatedAt: at,
    publishedAt: at,
    ...overrides,
  },
});

/** The notification queries over the documents of the duel store. */
export class MemoryNotificationStore implements NotificationStore {
  readonly #data: MemoryDuelStore;

  constructor(data: MemoryDuelStore) {
    this.#data = data;
  }

  read: NotificationStore['read'] = (work) => work(this.#reader());

  write: NotificationStore['write'] = async (work) => {
    const { writes, result } = await work(this.#reader());
    this.#data.apply(writes);
    return result;
  };

  /** Visible notices of the user, the newest first. */
  #visible(uid: string, now: Date): StoredRecord[] {
    const expiry = ({ fields }: StoredRecord) => fields['expiresAt'] as Instant;
    return this.#data
      .list('notifications')
      .filter(
        (record) =>
          record.fields['userId'] === uid && compareInstants(expiry(record), instantOf(now)) > 0,
      )
      .sort(
        (left, right) =>
          compareInstants(expiry(right), expiry(left)) || compareUtf8(right.id, left.id),
      );
  }

  #reader(): NotificationReader {
    const read = (path: string) => this.#data.documents[path] ?? null;
    return {
      readyAccount: ({ uid }) => {
        const [user, publicProfile] = [read(`users/${uid}`), read(`public_profiles/${uid}`)];
        if (user === null || publicProfile === null) {
          throw new AppError('PROFILE_REQUIRED');
        }
        return Promise.resolve({ user, publicProfile });
      },
      document: (path) => Promise.resolve(read(path)),
      notificationsAfter: (uid, now, previous, limit) => {
        const all = this.#visible(uid, now);
        const start =
          previous === null ? 0 : all.findIndex(({ id }) => id === previous.notificationId) + 1;
        return Promise.resolve(all.slice(start, start + limit));
      },
      // A superset, so the domain has to reject what does not count.
      unreadNotifications: () => Promise.resolve(this.#data.list('notifications')),
      unreadUpTo: (uid, now, latestExpiry, limit) =>
        Promise.resolve(
          this.#visible(uid, now)
            .filter(
              ({ fields }) =>
                fields['readAt'] === null &&
                compareInstants(fields['expiresAt'] as Instant, instantOf(latestExpiry)) <= 0,
            )
            .slice(0, limit),
        ),
    };
  }
}
