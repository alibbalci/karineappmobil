import type { ReadyAccount } from '../../../core/auth/ready-account.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type {
  RecordsById,
  StoredFields,
  StoredRecord,
} from '../../../core/contract/stored-record.js';

/** Reads of one transaction over the trusted records of one user. */
export interface AchievementReader {
  /** Refuses every account that is not READY. */
  readyAccount(identity: VerifiedIdentity): Promise<ReadyAccount>;
  /** One document by its full path. */
  document(path: string): Promise<StoredFields | null>;
  byIds(collection: string, ids: readonly string[]): Promise<RecordsById>;
  /** Finished duel seats of the user with exactly this score, by ID after `previous`. */
  completedSeats(
    uid: string,
    correctCount: number,
    previous: StoredRecord | null,
    limit: number,
  ): Promise<readonly StoredRecord[]>;
  /** The newest ranked results, the last one first. */
  latestPointEvents(uid: string, limit: number): Promise<readonly StoredRecord[]>;
}

/** What only the backfill needs: the whole history of one user. */
export interface HistoryReader extends AchievementReader {
  practiceSessions(uid: string): Promise<readonly StoredRecord[]>;
  /** Every ranked result, the last one first. */
  pointEvents(uid: string): Promise<readonly StoredRecord[]>;
  /** Study days by day key, the first one first. */
  dailyActivity(uid: string): Promise<readonly StoredRecord[]>;
  memberships(uid: string): Promise<readonly StoredRecord[]>;
}

export interface AchievementStore {
  /** Runs `work` against one consistent snapshot; it cannot write. */
  read<TResult>(work: (reader: AchievementReader) => Promise<TResult>): Promise<TResult>;
}

export interface BackfillStore {
  /** User IDs in order, after `previous`. */
  userIdsAfter(previous: string | null, limit: number): Promise<readonly string[]>;
  /** Applies every write of `work` or none, and gives their number. */
  write(work: (reader: HistoryReader) => Promise<readonly DocumentWrite[]>): Promise<number>;
}
