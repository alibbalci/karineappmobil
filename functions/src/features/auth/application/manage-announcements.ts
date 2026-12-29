import type { Instant } from '../../../core/contract/stored-record.js';
import { requireThat, toIsoTime } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type {
  Announcement,
  AnnouncementData,
  AnnouncementStatus,
  DistributionStatus,
} from '../domain/announcement.js';
import {
  announcementPath,
  draftFields,
  toAnnouncement,
  toAnnouncementData,
} from '../domain/announcement.js';
import type { AdminContext, ParseAdmin } from './admin-request.js';
import { openAdminRequest, readAdminPage, runAdminMutation } from './admin-request.js';
import type { AdminReader } from './admin-store.js';

export type AnnouncementsInput = {
  readonly status: AnnouncementStatus | null;
  readonly cursor: string | null;
};
export type DraftInput = { readonly title: string; readonly body: string };
export type AnnouncementInput = { readonly announcementId: string };
export type CancelInput = { readonly announcementId: string; readonly reason: string };

export interface AnnouncementsData {
  readonly items: readonly AnnouncementData[];
  readonly nextCursor: string | null;
}

export interface DraftData {
  readonly announcementId: string;
  readonly status: 'DRAFT';
  readonly createdAt: string;
  readonly publishedAt: null;
}

export interface PublishData {
  readonly announcementId: string;
  readonly status: 'PUBLISHED';
  readonly publishedAt: string;
  readonly distributionStatus: DistributionStatus;
}

export interface CancelData {
  readonly announcementId: string;
  readonly status: 'CANCELLED';
  readonly updatedAt: string;
}

export function getAdminAnnouncements(
  context: AdminContext,
  parse: ParseAdmin<AnnouncementsInput>,
): Promise<AnnouncementsData> {
  return context.store.read(async (reader) => {
    const { status, cursor } = (await openAdminRequest(reader, context, parse)).input;
    const scope = {
      actor: context.identity.uid,
      query: 'adminGetAnnouncements',
      filter: { status },
    };
    const list = { collection: 'announcements', orderField: 'createdAt' } as const;
    const { records, nextCursor } = await readAdminPage(reader, scope, list, cursor);
    const items = records.map(({ id, fields }) => toAnnouncementData(toAnnouncement(id, fields)));
    return { items, nextCursor };
  });
}

/** Nobody but administrators can see a draft. */
export function createAdminAnnouncement(
  context: AdminContext,
  parse: ParseAdmin<DraftInput>,
): Promise<DraftData> {
  const draft = (announcementId: string, createdAt: string): DraftData => ({
    announcementId,
    status: 'DRAFT',
    createdAt,
    publishedAt: null,
  });
  return runAdminMutation(
    context,
    'adminCreateAnnouncement',
    parse,
    ({ uid, input: { title, body }, now }) => {
      const announcementId = context.newAnnouncementId();
      return Promise.resolve({
        resource: { type: 'ANNOUNCEMENT', id: announcementId, meta: {} },
        audit: {
          actionCode: 'CREATE_ANNOUNCEMENT',
          targetId: announcementId,
          changes: { nextStatus: 'DRAFT' },
        },
        writes: [
          {
            kind: 'create',
            path: announcementPath(announcementId),
            fields: draftFields(title, body, uid, now),
          },
        ],
        result: draft(announcementId, now.toISOString()),
      });
    },
    (_reader, { resourceId, at }) => draft(resourceId, toIsoTime(at)),
  );
}

/** Only accepts the publication; the worker writes the notifications. */
export function publishAdminAnnouncement(
  context: AdminContext,
  parse: ParseAdmin<AnnouncementInput>,
): Promise<PublishData> {
  return runAdminMutation(
    context,
    'adminPublishAnnouncement',
    parse,
    async ({ reader, input: { announcementId }, now }) => {
      const { status } = await readAnnouncement(reader, announcementId);
      if (status !== 'DRAFT') {
        throw new AppError('INVALID_STATE');
      }
      const changed = {
        status: 'PUBLISHED',
        publishedAt: now,
        updatedAt: now,
        distributionStatus: 'PENDING',
      };
      return {
        resource: { type: 'ANNOUNCEMENT', id: announcementId, meta: {} },
        audit: {
          actionCode: 'PUBLISH_ANNOUNCEMENT',
          targetId: announcementId,
          changes: { previousStatus: status, nextStatus: 'PUBLISHED' },
        },
        writes: [{ kind: 'update', path: announcementPath(announcementId), fields: changed }],
        result: {
          announcementId,
          status: 'PUBLISHED',
          publishedAt: now.toISOString(),
          distributionStatus: 'PENDING',
        },
      };
    },
    async (reader, { resourceId, at }) => {
      const { distributionStatus } = await readAnnouncement(reader, resourceId);
      requireThat(distributionStatus !== null);
      return {
        announcementId: resourceId,
        status: 'PUBLISHED',
        publishedAt: toIsoTime(at),
        distributionStatus,
      };
    },
  );
}

/** Stops what is still to be distributed; written notifications stay. */
export function cancelAdminAnnouncement(
  context: AdminContext,
  parse: ParseAdmin<CancelInput>,
): Promise<CancelData> {
  return runAdminMutation(
    context,
    'adminCancelAnnouncement',
    parse,
    async ({ reader, input: { announcementId, reason }, now }) => {
      const { status, distributionStatus } = await readAnnouncement(reader, announcementId);
      if (status === 'CANCELLED') {
        throw new AppError('INVALID_STATE');
      }
      const changed = {
        status: 'CANCELLED',
        cancelledAt: now,
        updatedAt: now,
        distributionStatus: distributionStatus === 'PENDING' ? 'CANCELLED' : distributionStatus,
      };
      return {
        resource: { type: 'ANNOUNCEMENT', id: announcementId, meta: {} },
        audit: {
          actionCode: 'CANCEL_ANNOUNCEMENT',
          targetId: announcementId,
          changes: { previousStatus: status, nextStatus: 'CANCELLED', reason },
        },
        writes: [{ kind: 'update', path: announcementPath(announcementId), fields: changed }],
        result: cancelled(announcementId, now.toISOString()),
      };
    },
    (_reader, { resourceId, at }: { readonly resourceId: string; readonly at: Instant }) =>
      cancelled(resourceId, toIsoTime(at)),
  );
}

const cancelled = (announcementId: string, updatedAt: string): CancelData => ({
  announcementId,
  status: 'CANCELLED',
  updatedAt,
});

async function readAnnouncement(
  reader: AdminReader,
  announcementId: string,
): Promise<Announcement> {
  const fields = await reader.document(announcementPath(announcementId));
  if (fields === null) {
    throw new AppError('RESOURCE_NOT_FOUND');
  }
  return toAnnouncement(announcementId, fields);
}
