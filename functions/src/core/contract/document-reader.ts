import type {
  DocumentReference,
  DocumentSnapshot,
  Firestore,
  Query,
  QueryDocumentSnapshot,
  Transaction,
} from 'firebase-admin/firestore';

import type { RecordsById, StoredFields, StoredRecord } from './stored-record.js';

const BATCH_SIZE = 300;

/** The reads of one transaction, in bounded batches. */
export interface DocumentReader {
  readonly document: (path: string) => Promise<StoredFields | null>;
  readonly all: (query: Query) => Promise<readonly StoredRecord[]>;
  /** Reads only `fieldMask`, or every field without one. */
  readonly byIds: (
    collection: string,
    ids: readonly string[],
    fieldMask?: string[],
  ) => Promise<RecordsById>;
}

export function createDocumentReader(
  database: Firestore,
  transaction: Transaction,
): DocumentReader {
  return {
    document: async (path) => (await transaction.get(database.doc(path))).data() ?? null,

    all: async (query) => {
      const records: StoredRecord[] = [];
      let last: QueryDocumentSnapshot | undefined;
      do {
        const page = query.limit(BATCH_SIZE);
        const { docs } = await transaction.get(last === undefined ? page : page.startAfter(last));
        records.push(...docs.map(toRecord));
        last = docs.length === BATCH_SIZE ? docs.at(-1) : undefined;
      } while (last !== undefined);
      return records;
    },

    byIds: async (collection, ids, fieldMask) => {
      const references = [...new Set(ids)].map((id) => database.doc(`${collection}/${id}`));
      const batches: DocumentReference[][] = [];
      for (let start = 0; start < references.length; start += BATCH_SIZE) {
        batches.push(references.slice(start, start + BATCH_SIZE));
      }
      const snapshots: DocumentSnapshot[][] = await Promise.all(
        batches.map((batch) =>
          fieldMask === undefined
            ? transaction.getAll(...batch)
            : transaction.getAll(...batch, { fieldMask }),
        ),
      );
      return new Map(
        snapshots.flat().flatMap((snapshot) => {
          const fields = snapshot.data();
          return fields === undefined ? [] : [[snapshot.id, fields] as const];
        }),
      );
    },
  };
}

export function toRecord(snapshot: QueryDocumentSnapshot): StoredRecord {
  return { id: snapshot.id, fields: snapshot.data() };
}
