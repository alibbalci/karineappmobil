import { key } from '../keys/key.js';
import type { Instant, StoredFields, StoredRecord } from './stored-record.js';
import {
  compareInstants,
  instantOf,
  isInstant,
  isText,
  requireThat,
  requireValue,
} from './stored-record.js';

/** Every notification is visible for 90 days of 24 hours (PDD-11 11.2). */
export const RETENTION_MS = 90 * 24 * 3_600_000;

/** What each type points to; the pair is fixed (PDD-11 11.2). */
export const TARGET_TYPES = {
  DUEL_INVITE: 'DUEL',
  DUEL_INVITE_ACCEPTED: 'DUEL',
  DUEL_INVITE_REJECTED: 'DUEL',
  RANKED_MATCH_FOUND: 'DUEL',
  DUEL_RESULT: 'DUEL',
  DUEL_DEADLINE_REMINDER: 'DUEL',
  LEAGUE_PROMOTED: 'LEAGUE',
  LEAGUE_DEMOTED: 'LEAGUE',
  TITLE_EARNED: 'PROFILE',
  BADGE_EARNED: 'BADGES',
  APP_ANNOUNCEMENT: 'ANNOUNCEMENT',
} as const;

export type NotificationType = keyof typeof TARGET_TYPES;

export const isNotificationType = (value: string): value is NotificationType =>
  Object.hasOwn(TARGET_TYPES, value);

/** `notifications/{notificationId}` of PDD-04 10.1. */
export interface NotificationRecord {
  readonly notificationId: string;
  readonly userId: string;
  readonly eventId: string;
  /** A later type may be unknown here; it is shown but leads nowhere. */
  readonly type: string;
  readonly title: string;
  readonly body: string;
  readonly targetType: string;
  readonly targetId: string | null;
  readonly readAt: Instant | null;
  readonly createdAt: Instant;
  readonly expiresAt: Instant;
}

export const notificationPath = (notificationId: string): string =>
  `notifications/${notificationId}`;

/** The same event gives the same user the same document. */
export const notificationIdOf = (uid: string, eventId: string): string =>
  key('notification', uid, eventId);

export function toNotification(notificationId: string, fields: StoredFields): NotificationRecord {
  const { targetId, readAt } = fields;
  const notification: NotificationRecord = {
    notificationId,
    userId: requireValue(fields['userId'], isText),
    eventId: requireValue(fields['eventId'], isText),
    type: requireValue(fields['type'], isText),
    title: requireValue(fields['title'], isText),
    body: requireValue(fields['body'], isText),
    targetType: requireValue(fields['targetType'], isText),
    targetId: targetId === null ? null : requireValue(targetId, isText),
    readAt: readAt === null ? null : requireValue(readAt, isInstant),
    createdAt: requireValue(fields['createdAt'], isInstant),
    expiresAt: requireValue(fields['expiresAt'], isInstant),
  };
  const { createdAt, expiresAt, userId, eventId } = notification;
  requireThat(
    expiresAt.seconds - createdAt.seconds === RETENTION_MS / 1000 &&
      expiresAt.nanoseconds === createdAt.nanoseconds,
  );
  requireThat(notificationId === notificationIdOf(userId, eventId));
  return notification;
}

/** The exact moment itself is no longer after `now`. */
export const isAfter = (value: unknown, now: Date): boolean =>
  compareInstants(requireValue(value, isInstant), instantOf(now)) > 0;

/** Unread notifications of the owner; the exact expiry moment is expired. */
export function countUnread(
  uid: string,
  notifications: readonly StoredRecord[],
  now: Date,
): number {
  return notifications.filter(
    ({ fields }) =>
      fields['userId'] === uid && fields['readAt'] === null && isAfter(fields['expiresAt'], now),
  ).length;
}

/** One document of the resolver's transaction by its full path. */
export interface TargetReader {
  document(path: string): Promise<StoredFields | null>;
}

export type TargetState = 'OPEN' | 'INVITE_EXPIRED' | 'UNAVAILABLE';

/**
 * Says whether the user may open the target right now. The feature that owns
 * the target implements it; the composition root injects it.
 */
export type ResolveTarget = (
  reader: TargetReader,
  request: {
    readonly uid: string;
    readonly type: NotificationType;
    readonly targetId: string;
    readonly now: Date;
  },
) => Promise<TargetState>;
