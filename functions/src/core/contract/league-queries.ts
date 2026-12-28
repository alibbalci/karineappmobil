import type { Firestore, Query, Transaction } from 'firebase-admin/firestore';
import { FieldPath } from 'firebase-admin/firestore';

import { toRecord } from './document-reader.js';
import { GROUP_CAPACITY } from './league-records.js';
import type { StoredRecord } from './stored-record.js';

/** QRY-15; one more than allowed, so that an oversized group is noticed. */
export async function readGroupMembers(
  database: Firestore,
  transaction: Transaction,
  groupId: string,
): Promise<readonly StoredRecord[]> {
  const members = database
    .collection('league_memberships')
    .where('groupId', '==', groupId)
    .limit(GROUP_CAPACITY + 1);
  return (await transaction.get(members)).docs.map(toRecord);
}

/** Ranked results of one user, the newest first (PDD-11 9.7). */
export const pointEventsOf = (database: Firestore, uid: string): Query =>
  database
    .collection('league_point_events')
    .where('userId', '==', uid)
    .orderBy('appliedAt', 'desc')
    .orderBy(FieldPath.documentId(), 'desc');
