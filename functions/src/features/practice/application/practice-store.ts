import type { ReadyAccount } from '../../../core/auth/ready-account.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type {
  Instant,
  RecordsById,
  StoredFields,
  StoredRecord,
} from '../../../core/contract/stored-record.js';

/** Reads of one transaction. Queries may return a superset; the domain decides. */
export interface PracticeReader {
  /** Refuses every account that is not READY. */
  readyAccount(identity: VerifiedIdentity): Promise<ReadyAccount>;
  /** One document by its full path. */
  document(path: string): Promise<StoredFields | null>;
  byIds(collection: string, ids: readonly string[]): Promise<RecordsById>;
  activeCourses(): Promise<readonly StoredRecord[]>;
  activeTopics(courseId: string): Promise<readonly StoredRecord[]>;
  publishedQuestions(courseId: string): Promise<readonly StoredRecord[]>;
  /** Own sessions of any status, newest first, after the given one. */
  sessionsAfter(
    uid: string,
    previous: StoredRecord | null,
    limit: number,
  ): Promise<readonly StoredRecord[]>;
}

export interface DocumentWrite {
  readonly kind: 'create' | 'update';
  readonly path: string;
  readonly fields: StoredFields;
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
