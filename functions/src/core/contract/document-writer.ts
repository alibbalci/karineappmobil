import type { Firestore, Transaction } from 'firebase-admin/firestore';

import type { DocumentWrite } from './operation-record.js';

/** Queues every write; a wrong create or update fails the whole transaction. */
export function applyWrites(
  database: Firestore,
  transaction: Transaction,
  writes: readonly DocumentWrite[],
): void {
  for (const write of writes) {
    const document = database.doc(write.path);
    switch (write.kind) {
      case 'create':
        transaction.create(document, write.fields);
        break;
      case 'update':
        transaction.update(document, write.fields);
        break;
      case 'delete':
        transaction.delete(document);
    }
  }
}
