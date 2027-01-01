import { Timestamp } from 'firebase-admin/firestore';

import { isUuidV4 } from './callable-contract.js';
import type { Instant, StoredFields, StoredRecord } from './stored-record.js';
import { isCount, isFields, isInstant, isList, isText } from './stored-record.js';

/** The cursors of each worker, with the time field that its query sorts by. */
export const CURSOR_FIELDS = {
  league: {
    verdict: 'createdAt',
    reminder: 'completionDeadlineAt',
    queue: 'requestedAt',
  },
  admin: { suspension: 'createdAt', announcement: 'createdAt' },
} as const;

export type WorkerName = keyof typeof CURSOR_FIELDS;

/** Most unfinished queue searches that are kept, one page of a round. */
export const SEARCH_LIMIT = 100;

const SCHEMA_VERSION = 1;

/** One unfinished search of the ranked queue. */
export interface StoredSearch {
  readonly uid: string;
  readonly previous: StoredRecord;
  readonly recentUid: string | null;
}

/** Where the next round goes on; a record holds its ID and its sort field only. */
export interface MaintenanceCursors {
  readonly positions: Readonly<Record<string, StoredRecord | null>>;
  /** Only the league worker has any. */
  readonly searches: readonly StoredSearch[];
}

export const ERROR_CODES = ['ITEM_FAILED', 'PHASE_FAILED', 'LEASE_EXPIRED'] as const;
export type MaintenanceErrorCode = (typeof ERROR_CODES)[number];

/** One `maintenance_workers` document (PDD-04 10.11). */
export interface MaintenanceState {
  readonly lease: { readonly id: string; readonly until: Date } | null;
  readonly cursors: MaintenanceCursors;
  /** Failed rounds in a row. */
  readonly attemptCount: number;
  readonly lastErrorCode: MaintenanceErrorCode | null;
}

/** The stored state breaks its contract; nothing is reset or guessed. */
export class MaintenanceStateError extends Error {
  constructor() {
    super('MAINTENANCE_STATE_INVALID');
    this.name = 'MaintenanceStateError';
  }
}

export function emptyState(worker: WorkerName): MaintenanceState {
  const positions = Object.keys(CURSOR_FIELDS[worker]).map((name) => [name, null] as const);
  return {
    lease: null,
    cursors: { positions: Object.fromEntries(positions), searches: [] },
    attemptCount: 0,
    lastErrorCode: null,
  };
}

/** Reads a stored document; a missing one is a worker that never ran. */
export function toMaintenanceState(
  worker: WorkerName,
  fields: StoredFields | null,
): MaintenanceState {
  if (fields === null) {
    return emptyState(worker);
  }
  const { schemaVersion, leaseId, leaseUntil, updatedAt, attemptCount, lastErrorCode } = fields;
  requireState(schemaVersion === SCHEMA_VERSION && updatedAt instanceof Timestamp);
  requireState(isCount(attemptCount));
  const errorCode = ERROR_CODES.find((code) => code === lastErrorCode) ?? null;
  requireState(errorCode === lastErrorCode && (errorCode === null) === (attemptCount === 0));
  let lease: MaintenanceState['lease'] = null;
  if (leaseId !== null || leaseUntil !== null) {
    requireState(isUuidV4(leaseId) && leaseUntil instanceof Timestamp);
    lease = { id: leaseId, until: leaseUntil.toDate() };
  }
  return {
    lease,
    cursors: toCursors(worker, fields['cursors']),
    attemptCount,
    lastErrorCode: errorCode,
  };
}

export function stateFields(worker: WorkerName, state: MaintenanceState, now: Date): StoredFields {
  return {
    schemaVersion: SCHEMA_VERSION,
    leaseId: state.lease?.id ?? null,
    leaseUntil: state.lease === null ? null : Timestamp.fromDate(state.lease.until),
    updatedAt: Timestamp.fromDate(now),
    cursors: cursorFields(worker, state.cursors),
    attemptCount: state.attemptCount,
    lastErrorCode: state.lastErrorCode,
  };
}

/** The stored form; it copies no other field of the visited documents. */
export function cursorFields(
  worker: WorkerName,
  { positions, searches }: MaintenanceCursors,
): StoredFields {
  const stored = Object.entries(CURSOR_FIELDS[worker]).map(([name, field]) => {
    const record = positions[name] ?? null;
    return [name, record === null ? null : toCursor(record, field)] as const;
  });
  requireState(searches.length <= SEARCH_LIMIT);
  return {
    ...Object.fromEntries(stored),
    ...(worker === 'league'
      ? {
          searches: searches.map(({ uid, previous, recentUid }) => ({
            uid,
            ...toCursor(previous, CURSOR_FIELDS.league.queue),
            recentUid,
          })),
        }
      : {}),
  };
}

const toCursor = ({ id, fields }: StoredRecord, field: string) => {
  const at = fields[field];
  requireState(isInstant(at));
  // Keeps the full precision; a Date would cut the microseconds off.
  return { id, at: timestampOf(at) };
};

const timestampOf = ({ seconds, nanoseconds }: Instant) => new Timestamp(seconds, nanoseconds);

function toCursors(worker: WorkerName, value: unknown): MaintenanceCursors {
  requireState(isFields(value));
  const orderFields = Object.entries(CURSOR_FIELDS[worker]);
  const expected = [
    ...orderFields.map(([name]) => name),
    ...(worker === 'league' ? ['searches'] : []),
  ];
  requireState(Object.keys(value).sort().join() === expected.sort().join());
  const positions = orderFields.map(([name, field]) => {
    const cursor = value[name];
    return [name, cursor === null ? null : toPosition(cursor, field)] as const;
  });
  const searches = worker === 'league' ? value['searches'] : [];
  requireState(isList(searches) && searches.length <= SEARCH_LIMIT);
  const read = searches.map(toSearch);
  requireState(new Set(read.map(({ uid }) => uid)).size === read.length);
  return { positions: Object.fromEntries(positions), searches: read };
}

/** The record as the query would have given it, with the real timestamp type. */
function toPosition(value: unknown, field: string): StoredRecord {
  requireState(isFields(value) && isDocumentId(value['id']) && value['at'] instanceof Timestamp);
  return { id: value['id'], fields: { [field]: value['at'] } };
}

function toSearch(value: unknown): StoredSearch {
  requireState(isFields(value));
  const { uid, recentUid } = value;
  requireState(isDocumentId(uid) && (recentUid === null || isDocumentId(recentUid)));
  return { uid, previous: toPosition(value, CURSOR_FIELDS.league.queue), recentUid };
}

const isDocumentId = (value: unknown): value is string => isText(value) && !value.includes('/');

function requireState(condition: boolean): asserts condition {
  if (!condition) {
    throw new MaintenanceStateError();
  }
}
