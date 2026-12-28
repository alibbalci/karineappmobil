import type { Firestore, Transaction } from 'firebase-admin/firestore';

/**
 * How another account may take part in a duel. INELIGIBLE accounts cannot be
 * invited; SUSPENDED and DELETED ones also end their running duels. The value
 * stays on the server.
 */
export type AccountHealth = 'ACTIVE' | 'INELIGIBLE' | 'SUSPENDED' | 'DELETED';

/** Reads the health inside the caller's transaction; injected like the guard. */
export type ReadAccountHealth = (
  database: Firestore,
  transaction: Transaction,
  uid: string,
) => Promise<AccountHealth>;
