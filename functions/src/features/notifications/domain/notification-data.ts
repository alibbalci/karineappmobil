import type { NotificationRecord } from '../../../core/contract/notification-record.js';
import { toIsoTime } from '../../../core/contract/stored-record.js';

/** One row of the list (PDD-11 11.3). */
export interface NotificationData {
  readonly notificationId: string;
  readonly type: string;
  readonly title: string;
  readonly body: string;
  readonly targetType: string;
  readonly targetId: string | null;
  readonly readAt: string | null;
  readonly createdAt: string;
  readonly expiresAt: string;
}

export interface NotificationsData {
  readonly items: readonly NotificationData[];
  readonly nextCursor: string | null;
  readonly unreadCount: number;
}

export interface UnreadCountData {
  readonly unreadCount: number;
}

export interface ReadNotificationData extends UnreadCountData {
  readonly notificationId: string;
  readonly readAt: string;
}

export interface ReadAllData extends UnreadCountData {
  readonly status: 'PENDING' | 'COMPLETED';
  readonly markedCount: number;
}

export interface NotificationTargetData {
  readonly targetType: string;
  readonly targetId: string | null;
  readonly disposition: 'OPEN' | 'LOBBY_FALLBACK' | 'UNAVAILABLE';
  readonly messageCode: 'DUEL_INVITE_EXPIRED' | 'NOTIFICATION_TARGET_UNAVAILABLE' | null;
}

/** The event and the owner stay on the server. */
export const toNotificationData = (notification: NotificationRecord): NotificationData => {
  const { notificationId, type, title, body, targetType, targetId } = notification;
  const { readAt, createdAt, expiresAt } = notification;
  return {
    notificationId,
    type,
    title,
    body,
    targetType,
    targetId,
    readAt: readAt === null ? null : toIsoTime(readAt),
    createdAt: toIsoTime(createdAt),
    expiresAt: toIsoTime(expiresAt),
  };
};
