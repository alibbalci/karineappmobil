import type { Firestore, Query, Transaction } from 'firebase-admin/firestore';
import { FieldPath, Timestamp } from 'firebase-admin/firestore';

import type { ReadAccountHealth } from '../../../core/auth/account-health.js';
import type { ReadReadyAccount } from '../../../core/auth/ready-account.js';
import { createDocumentReader, toRecord } from '../../../core/contract/document-reader.js';
import { applyWrites } from '../../../core/contract/document-writer.js';
import { readGroupMembers } from '../../../core/contract/league-queries.js';
import type { LeagueTier } from '../../../core/contract/league-records.js';
import { GROUP_CAPACITY } from '../../../core/contract/league-records.js';
import type { LeagueReader, LeagueStore } from '../application/league-store.js';

/** The account checks that the auth feature provides. */
export interface LeagueAccounts {
  readonly readReadyAccount: ReadReadyAccount;
  readonly readAccountHealth: ReadAccountHealth;
}

const SIZES_WITH_ROOM = Array.from({ length: GROUP_CAPACITY }, (_, size) => size);

export function createFirestoreLeagueStore(
  database: Firestore,
  accounts: LeagueAccounts,
): LeagueStore {
  const readerOf = (transaction: Transaction) => createReader(database, transaction, accounts);
  return {
    read: (work) =>
      database.runTransaction((transaction) => work(readerOf(transaction)), { readOnly: true }),

    write: (work) =>
      database.runTransaction(async (transaction) => {
        const { writes, result } = await work(readerOf(transaction));
        applyWrites(database, transaction, writes);
        return result;
      }),

    dueSeasonIds: async (now, limit) => idsOf(dueSeasons(database, now).limit(limit)),

    openGroupIds: async (seasonId, limit) => idsOf(openGroups(database, seasonId).limit(limit)),
  };
}

const idsOf = async (query: Query): Promise<readonly string[]> =>
  (await query.get()).docs.map(({ id }) => id);

/** Every week has the same length, so the end order is also the start order. */
const dueSeasons = (database: Firestore, now: Date): Query =>
  database
    .collection('league_seasons')
    .where('status', 'in', ['OPEN', 'CLOSING'])
    .where('endsAt', '<=', Timestamp.fromDate(now))
    .orderBy('endsAt')
    .orderBy(FieldPath.documentId());

const openGroups = (database: Firestore, seasonId: string): Query =>
  database
    .collection('league_groups')
    .where('seasonId', '==', seasonId)
    .where('status', '==', 'OPEN')
    .orderBy(FieldPath.documentId());

function createReader(
  database: Firestore,
  transaction: Transaction,
  { readReadyAccount, readAccountHealth }: LeagueAccounts,
): LeagueReader {
  const read = createDocumentReader(database, transaction);
  const list = async (query: Query) => (await transaction.get(query)).docs.map(toRecord);
  const groupsOf = (seasonId: string, tier: LeagueTier) =>
    database
      .collection('league_groups')
      .where('seasonId', '==', seasonId)
      .where('leagueTier', '==', tier);
  return {
    readyAccount: (identity) => readReadyAccount(database, transaction, identity),
    accountHealth: (uid) => readAccountHealth(database, transaction, uid),
    document: read.document,
    byIds: (collection, ids) => read.byIds(collection, ids),
    groupMembers: (groupId) => readGroupMembers(database, transaction, groupId),
    // QRY-14; the size filter keeps full groups from being read at all.
    groupWithRoom: async (seasonId, tier) => {
      const open = groupsOf(seasonId, tier)
        .where('status', '==', 'OPEN')
        .where('memberCount', 'in', SIZES_WITH_ROOM)
        .orderBy('groupNumber')
        .orderBy(FieldPath.documentId());
      return (await list(open.limit(1)))[0] ?? null;
    },
    lastGroup: async (seasonId, tier) => {
      const newest = groupsOf(seasonId, tier).orderBy('groupNumber', 'desc');
      return (await list(newest.limit(1)))[0] ?? null;
    },
    // QRY-16
    membershipsAfter: (uid, previous, limit) => {
      const own = database
        .collection('league_memberships')
        .where('userId', '==', uid)
        .orderBy('joinedAt', 'desc')
        .orderBy(FieldPath.documentId(), 'desc');
      const page =
        previous === null ? own : own.startAfter(previous.fields['joinedAt'], previous.id);
      return list(page.limit(limit));
    },
    // QRY-36
    pointEvents: (membershipId) =>
      read.all(
        database
          .collection('league_point_events')
          .where('membershipId', '==', membershipId)
          .orderBy(FieldPath.documentId()),
      ),
    hasUnclosedSeason: async (now) => (await list(dueSeasons(database, now).limit(1))).length > 0,
    hasOpenGroup: async (seasonId) =>
      (await list(openGroups(database, seasonId).limit(1))).length > 0,
  };
}
