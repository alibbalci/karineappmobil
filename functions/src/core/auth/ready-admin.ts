import type { Firestore, Transaction } from 'firebase-admin/firestore';

import type { StoredFields } from '../contract/stored-record.js';
import type { VerifiedIdentity } from './verified-identity.js';

/**
 * The private profile of an administrator that passed every check. It is never
 * a `ReadyAccount`: the two guards do not accept each other's accounts.
 */
export interface ReadyAdmin {
  readonly uid: string;
  readonly user: StoredFields;
}

/** The guard of every admin callable; it reads in the caller's transaction. */
export type ReadReadyAdmin = (
  database: Firestore,
  transaction: Transaction,
  identity: VerifiedIdentity,
) => Promise<ReadyAdmin>;
