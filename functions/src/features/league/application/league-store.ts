import type { AccountHealth } from '../../../core/auth/account-health.js';
import type { ReadyAccount } from '../../../core/auth/ready-account.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { LeagueTier } from '../../../core/contract/league-records.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type {
  RecordsById,
  StoredFields,
  StoredRecord,
} from '../../../core/contract/stored-record.js';

/** Reads of one transaction; every list is bounded. */
export interface LeagueReader {
  /** Refuses every account that is not READY. */
  readyAccount(identity: VerifiedIdentity): Promise<ReadyAccount>;
  accountHealth(uid: string): Promise<AccountHealth>;
  /** One document by its full path. */
  document(path: string): Promise<StoredFields | null>;
  byIds(collection: string, ids: readonly string[]): Promise<RecordsById>;
  groupMembers(groupId: string): Promise<readonly StoredRecord[]>;
  /** The first open group of the tier that is not full. */
  groupWithRoom(seasonId: string, tier: LeagueTier): Promise<StoredRecord | null>;
  /** The group with the highest number, whatever its state. */
  lastGroup(seasonId: string, tier: LeagueTier): Promise<StoredRecord | null>;
  /** Own weeks, newest first, after `previous`. */
  membershipsAfter(
    uid: string,
    previous: StoredRecord | null,
    limit: number,
  ): Promise<readonly StoredRecord[]>;
  pointEvents(membershipId: string): Promise<readonly StoredRecord[]>;
  /** Whether a season that has ended still waits for its closing. */
  hasUnclosedSeason(now: Date): Promise<boolean>;
  hasOpenGroup(seasonId: string): Promise<boolean>;
}

export interface LeagueCommit<TResult> {
  readonly writes: readonly DocumentWrite[];
  readonly result: TResult;
}

export interface LeagueStore {
  /** Runs `work` against one consistent snapshot; it cannot write. */
  read<TResult>(work: (reader: LeagueReader) => Promise<TResult>): Promise<TResult>;
  /** Applies every write or none; `work` may run again after a conflict. */
  write<TResult>(work: (reader: LeagueReader) => Promise<LeagueCommit<TResult>>): Promise<TResult>;
  /** Seasons that have ended and are not closed, oldest first. */
  dueSeasonIds(now: Date, limit: number): Promise<readonly string[]>;
  openGroupIds(seasonId: string, limit: number): Promise<readonly string[]>;
}
