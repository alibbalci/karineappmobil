import {
  notificationIdOf,
  notificationPath,
  RETENTION_MS,
  TARGET_TYPES,
} from '../../../core/contract/notification-record.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type { Instant, RecordsById, StoredFields } from '../../../core/contract/stored-record.js';
import {
  compareInstants,
  dateOf,
  isInstant,
  isText,
} from '../../../core/contract/stored-record.js';
import { key } from '../../../core/keys/key.js';
import type { Announcement } from '../domain/announcement.js';
import { announcementPath, toAnnouncement } from '../domain/announcement.js';
import type { ReadAuthRecords } from './admin-request.js';
import type { AdminReader, AdminWorkStore } from './admin-store.js';

/** Most accounts that one transaction looks at (PDD-11 12.5). */
export const RECIPIENT_LIMIT = 25;

const TYPE = 'APP_ANNOUNCEMENT';

export interface DistributionServices {
  readonly store: AdminWorkStore;
  readonly clock: () => Date;
  readonly readAuthRecords: ReadAuthRecords;
}

type Published = Announcement & { readonly publishedAt: Instant };

interface Step {
  readonly notifiedCount: number;
  /** False once there is nothing left to do, also after a cancellation. */
  readonly isOpen: boolean;
}

export interface DistributionReport {
  readonly notifiedCount: number;
  readonly isOpen: boolean;
}

/** Writes the notifications of one announcement, page by page. */
export async function distributeAnnouncement(
  services: DistributionServices,
  announcementId: string,
  isInTime: () => boolean,
): Promise<DistributionReport> {
  let notifiedCount = 0;
  while (isInTime()) {
    const step = await distributePage(services, announcementId);
    notifiedCount += step.notifiedCount;
    if (!step.isOpen) {
      return { notifiedCount, isOpen: false };
    }
  }
  return { notifiedCount, isOpen: true };
}

/**
 * The next accounts by UID. Auth is a separate system: its answer is fetched
 * right before the transaction, which checks everything in Firestore again. A
 * failed answer throws, so nobody is passed over.
 */
async function distributePage(
  { store, clock, readAuthRecords }: DistributionServices,
  announcementId: string,
): Promise<Step> {
  const before = await store.read((reader) => readOpen(reader, announcementId));
  if (before === null) {
    return { notifiedCount: 0, isOpen: false };
  }
  const isVisible = (now: Date) =>
    dateOf(before.publishedAt).getTime() + RETENTION_MS > now.getTime();
  const page = isVisible(clock())
    ? await store.usersAfter(before.distributionCursor, RECIPIENT_LIMIT)
    : [];
  const candidates = page.filter(({ fields }) => isRecipient(fields, before)).map(({ id }) => id);
  const accounts = await readAuthRecords(candidates);
  const reachable = candidates.filter((uid) => {
    const account = accounts.get(uid);
    return account?.emailVerified === true && !account.disabled;
  });
  return store.write<Step>(async (reader) => {
    const current = await readOpen(reader, announcementId);
    if (current === null) {
      return { writes: [], result: { notifiedCount: 0, isOpen: false } };
    }
    if (current.distributionCursor !== before.distributionCursor) {
      // Another worker was faster; the next step starts from its position.
      return { writes: [], result: { notifiedCount: 0, isOpen: true } };
    }
    const notices = isVisible(clock()) ? await noticesFor(reader, current, reachable) : [];
    const isOpen = page.length === RECIPIENT_LIMIT;
    const progress = {
      distributionCursor: page.at(-1)?.id ?? current.distributionCursor,
      distributionStatus: isOpen ? 'PENDING' : 'COMPLETED',
    };
    return {
      writes: [
        ...notices,
        { kind: 'update', path: announcementPath(announcementId), fields: progress },
      ],
      result: { notifiedCount: notices.length, isOpen },
    };
  });
}

/** Null for one that is cancelled, distributed or gone. */
async function readOpen(reader: AdminReader, announcementId: string): Promise<Published | null> {
  const fields = await reader.document(announcementPath(announcementId));
  const announcement = fields === null ? null : toAnnouncement(announcementId, fields);
  return announcement?.status === 'PUBLISHED' &&
    announcement.distributionStatus === 'PENDING' &&
    announcement.publishedAt !== null
    ? { ...announcement, publishedAt: announcement.publishedAt }
    : null;
}

/** Active mobile users that were there when it was published. */
function isRecipient(user: StoredFields, { publishedAt }: Published): boolean {
  const { role, status, createdAt, deletionRequestedAt, username } = user;
  return (
    role === 'USER' &&
    status === 'ACTIVE' &&
    isText(username) &&
    deletionRequestedAt === null &&
    isInstant(createdAt) &&
    compareInstants(createdAt, publishedAt) <= 0
  );
}

/** One notification for each account that has none yet; a known one stays. */
async function noticesFor(
  reader: AdminReader,
  announcement: Published,
  uids: readonly string[],
): Promise<readonly DocumentWrite[]> {
  const { announcementId, title, body } = announcement;
  const eventId = key('notification-event', TYPE, announcementId);
  const [users, deletions, known]: readonly RecordsById[] = await Promise.all([
    reader.byIds('users', uids),
    reader.byIds('account_deletions', uids),
    reader.byIds(
      'notifications',
      uids.map((uid) => notificationIdOf(uid, eventId)),
    ),
  ]);
  const createdAt = dateOf(announcement.publishedAt);
  return uids
    .filter((uid) => {
      const user = users?.get(uid);
      return (
        user !== undefined &&
        isRecipient(user, announcement) &&
        deletions?.has(uid) === false &&
        known?.has(notificationIdOf(uid, eventId)) === false
      );
    })
    .map((uid) => ({
      kind: 'create',
      path: notificationPath(notificationIdOf(uid, eventId)),
      fields: {
        userId: uid,
        eventId,
        type: TYPE,
        title,
        body,
        targetType: TARGET_TYPES[TYPE],
        targetId: announcementId,
        readAt: null,
        createdAt,
        expiresAt: new Date(createdAt.getTime() + RETENTION_MS),
      },
    }));
}
