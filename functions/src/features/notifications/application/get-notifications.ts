import { toNotification } from '../../../core/contract/notification-record.js';
import type { ParsedRequest } from '../../../core/contract/payload-parser.js';
import { requireThat } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { NotificationsData, UnreadCountData } from '../domain/notification-data.js';
import { toNotificationData } from '../domain/notification-data.js';
import type { NotificationContext } from './notification-request.js';
import { findOwn, openRequest, unreadCountOf } from './notification-request.js';

const PAGE_LIMIT = 20;

export type CursorInput = { readonly cursor: string | null };

/** One page and the count of the same moment; it changes nothing. */
export function getNotifications(
  context: NotificationContext,
  parse: () => ParsedRequest<CursorInput>,
): Promise<NotificationsData> {
  const { store, identity, now } = context;
  return store.read(async (reader) => {
    const { cursor } = (await openRequest(reader, context, parse)).input;
    const previous = cursor === null ? null : await findOwn(reader, context, cursor);
    if (cursor !== null && previous === null) {
      throw new AppError('INVALID_INPUT');
    }
    const [records, unreadCount] = await Promise.all([
      reader.notificationsAfter(identity.uid, now, previous, PAGE_LIMIT + 1),
      unreadCountOf(reader, context),
    ]);
    const items = records.slice(0, PAGE_LIMIT).map(({ id, fields }) => {
      const notification = toNotification(id, fields);
      requireThat(notification.userId === identity.uid);
      return toNotificationData(notification);
    });
    const last = records.length > PAGE_LIMIT ? items.at(-1) : undefined;
    return { items, nextCursor: last?.notificationId ?? null, unreadCount };
  });
}

export function getNotificationUnreadCount(
  context: NotificationContext,
  parse: () => ParsedRequest<object>,
): Promise<UnreadCountData> {
  return context.store.read(async (reader) => {
    await openRequest(reader, context, parse);
    return { unreadCount: await unreadCountOf(reader, context) };
  });
}
