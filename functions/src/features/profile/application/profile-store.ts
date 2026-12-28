import type { ReadyAccount } from '../../../core/auth/ready-account.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type {
  RecordsById,
  StoredFields,
  StoredRecord,
} from '../../../core/contract/stored-record.js';

/** Reads of one transaction. Queries may return a superset; the domain decides. */
export interface ProfileReader {
  /** Refuses every account that is not READY. */
  readyAccount(identity: VerifiedIdentity): Promise<ReadyAccount>;
  /** One document by its full path. */
  document(path: string): Promise<StoredFields | null>;
  byIds(collection: string, ids: readonly string[]): Promise<RecordsById>;
  activeCourses(): Promise<readonly StoredRecord[]>;
  /** The user's counters of every course ever practised. */
  courseStatistics(uid: string): Promise<readonly StoredRecord[]>;
}

export interface ProfileCommit<TResult> {
  readonly writes: readonly DocumentWrite[];
  readonly result: TResult;
}

export interface ProfileStore {
  /** Runs `work` against one consistent snapshot; it cannot write. */
  read<TResult>(work: (reader: ProfileReader) => Promise<TResult>): Promise<TResult>;
  /** Applies every write or none; `work` may run again after a conflict. */
  write<TResult>(
    work: (reader: ProfileReader) => Promise<ProfileCommit<TResult>>,
  ): Promise<TResult>;
}
