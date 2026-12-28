import type { ReadyAdmin } from '../../../core/auth/ready-admin.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { StoredFields } from '../../../core/contract/stored-record.js';

/** Reads of one transaction. */
export interface AdminReader {
  /** Refuses everyone but a ready administrator; must run before other reads. */
  readyAdmin(identity: VerifiedIdentity): Promise<ReadyAdmin>;
  mobileConfig(): Promise<StoredFields | null>;
}

export interface AdminStore {
  /** Runs `work` against one consistent snapshot; it cannot write. */
  read<TResult>(work: (reader: AdminReader) => Promise<TResult>): Promise<TResult>;
}
