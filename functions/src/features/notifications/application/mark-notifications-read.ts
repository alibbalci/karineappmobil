import { notificationPath, toNotification } from '../../../core/contract/notification-record.js';
import {
  progressedOperation,
  replayedResource,
  requestedOperation,
  storedProgress,
  succeededOperation,
} from '../../../core/contract/operation-record.js';
import type { ParsedRequest } from '../../../core/contract/payload-parser.js';
import { requireThat, toIsoTime } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { BulkRead } from '../domain/bulk-read.js';
import {
  BATCH_LIMIT,
  latestExpiryOf,
  nextBatch,
  startBulkRead,
  toBulkRead,
} from '../domain/bulk-read.js';
import type { ReadAllData, ReadNotificationData } from '../domain/notification-data.js';
import type { NotificationContext } from './notification-request.js';
import { findOwn, openRequest, unreadCountOf } from './notification-request.js';

export type NotificationInput = { readonly notificationId: string };

/** The first reading time stays; repeating the request changes nothing. */
export async function markNotificationRead(
  context: NotificationContext,
  parse: () => ParsedRequest<NotificationInput>,
): Promise<ReadNotificationData> {
  const { store, identity, now } = context;
  const read = await store.write(async (reader) => {
    const { operationId, input } = await openRequest(reader, context, parse);
    const { notificationId } = input;
    const operation = requestedOperation(identity.uid, operationId, 'markNotificationRead', input);
    const replayedId = replayedResource(operation, await reader.document(operation.path));
    const notification = await findOwn(reader, context, notificationId);
    if (notification === null) {
      throw new AppError('RESOURCE_NOT_FOUND');
    }
    const { readAt } = notification;
    const result = {
      notificationId,
      readAt: readAt === null ? now.toISOString() : toIsoTime(readAt),
    };
    if (replayedId !== null) {
      requireThat(replayedId === notificationId && readAt !== null);
      return { writes: [], result };
    }
    const resource = { type: 'NOTIFICATION', id: notificationId, meta: {} } as const;
    return {
      writes: [
        ...(readAt === null ? [markedRead(notificationId, now)] : []),
        succeededOperation(operation, resource, now),
      ],
      result,
    };
  });
  return { ...read, unreadCount: await freshUnreadCount(context) };
}

/**
 * One batch of "mark all". The same operation goes on where it stopped and
 * only covers what existed when it was first accepted.
 */
export async function markAllNotificationsRead(
  context: NotificationContext,
  parse: () => ParsedRequest<object>,
): Promise<ReadAllData> {
  const { store, identity, now } = context;
  const bulk = await store.write<BulkRead>(async (reader) => {
    const { operationId } = await openRequest(reader, context, parse);
    const operation = requestedOperation(identity.uid, operationId, 'markAllNotificationsRead', {});
    const progress = storedProgress(operation, await reader.document(operation.path));
    const before = progress === null ? startBulkRead(now) : toBulkRead(progress);
    if (before.isDone) {
      return { writes: [], result: before };
    }
    const candidates = await reader.unreadUpTo(
      identity.uid,
      now,
      latestExpiryOf(before),
      BATCH_LIMIT + 1,
    );
    const { marked, after } = nextBatch(
      before,
      candidates.map(({ id, fields }) => toNotification(id, fields)),
    );
    const { isDone, markedCount, cutoffAt } = after;
    const meta = { cutoffAt: cutoffAt.toISOString(), markedCount };
    return {
      writes: [
        ...marked.map(({ notificationId }) => markedRead(notificationId, now)),
        progressedOperation(operation, progress === null, { isDone, meta }, now),
      ],
      result: after,
    };
  });
  return {
    status: bulk.isDone ? 'COMPLETED' : 'PENDING',
    markedCount: bulk.markedCount,
    unreadCount: await freshUnreadCount(context),
  };
}

const markedRead = (notificationId: string, now: Date) =>
  ({ kind: 'update', path: notificationPath(notificationId), fields: { readAt: now } }) as const;

/** Counted after the commit, so notices that came meanwhile are in it. */
const freshUnreadCount = (context: NotificationContext): Promise<number> =>
  context.store.read((reader) => unreadCountOf(reader, context));
