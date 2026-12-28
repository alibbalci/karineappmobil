import type { StoredRecord } from '../../../core/contract/stored-record.js';
import { inconsistent } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import { isOverdue } from '../domain/duel-board.js';
import type {
  DuelHistoryData,
  DuelLobbyData,
  DuelLobbyItemData,
  DuelResultData,
  DuelReviewData,
  DuelStateData,
  Viewer,
} from '../domain/duel-data.js';
import {
  FRIENDLY_LIMIT,
  NO_RANKED_QUEUE,
  toHistoryItem,
  toLobbyItem,
  toOpponent,
  toResultData,
  toReviewData,
} from '../domain/duel-data.js';
import type { DuelParticipant, DuelRecord, DuelStatus } from '../domain/duel-record.js';
import {
  duelPath,
  isTerminal,
  participantIdOf,
  toFriendlyDuel,
  toParticipant,
} from '../domain/duel-record.js';
import type { DuelInput } from './duel-invitations.js';
import type { DuelContext, DuelRequest, DuelScope } from './duel-request.js';
import { runRead } from './duel-request.js';
import type { DuelReader } from './duel-store.js';
import { readBoard, readOwnDuel, viewerOf } from './load-duel.js';
import { readState } from './play-duel.js';

const PAGE_SIZE = 20;
/** Stops a page of mostly unsuitable records; the cursor continues there. */
const SCAN_LIMIT = 100;

export function getDuelState(
  context: DuelContext,
  parse: () => DuelRequest<DuelInput>,
): Promise<DuelStateData> {
  return runRead(context, parse, (scope) => readState(context, scope, scope.input.duelId));
}

export function getDuelLobby(
  { clock, ...context }: DuelContext,
  parse: () => DuelRequest<{ readonly incomingCursor: string | null }>,
): Promise<DuelLobbyData> {
  return runRead({ clock, ...context }, parse, async (scope) => {
    const { reader, uid, input } = scope;
    const viewer = await viewerOf(scope, clock());
    const { slotDuels, now } = viewer;
    const isOutgoing = ({ status }: DuelRecord) => status === 'PENDING_ACCEPTANCE';
    // An invitation can lose its pending state between two pages, so any own
    // incoming duel stays a valid position.
    const incoming = await collectPage(scope, input.incomingCursor, ['PENDING_ACCEPTANCE'], {
      isPosition: (duel) => duel.initiatorId !== uid,
      isWanted: (duel) => duel.initiatorId !== uid && isOutgoing(duel) && !isOverdue(duel, now),
    });
    const newestFirst = [...slotDuels].sort(
      (left, right) => right.createdAt.getTime() - left.createdAt.getTime(),
    );
    const outgoing = newestFirst.filter((duel) => isOutgoing(duel) && !isOverdue(duel, now));
    const active = newestFirst.filter((duel) => !isOutgoing(duel));
    const itemOf = await describeAll(reader, [...incoming.duels, ...outgoing, ...active], viewer);
    return {
      incomingInvites: incoming.duels.flatMap(itemOf),
      incomingNextCursor: incoming.nextCursor,
      outgoingInvites: outgoing.flatMap(itemOf),
      activeFriendly: active.flatMap(itemOf),
      activeRanked: null,
      rankedQueue: NO_RANKED_QUEUE,
      friendlyUsedCount: slotDuels.filter((duel) => !isOverdue(duel, now)).length,
      friendlyLimit: FRIENDLY_LIMIT,
    };
  });
}

export function getDuelHistory(
  context: DuelContext,
  parse: () => DuelRequest<{ readonly cursor: string | null }>,
): Promise<DuelHistoryData> {
  return runRead(context, parse, async (scope) => {
    const { reader, uid, input } = scope;
    const { duels, nextCursor } = await collectPage(
      scope,
      input.cursor,
      ['RESOLVED', 'CANCELLED'],
      { isPosition: isTerminal, isWanted: isTerminal },
    );
    const { participantOf, profileOf } = await readPeople(reader, duels);
    return {
      items: duels.map((duel) => {
        const opponentId = opponentIdOf(duel, uid);
        const profile = opponentId === null ? null : profileOf(opponentId);
        return toHistoryItem(duel, requireSeat(participantOf(duel, uid)), opponentId, profile);
      }),
      nextCursor,
    };
  });
}

