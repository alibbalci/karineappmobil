import type { ReadyAccount } from '../../../core/auth/ready-account.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type {
  NotificationRecord,
  TargetReader,
} from '../../../core/contract/notification-record.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type { StoredRecord } from '../../../core/contract/stored-record.js';

/** Reads of one transaction. Queries may return a superset; the domain decides. */
export interface NotificationReader extends TargetReader {
  /** Refuses every account that is not READY. */
  readyAccount(identity: VerifiedIdentity): Promise<ReadyAccount>;
  /** Visible notifications of the user, newest first, after `previous`. */
  notificationsAfter(
    uid: string,
    now: Date,
    previous: NotificationRecord | null,
    limit: number,
  ): Promise<readonly StoredRecord[]>;
  /** The unread ones, reduced to what counting needs. */
  unreadNotifications(uid: string, now: Date): Promise<readonly StoredRecord[]>;
  /** Unread ones that expire after `now` and up to `latestExpiry`. */
  unreadUpTo(
    uid: string,
    now: Date,
    latestExpiry: Date,
    limit: number,
  ): Promise<readonly StoredRecord[]>;
}

export interface NotificationCommit<TResult> {
  readonly writes: readonly DocumentWrite[];
  readonly result: TResult;
}

export interface NotificationStore {
  /** Runs `work` against one consistent snapshot; it cannot write. */
  read<TResult>(work: (reader: NotificationReader) => Promise<TResult>): Promise<TResult>;
  /** Applies every write or none; `work` may run again after a conflict. */
  write<TResult>(
    work: (reader: NotificationReader) => Promise<NotificationCommit<TResult>>,
  ): Promise<TResult>;
}
