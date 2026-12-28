import { isHashId, orNull, parserOf } from '../../../core/contract/payload-parser.js';
import type { CursorInput } from '../application/get-notifications.js';
import type { NotificationInput } from '../application/mark-notifications-read.js';

/** The owner comes only from the verified token, never from the payload. */
export const parseGetNotifications = parserOf<CursorInput>('read', { cursor: orNull(isHashId) });
export const parseGetNotificationUnreadCount = parserOf<object>('read', {});
export const parseMarkNotificationRead = parserOf<NotificationInput>('mutation', {
  notificationId: isHashId,
});
export const parseMarkAllNotificationsRead = parserOf<object>('mutation', {});
export const parseGetNotificationTarget = parserOf<NotificationInput>('read', {
  notificationId: isHashId,
});
