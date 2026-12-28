import type { Firestore, Transaction } from 'firebase-admin/firestore';

import type { VerifiedIdentity } from './verified-identity.js';

type StoredFields = Readonly<Record<string, unknown>>;

/**
 * The stored profile of an account that passed every READY check of
 * PDD-06 3.4. The auth feature has already validated both documents.
 */
export interface ReadyAccount {
  readonly user: StoredFields;
  readonly publicProfile: StoredFields;
}

/** The account guard, injected into every feature by the composition root. */
export type ReadReadyAccount = (
  database: Firestore,
  transaction: Transaction,
  identity: VerifiedIdentity,
) => Promise<ReadyAccount>;
