import type { AccountHealth } from '../../../core/auth/account-health.js';
import type { ReadyAccount } from '../../../core/auth/ready-account.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { CatalogReader } from '../../../core/contract/course-pool.js';
import type { LeagueTier } from '../../../core/contract/league-records.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type { StoredRecord } from '../../../core/contract/stored-record.js';
import type { DuelStatus } from '../domain/duel-record.js';

/** Reads of one transaction. Queries may return a superset; the domain decides. */
export interface DuelReader extends CatalogReader {
  /** Refuses every account that is not READY. */
  readyAccount(identity: VerifiedIdentity): Promise<ReadyAccount>;
  accountHealth(uid: string): Promise<AccountHealth>;
  /** Duels of the user in one of the states, newest first, after `previous`. */
  duelsAfter(
    uid: string,
    statuses: readonly DuelStatus[],
    previous: StoredRecord | null,
    limit: number,
  ): Promise<readonly StoredRecord[]>;
  /** Every ranked duel of the user that was created after `since`. */
  rankedDuelsSince(uid: string, since: Date): Promise<readonly StoredRecord[]>;
  /** The newest ranked results of the user, the last one first. */
  latestPointEvents(uid: string, limit: number): Promise<readonly StoredRecord[]>;
  /** Requests for one tier and course, longest waiting first, after `previous`. */
  waitingAfter(
    courseId: string,
    tier: LeagueTier,
    previous: StoredRecord | null,
    limit: number,
  ): Promise<readonly StoredRecord[]>;
}

export interface Commit<TResult> {
  readonly writes: readonly DocumentWrite[];
  /**
   * Gives the answer once the writes are stored. It may refuse: a time-out or
   * a counted search has then happened although the caller gets an error.
   */
  readonly respond: () => TResult;
}

export interface DuelStore {
  /** Runs `work` against one consistent snapshot; it cannot write. */
  read<TResult>(work: (reader: DuelReader) => Promise<TResult>): Promise<TResult>;
  /** Applies every write or none; `work` may run again after a conflict. */
  write<TResult>(work: (reader: DuelReader) => Promise<Commit<TResult>>): Promise<TResult>;
  /** Duels with a passed deadline, at most `limit` for each kind of deadline. */
  overdueDuelIds(now: Date, limit: number): Promise<readonly string[]>;
  /** Running ranked duels, oldest first, after `previous`. */
  activeRankedAfter(previous: StoredRecord | null, limit: number): Promise<readonly StoredRecord[]>;
  /** Running duels that end after `now` and up to `until`, the first end first. */
  activeEndingAfter(
    now: Date,
    until: Date,
    previous: StoredRecord | null,
    limit: number,
  ): Promise<readonly StoredRecord[]>;
  /** Users whose waiting time is over. */
  expiredQueueUids(now: Date, limit: number): Promise<readonly string[]>;
  /** All waiting requests, longest waiting first, after `previous`. */
  queueAfter(previous: StoredRecord | null, limit: number): Promise<readonly StoredRecord[]>;
}
