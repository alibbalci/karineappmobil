import type { ReadyAdmin } from '../../../core/auth/ready-admin.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type {
  RecordsById,
  StoredFields,
  StoredRecord,
} from '../../../core/contract/stored-record.js';
import type { ListPosition } from '../domain/admin-cursor.js';

/** One page of an administration list, the newest first, then by ID. */
export interface PageQuery {
  readonly collection: 'users' | 'announcements' | 'admin_audit_logs';
  readonly filters: Readonly<Record<string, string>>;
  readonly orderField: 'createdAt' | 'performedAt';
  readonly after: ListPosition | null;
  readonly limit: number;
}

/** Reads of one transaction. */
export interface AdminReader {
  /** Refuses everyone but a ready administrator; must run before other reads. */
  readyAdmin(identity: VerifiedIdentity): Promise<ReadyAdmin>;
  mobileConfig(): Promise<StoredFields | null>;
  document(path: string): Promise<StoredFields | null>;
  byIds(collection: string, ids: readonly string[]): Promise<RecordsById>;
  page(query: PageQuery): Promise<readonly StoredRecord[]>;
  /** Paths of device tokens that still belong to the user, at most `limit` each. */
  deviceLinks(
    uid: string,
    limit: number,
  ): Promise<{ readonly devices: readonly string[]; readonly bindings: readonly string[] }>;
  /** Whether any practice, duel, invitation or ranked request is still open. */
  hasOpenWork(uid: string): Promise<boolean>;
}

export interface AdminCommit<TResult> {
  readonly writes: readonly DocumentWrite[];
  readonly result: TResult;
}

export interface AdminStore {
  /** Runs `work` against one consistent snapshot; it cannot write. */
  read<TResult>(work: (reader: AdminReader) => Promise<TResult>): Promise<TResult>;
  /** Applies every write or none; `work` may run again after a conflict. */
  write<TResult>(work: (reader: AdminReader) => Promise<AdminCommit<TResult>>): Promise<TResult>;
}

/** The searches of the internal worker; each step checks its record again. */
export interface AdminWorkStore extends AdminStore {
  /** Accepted suspensions with an open clean-up, the oldest first. */
  pendingSuspensions(
    previous: StoredRecord | null,
    limit: number,
  ): Promise<readonly StoredRecord[]>;
  /** Published announcements that are still being distributed, the oldest first. */
  pendingAnnouncements(
    previous: StoredRecord | null,
    limit: number,
  ): Promise<readonly StoredRecord[]>;
  /** Accounts of every kind by UID. */
  usersAfter(uid: string | null, limit: number): Promise<readonly StoredRecord[]>;
}
