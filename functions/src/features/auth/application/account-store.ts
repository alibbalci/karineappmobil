import type { AccountRecords, IsTimestamp } from '../domain/account-records.js';
import type { initialDocuments, succeededOperation } from '../domain/profile-creation.js';

export interface CreationSnapshot {
  readonly records: AccountRecords;
  /** The reservation of the requested name, whoever owns it. */
  readonly requestedReservation: Readonly<Record<string, unknown>> | null;
  readonly operation: Readonly<Record<string, unknown>> | null;
  /** Trusted server time of this transaction attempt. */
  readonly at: unknown;
}

export interface CreationWrites {
  readonly documents: ReturnType<typeof initialDocuments> | null;
  readonly operation: ReturnType<typeof succeededOperation> | null;
}

export interface CreationKeys {
  readonly uid: string;
  readonly username: string;
  readonly operationKey: string;
}

/** Storage port of the auth feature; implemented with Firestore. */
export interface AccountStore {
  readonly isTimestamp: IsTimestamp;
  readRecords(uid: string): Promise<AccountRecords>;
  /**
   * Reads everything first, then applies the writes that `decide` returns,
   * in one transaction. `decide` may run again and must stay pure.
   */
  runCreation<TResult>(
    keys: CreationKeys,
    decide: (snapshot: CreationSnapshot) => {
      readonly writes: CreationWrites;
      readonly result: TResult;
    },
  ): Promise<TResult>;
}
