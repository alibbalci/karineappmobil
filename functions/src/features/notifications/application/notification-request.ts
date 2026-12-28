import { assertClientAccess } from '../../../core/auth/client-access.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type {
  NotificationRecord,
  ResolveTarget,
} from '../../../core/contract/notification-record.js';
import {
  countUnread,
  isAfter,
  notificationPath,
  toNotification,
} from '../../../core/contract/notification-record.js';
import type { ParsedRequest } from '../../../core/contract/payload-parser.js';
import type { NotificationReader, NotificationStore } from './notification-store.js';

export interface NotificationContext {
  readonly store: NotificationStore;
  readonly identity: VerifiedIdentity;
  /** One server time decides visibility and is stored as the reading time. */
  readonly now: Date;
  readonly resolveDuelTarget: ResolveTarget;
  readonly resolveLeagueTarget: ResolveTarget;
}

/** Account first, then the payload, then the client: the shared guard order. */
export async function openRequest<TInput>(
  reader: NotificationReader,
  { identity }: NotificationContext,
  parse: () => ParsedRequest<TInput>,
): Promise<ParsedRequest<TInput>> {
  await reader.readyAccount(identity);
  const request = parse();
  // Reading and marking go on during maintenance; nothing new starts here.
  assertClientAccess(await reader.document('app_config/mobile'), request.client, 'ALLOW_EXISTING');
  return request;
}

/** Null for a missing, foreign or expired one: the caller cannot tell which. */
export async function findOwn(
  reader: NotificationReader,
  { identity, now }: NotificationContext,
  notificationId: string,
): Promise<NotificationRecord | null> {
  const fields = await reader.document(notificationPath(notificationId));
  return fields?.['userId'] === identity.uid && isAfter(fields['expiresAt'], now)
    ? toNotification(notificationId, fields)
    : null;
}

export const unreadCountOf = async (
  reader: NotificationReader,
  { identity: { uid }, now }: NotificationContext,
): Promise<number> => countUnread(uid, await reader.unreadNotifications(uid, now), now);
