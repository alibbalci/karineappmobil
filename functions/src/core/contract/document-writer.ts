import type { Firestore, Transaction } from 'firebase-admin/firestore';

import type { DocumentWrite } from './operation-record.js';

/** Queues every write; a wrong create or update fails the whole transaction. */
export function applyWrites(
  database: Firestore,
  transaction: Transaction,
  writes: readonly DocumentWrite[],
): void {
  for (const { kind, path, fields } of writes) {
    if (kind === 'create') {
      transaction.create(database.doc(path), fields);
    } else {
      transaction.update(database.doc(path), fields);
    }
  }
}
