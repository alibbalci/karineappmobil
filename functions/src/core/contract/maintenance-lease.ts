import type { Firestore } from 'firebase-admin/firestore';

import type {
  MaintenanceCursors,
  MaintenanceErrorCode,
  MaintenanceState,
  WorkerName,
} from './maintenance-state.js';
import { stateFields, toMaintenanceState } from './maintenance-state.js';
import type { StoredFields } from './stored-record.js';

/** Longer than the 90 seconds after which the platform stops a round. */
export const LEASE_MS = 120_000;

/** One transaction over the state document; `fields` null changes nothing. */
export interface MaintenanceStore {
  update<TResult>(
    work: (stored: StoredFields | null) => {
      readonly fields: StoredFields | null;
      readonly result: TResult;
    },
  ): Promise<TResult>;
}

export function createMaintenanceStore(database: Firestore, worker: WorkerName): MaintenanceStore {
  const document = database.doc(`maintenance_workers/${worker}`);
  return {
    update: (work) =>
      database.runTransaction(async (transaction) => {
        const { fields, result } = work((await transaction.get(document)).data() ?? null);
        if (fields !== null) {
          transaction.set(document, fields);
        }
        return result;
      }),
  };
}

export interface MaintenanceLease {
  readonly cursors: MaintenanceCursors;
  /** Stores the progress; false when this round does not own the state any more. */
  checkpoint(cursors: MaintenanceCursors): Promise<boolean>;
  /**
   * Ends the round and gives the failed rounds in a row, or null when the
   * lease was lost. An old round can then change nothing.
   */
  release(
    cursors: MaintenanceCursors,
    errorCode: MaintenanceErrorCode | null,
  ): Promise<number | null>;
}

/**
 * Takes the lease, or gives null while another round holds it. A lease that
 * ran out without a release belongs to a round that died: it counts as failed
 * and its last checkpoint is where this one goes on.
 */
export async function acquireLease(
  worker: WorkerName,
  store: MaintenanceStore,
  clock: () => Date,
  newLeaseId: () => string,
): Promise<MaintenanceLease | null> {
  const leaseId = newLeaseId();
  const acquired = await store.update((stored) => {
    const state = toMaintenanceState(worker, stored);
    const now = clock();
    if (state.lease?.id === leaseId) {
      // The transaction ran again although its first commit had arrived.
      return { fields: null, result: state };
    }
    if (state.lease !== null && now < state.lease.until) {
      return { fields: null, result: null };
    }
    const next: MaintenanceState = {
      ...state,
      ...(state.lease === null
        ? {}
        : { attemptCount: state.attemptCount + 1, lastErrorCode: 'LEASE_EXPIRED' }),
      lease: { id: leaseId, until: new Date(now.getTime() + LEASE_MS) },
    };
    return { fields: stateFields(worker, next, now), result: next };
  });
  if (acquired === null) {
    return null;
  }

  /** Applies `change` only while this round still owns the lease. */
  const change = <TResult>(next: (state: MaintenanceState) => [MaintenanceState, TResult]) =>
    store.update<TResult | null>((stored) => {
      const state = toMaintenanceState(worker, stored);
      const now = clock();
      if (state.lease?.id !== leaseId || now >= state.lease.until) {
        return { fields: null, result: null };
      }
      const [changed, result] = next(state);
      return { fields: stateFields(worker, changed, now), result };
    });

  return {
    cursors: acquired.cursors,
    checkpoint: async (cursors) =>
      (await change((state) => [{ ...state, cursors }, true])) === true,
    release: (cursors, errorCode) =>
      change((state) => {
        const attemptCount = errorCode === null ? 0 : state.attemptCount + 1;
        return [{ lease: null, cursors, attemptCount, lastErrorCode: errorCode }, attemptCount];
      }),
  };
}
