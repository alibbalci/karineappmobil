import type { ReadyAccount } from '../../../core/auth/ready-account.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { CatalogReader } from '../../../core/contract/course-pool.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type { Instant, StoredRecord } from '../../../core/contract/stored-record.js';

/** Reads of one transaction. Queries may return a superset; the domain decides. */
export interface PracticeReader extends CatalogReader {
  /** Refuses every account that is not READY. */
  readyAccount(identity: VerifiedIdentity): Promise<ReadyAccount>;
  activeCourses(): Promise<readonly StoredRecord[]>;
  /** Own sessions of any status, newest first, after the given one. */
  sessionsAfter(
    uid: string,
    previous: StoredRecord | null,
    limit: number,
  ): Promise<readonly StoredRecord[]>;
  /** Unfinished sessions of the user; there should never be more than one. */
  activeSessions(uid: string, limit: number): Promise<readonly StoredRecord[]>;
}

export interface Mutation<TResult> {
  readonly writes: readonly DocumentWrite[];
  readonly result: TResult;
}

export interface PracticeStore {
  /** Runs `work` against one consistent snapshot; it cannot write. */
  read<TResult>(work: (reader: PracticeReader) => Promise<TResult>): Promise<TResult>;
  /**
   * Applies every write of `work` or none. `work` may run again after a
   * conflict; `at` is the stored form of `now`.
   */
  write<TResult>(
    now: Date,
    work: (reader: PracticeReader, at: Instant) => Promise<Mutation<TResult>>,
  ): Promise<TResult>;
}
