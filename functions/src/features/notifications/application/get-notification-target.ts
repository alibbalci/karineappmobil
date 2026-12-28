import { isUuidV4 } from '../../../core/contract/callable-contract.js';
import type {
  NotificationRecord,
  TargetReader,
  TargetState,
} from '../../../core/contract/notification-record.js';
import { isNotificationType, TARGET_TYPES } from '../../../core/contract/notification-record.js';
import type { ParsedRequest } from '../../../core/contract/payload-parser.js';
import { isInstant } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import { key } from '../../../core/keys/key.js';
import type { NotificationTargetData } from '../domain/notification-data.js';
import type { NotificationInput } from './mark-notifications-read.js';
import type { NotificationContext } from './notification-request.js';
import { findOwn, openRequest } from './notification-request.js';

/** Where one own notification leads right now; it grants no access itself. */
export function getNotificationTarget(
  context: NotificationContext,
  parse: () => ParsedRequest<NotificationInput>,
): Promise<NotificationTargetData> {
  return context.store.read(async (reader) => {
    const { notificationId } = (await openRequest(reader, context, parse)).input;
    const notification = await findOwn(reader, context, notificationId);
    if (notification === null) {
      throw new AppError('RESOURCE_NOT_FOUND');
    }
    const { targetType, targetId } = notification;
    switch (await stateOf(reader, context, notification)) {
      case 'OPEN':
        return { targetType, targetId, disposition: 'OPEN', messageCode: null };
      case 'INVITE_EXPIRED':
        return {
          targetType,
          targetId,
          disposition: 'LOBBY_FALLBACK',
          messageCode: 'DUEL_INVITE_EXPIRED',
        };
      case 'UNAVAILABLE':
        return {
          targetType,
          targetId: null,
          disposition: 'UNAVAILABLE',
          messageCode: 'NOTIFICATION_TARGET_UNAVAILABLE',
        };
    }
  });
}

function stateOf(
  reader: TargetReader,
  { identity: { uid }, now, ...resolvers }: NotificationContext,
  { type, targetType, targetId, eventId }: NotificationRecord,
): Promise<TargetState> | TargetState {
  if (!isNotificationType(type) || TARGET_TYPES[type] !== targetType) {
    return 'UNAVAILABLE';
  }
  if (targetType === 'PROFILE' || targetType === 'BADGES') {
    // The own profile; the notice names no title or badge to jump to.
    return targetId === null ? 'OPEN' : 'UNAVAILABLE';
  }
  if (targetId === null || eventId !== key('notification-event', type, targetId)) {
    return 'UNAVAILABLE';
  }
  const request = { uid, type, targetId, now };
  switch (targetType) {
    case 'DUEL':
      return resolvers.resolveDuelTarget(reader, request);
    case 'LEAGUE':
      return resolvers.resolveLeagueTarget(reader, request);
    default:
      return announcementState(reader, targetId);
  }
}

/** Only a published announcement may still be read (PDD-04 10.5). */
async function announcementState(
  reader: TargetReader,
  announcementId: string,
): Promise<TargetState> {
  const announcement = isUuidV4(announcementId)
    ? await reader.document(`announcements/${announcementId}`)
    : null;
  return announcement?.['status'] === 'PUBLISHED' &&
    announcement['audience'] === 'ALL_ACTIVE_USERS' &&
    isInstant(announcement['publishedAt'])
    ? 'OPEN'
    : 'UNAVAILABLE';
}
