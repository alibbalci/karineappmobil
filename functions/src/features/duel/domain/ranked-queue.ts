import type { LeagueTier } from '../../../core/contract/league-records.js';
import { isLeagueTier } from '../../../core/contract/league-records.js';
import type { StoredFields } from '../../../core/contract/stored-record.js';
import {
  dateOf,
  isInstant,
  isText,
  requireThat,
  requireValue,
} from '../../../core/contract/stored-record.js';
import { isPast } from './duel-board.js';

/** How long one request waits for an opponent. */
export const QUEUE_MS = 24 * 3_600_000;

const STATUSES = ['WAITING', 'MATCHED', 'CANCELLED', 'EXPIRED'] as const;
export type QueueStatus = (typeof STATUSES)[number];

/** `match_queue/{uid}` of PDD-04 6.4; one user has at most one. */
export interface QueueEntry {
  readonly requestId: string;
  readonly courseId: string;
  readonly leagueTier: LeagueTier;
  readonly status: QueueStatus;
  readonly requestedAt: Date;
  readonly expiresAt: Date;
  readonly matchedDuelId: string | null;
}

/** The queue DTO of PDD-11 7.5; NONE has no other value. */
export interface RankedQueueData {
  readonly status: QueueStatus | 'NONE';
  readonly requestId: string | null;
  readonly courseId: string | null;
  readonly leagueTier: LeagueTier | null;
  readonly requestedAt: string | null;
  readonly expiresAt: string | null;
  readonly matchedDuelId: string | null;
}

export const queuePath = (uid: string): string => `match_queue/${uid}`;

const isStatus = (value: unknown): value is QueueStatus =>
  STATUSES.some((status) => status === value);

export function toQueueEntry(fields: StoredFields): QueueEntry {
  const { matchedDuelId } = fields;
  const entry: QueueEntry = {
    requestId: requireValue(fields['requestId'], isText),
    courseId: requireValue(fields['courseId'], isText),
    leagueTier: requireValue(fields['leagueTier'], isLeagueTier),
    status: requireValue(fields['status'], isStatus),
    requestedAt: dateOf(requireValue(fields['requestedAt'], isInstant)),
    expiresAt: dateOf(requireValue(fields['expiresAt'], isInstant)),
    matchedDuelId: matchedDuelId === null ? null : requireValue(matchedDuelId, isText),
  };
  requireThat((entry.matchedDuelId !== null) === (entry.status === 'MATCHED'));
  requireThat(entry.expiresAt.getTime() === entry.requestedAt.getTime() + QUEUE_MS);
  return entry;
}

export const newQueueEntry = (
  requestId: string,
  courseId: string,
  leagueTier: LeagueTier,
  now: Date,
): QueueEntry => ({
  requestId,
  courseId,
  leagueTier,
  status: 'WAITING',
  requestedAt: now,
  expiresAt: new Date(now.getTime() + QUEUE_MS),
  matchedDuelId: null,
});

/** The entry as it counts now, even before the worker has stored it. */
export const effective = (entry: QueueEntry, now: Date): QueueEntry =>
  entry.status === 'WAITING' && isPast(entry.expiresAt, now)
    ? { ...entry, status: 'EXPIRED' }
    : entry;

export const isWaiting = (entry: QueueEntry | null, now: Date): entry is QueueEntry =>
  entry !== null && effective(entry, now).status === 'WAITING';

/** Tells the owner about the own request, never about other players. */
export function toQueueData(entry: QueueEntry | null, now: Date): RankedQueueData {
  if (entry === null) {
    return {
      status: 'NONE',
      requestId: null,
      courseId: null,
      leagueTier: null,
      requestedAt: null,
      expiresAt: null,
      matchedDuelId: null,
    };
  }
  const { requestedAt, expiresAt, ...rest } = effective(entry, now);
  return {
    ...rest,
    requestedAt: requestedAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
}
