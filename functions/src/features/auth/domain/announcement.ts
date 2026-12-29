import type { Instant, StoredFields } from '../../../core/contract/stored-record.js';
import {
  isInstant,
  isText,
  requireThat,
  requireValue,
  toIsoTime,
} from '../../../core/contract/stored-record.js';

export const ANNOUNCEMENT_STATUSES = ['DRAFT', 'PUBLISHED', 'CANCELLED'] as const;
export type AnnouncementStatus = (typeof ANNOUNCEMENT_STATUSES)[number];
/** CANCELLED means that the distribution was stopped before its end. */
export type DistributionStatus = 'PENDING' | 'COMPLETED' | 'CANCELLED';

const AUDIENCE = 'ALL_ACTIVE_USERS';

/** `announcements/{announcementId}` of PDD-04 10.5. */
export interface Announcement {
  readonly announcementId: string;
  readonly title: string;
  readonly body: string;
  readonly status: AnnouncementStatus;
  readonly createdAt: Instant;
  readonly updatedAt: Instant;
  readonly publishedAt: Instant | null;
  readonly distributionStatus: DistributionStatus | null;
  /** The last UID that the distribution has passed. */
  readonly distributionCursor: string | null;
}

/** One row of the announcement administration (PDD-11 12.5). */
export interface AnnouncementData {
  readonly announcementId: string;
  readonly title: string;
  readonly body: string;
  readonly status: AnnouncementStatus;
  readonly audience: typeof AUDIENCE;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly publishedAt: string | null;
  readonly distributionStatus: DistributionStatus | null;
}

export const announcementPath = (announcementId: string): string =>
  `announcements/${announcementId}`;

const isStatus = (value: unknown): value is AnnouncementStatus =>
  ANNOUNCEMENT_STATUSES.some((status) => status === value);
const isDistribution = (value: unknown): value is DistributionStatus =>
  value === 'PENDING' || value === 'COMPLETED' || value === 'CANCELLED';

export const draftFields = (title: string, body: string, createdBy: string, now: Date) => ({
  title,
  body,
  audience: AUDIENCE,
  status: 'DRAFT',
  createdBy,
  createdAt: now,
  updatedAt: now,
  publishedAt: null,
  distributionStatus: null,
  distributionCursor: null,
  cancelledAt: null,
});

export function toAnnouncement(announcementId: string, fields: StoredFields): Announcement {
  const { publishedAt, distributionStatus, distributionCursor, cancelledAt } = fields;
  const announcement: Announcement = {
    announcementId,
    title: requireValue(fields['title'], isText),
    body: requireValue(fields['body'], isText),
    status: requireValue(fields['status'], isStatus),
    createdAt: requireValue(fields['createdAt'], isInstant),
    updatedAt: requireValue(fields['updatedAt'], isInstant),
    publishedAt: publishedAt === null ? null : requireValue(publishedAt, isInstant),
    distributionStatus:
      distributionStatus === null ? null : requireValue(distributionStatus, isDistribution),
    distributionCursor:
      distributionCursor === null ? null : requireValue(distributionCursor, isText),
  };
  const { status, distributionStatus: distribution } = announcement;
  requireThat(fields['audience'] === AUDIENCE);
  requireThat((status === 'CANCELLED') === isInstant(cancelledAt));
  requireThat((announcement.publishedAt === null) === (distribution === null));
  requireThat(status !== 'DRAFT' || distribution === null);
  requireThat(status !== 'PUBLISHED' || distribution === 'PENDING' || distribution === 'COMPLETED');
  requireThat(status !== 'CANCELLED' || distribution !== 'PENDING');
  return announcement;
}

export function toAnnouncementData(announcement: Announcement): AnnouncementData {
  const { announcementId, title, body, status, publishedAt, distributionStatus } = announcement;
  return {
    announcementId,
    title,
    body,
    status,
    audience: AUDIENCE,
    createdAt: toIsoTime(announcement.createdAt),
    updatedAt: toIsoTime(announcement.updatedAt),
    publishedAt: publishedAt === null ? null : toIsoTime(publishedAt),
    distributionStatus,
  };
}
