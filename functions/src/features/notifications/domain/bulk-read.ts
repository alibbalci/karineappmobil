import type { NotificationRecord } from '../../../core/contract/notification-record.js';
import { RETENTION_MS } from '../../../core/contract/notification-record.js';
import type { OperationProgress } from '../../../core/contract/operation-record.js';
import {
  compareInstants,
  instantOf,
  isCount,
  isText,
  requireThat,
  requireValue,
} from '../../../core/contract/stored-record.js';

/** Most notifications that one transaction marks (PDD-11 11.3). */
export const BATCH_LIMIT = 200;

/** How far one "mark all" got; it never reaches past its first moment. */
export interface BulkRead {
  readonly cutoffAt: Date;
  readonly markedCount: number;
  readonly isDone: boolean;
}

export const startBulkRead = (now: Date): BulkRead => ({
  cutoffAt: now,
  markedCount: 0,
  isDone: false,
});

export function toBulkRead({ isDone, meta }: OperationProgress): BulkRead {
  const cutoffAt = new Date(requireValue(meta['cutoffAt'], isText));
  requireThat(!Number.isNaN(cutoffAt.getTime()));
  return { cutoffAt, markedCount: requireValue(meta['markedCount'], isCount), isDone };
}

/** Everything made up to the cutoff expires no later than this. */
export const latestExpiryOf = ({ cutoffAt }: BulkRead): Date =>
  new Date(cutoffAt.getTime() + RETENTION_MS);

/**
 * The next notifications to mark and the state after it. `candidates` holds
 * one more than a batch when there is a next one.
 */
export function nextBatch(
  bulk: BulkRead,
  candidates: readonly NotificationRecord[],
): { readonly marked: readonly NotificationRecord[]; readonly after: BulkRead } {
  const cutoff = instantOf(bulk.cutoffAt);
  requireThat(
    candidates.every(
      ({ readAt, createdAt }) => readAt === null && compareInstants(createdAt, cutoff) <= 0,
    ),
  );
  const marked = candidates.slice(0, BATCH_LIMIT);
  return {
    marked,
    after: {
      cutoffAt: bulk.cutoffAt,
      markedCount: bulk.markedCount + marked.length,
      isDone: candidates.length <= BATCH_LIMIT,
    },
  };
}