export function getDuelResult(
  context: DuelContext,
  parse: () => DuelRequest<DuelInput>,
): Promise<DuelResultData> {
  return runRead(context, parse, async (scope) => {
    const { reader, uid, input } = scope;
    const duel = await readOwnDuel(scope, input.duelId);
    const { participantOf } = await readPeople(reader, [duel]);
    const opponentId = opponentIdOf(duel, uid);
    return toResultData(
      duel,
      requireSeat(participantOf(duel, uid)),
      opponentId === null ? null : participantOf(duel, opponentId),
    );
  });
}

export function getDuelReview(
  context: DuelContext,
  parse: () => DuelRequest<DuelInput>,
): Promise<DuelReviewData> {
  return runRead(context, parse, async (scope) => {
    const duel = await readOwnDuel(scope, scope.input.duelId);
    return toReviewData(await readBoard(scope.reader, duel), scope.uid);
  });
}

const opponentIdOf = ({ participantIds }: DuelRecord, uid: string): string | null =>
  participantIds.find((id) => id !== uid) ?? null;

function requireSeat(participant: DuelParticipant | null): DuelParticipant {
  if (participant === null) {
    throw inconsistent();
  }
  return participant;
}

/** The players and public profiles of several duels in two reads. */
async function readPeople(reader: DuelReader, duels: readonly DuelRecord[]) {
  const [participants, profiles] = await Promise.all([
    reader.byIds(
      'duel_participants',
      duels.flatMap(({ duelId, participantIds }) =>
        participantIds.map((uid) => participantIdOf(duelId, uid)),
      ),
    ),
    reader.byIds(
      'public_profiles',
      duels.flatMap(({ participantIds }) => participantIds),
    ),
  ]);
  return {
    participantOf: (duel: DuelRecord, uid: string): DuelParticipant | null => {
      const fields = participants.get(participantIdOf(duel.duelId, uid));
      return fields === undefined ? null : toParticipant(duel, uid, fields);
    },
    profileOf: (uid: string) => profiles.get(uid) ?? null,
  };
}

/** Skips a duel whose opponent is already gone; its verdict follows soon. */
async function describeAll(
  reader: DuelReader,
  duels: readonly DuelRecord[],
  viewer: Viewer,
): Promise<(duel: DuelRecord) => readonly DuelLobbyItemData[]> {
  const { participantOf, profileOf } = await readPeople(reader, duels);
  return (duel) => {
    const opponentId = opponentIdOf(duel, viewer.uid);
    const profile = opponentId === null ? null : profileOf(opponentId);
    const other = opponentId === null ? null : participantOf(duel, opponentId);
    if (opponentId === null || profile === null || other === null) {
      return [];
    }
    const own = requireSeat(participantOf(duel, viewer.uid));
    return [toLobbyItem(duel, own, other, toOpponent(opponentId, profile), viewer)];
  };
}

/**
 * Up to 20 suitable duels, newest first. The cursor names the last record
 * that was looked at, so a short page never loses what comes after it.
 */
async function collectPage(
  { reader, uid }: DuelScope<unknown>,
  cursor: string | null,
  statuses: readonly DuelStatus[],
  filter: {
    readonly isPosition: (duel: DuelRecord) => boolean;
    readonly isWanted: (duel: DuelRecord) => boolean;
  },
): Promise<{ readonly duels: readonly DuelRecord[]; readonly nextCursor: string | null }> {
  let previous: StoredRecord | null = null;
  if (cursor !== null) {
    const fields = await reader.document(duelPath(cursor));
    const duel = fields === null ? null : toFriendlyDuel(cursor, fields);
    if (
      fields === null ||
      duel?.participantIds.includes(uid) !== true ||
      !filter.isPosition(duel)
    ) {
      throw new AppError('INVALID_INPUT');
    }
    previous = { id: cursor, fields };
  }
  const duels: DuelRecord[] = [];
  let position: string | null = null;
  for (let scanned = 0; scanned < SCAN_LIMIT;) {
    const limit = PAGE_SIZE + 1;
    const batch: readonly StoredRecord[] = await reader.duelsAfter(uid, statuses, previous, limit);
    for (const record of batch) {
      const duel = toFriendlyDuel(record.id, record.fields);
      if (duel !== null) {
        if (filter.isWanted(duel)) {
          if (duels.length === PAGE_SIZE) {
            return { duels, nextCursor: position };
          }
          duels.push(duel);
        }
        position = filter.isPosition(duel) ? duel.duelId : position;
      }
      previous = record;
    }
    scanned += batch.length;
    if (batch.length < limit) {
      return { duels, nextCursor: null };
    }
  }
  return { duels, nextCursor: position };
}
