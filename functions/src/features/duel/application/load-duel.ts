import type { AccountHealth } from '../../../core/auth/account-health.js';
import type { StoredFields } from '../../../core/contract/stored-record.js';
import {
  inconsistent,
  isList,
  isText,
  requireValue,
} from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { DuelBoard } from '../domain/duel-board.js';
import { assembleBoard, isOverdue, seatOf } from '../domain/duel-board.js';
import type { DuelLobbyItemData, DuelStateData, Viewer } from '../domain/duel-data.js';
import {
  FRIENDLY_LIMIT,
  opponentSeatOf,
  toLobbyItem,
  toOpponent,
  toStateData,
} from '../domain/duel-data.js';
import type { DuelRecord, DuelType } from '../domain/duel-record.js';
import {
  answerIdOf,
  duelPath,
  isTerminal,
  participantIdOf,
  toDuel,
} from '../domain/duel-record.js';
import type { DuelScope } from './duel-request.js';
import type { DuelReader } from './duel-store.js';

/** The caller's duel of either type. */
export async function readOwnDuel(
  { reader, uid }: DuelScope<unknown>,
  duelId: string,
): Promise<DuelRecord> {
  const fields = await reader.document(duelPath(duelId));
  if (fields === null) {
    throw new AppError('RESOURCE_NOT_FOUND');
  }
  if (!requireValue(fields['participantIds'], isList).includes(uid)) {
    throw new AppError('ACCESS_DENIED');
  }
  return toDuel(duelId, fields);
}

/** Everything stored about the duel, read together. */
export async function readBoard(reader: DuelReader, duel: DuelRecord): Promise<DuelBoard> {
  const { duelId, participantIds, questionRefs } = duel;
  const versionIds = questionRefs.map(({ versionId }) => versionId);
  const answerIds = participantIds.flatMap((uid) =>
    questionRefs.map((_, index) => answerIdOf(duelId, uid, index)),
  );
  const [participants, answers, versions, solutions] = await Promise.all([
    reader.byIds(
      'duel_participants',
      participantIds.map((uid) => participantIdOf(duelId, uid)),
    ),
    reader.byIds('duel_answers', answerIds),
    reader.byIds('question_versions', versionIds),
    reader.byIds('question_solutions', versionIds),
  ]);
  return assembleBoard(duel, participants, answers, versions, solutions);
}

/** The state of both accounts; the caller's own was already checked. */
export async function readHealths(
  reader: DuelReader,
  { participantIds }: DuelRecord,
  readyUid: string | null,
): Promise<ReadonlyMap<string, AccountHealth>> {
  return new Map(
    await Promise.all(
      participantIds.map(
        async (uid) =>
          [uid, uid === readyUid ? 'ACTIVE' : await reader.accountHealth(uid)] as const,
      ),
    ),
  );
}

export const slotsOf = (user: StoredFields): readonly string[] =>
  requireValue(user['activeFriendlyDuelIds'], isList).map((id) => requireValue(id, isText));

/** The running duels behind the friendly slots; a broken one is a safe error. */
export async function readSlotDuels(
  reader: DuelReader,
  uid: string,
  slots: readonly string[],
): Promise<readonly DuelRecord[]> {
  const stored = await reader.byIds('duels', slots);
  return slots.map((duelId) => requireSlotDuel('FRIENDLY', uid, duelId, stored.get(duelId)));
}

export const rankedSlotOf = (user: StoredFields): string | null => {
  const { activeRankedDuelId } = user;
  return activeRankedDuelId === null ? null : requireValue(activeRankedDuelId, isText);
};

/** The one running ranked duel; it never uses a friendly slot. */
export async function readActiveRanked(
  reader: DuelReader,
  uid: string,
  user: StoredFields,
): Promise<DuelRecord | null> {
  const duelId = rankedSlotOf(user);
  if (duelId === null) {
    return null;
  }
  const fields = await reader.document(duelPath(duelId));
  return requireSlotDuel('RANKED', uid, duelId, fields ?? undefined);
}

function requireSlotDuel(
  type: DuelType,
  uid: string,
  duelId: string,
  fields: StoredFields | undefined,
): DuelRecord {
  const duel = fields === undefined ? null : toDuel(duelId, fields);
  if (duel?.type !== type || isTerminal(duel) || !duel.participantIds.includes(uid)) {
    throw inconsistent();
  }
  return duel;
}

/** Slots of overdue duels are free; the next invitation really clears them. */
export async function viewerOf(
  { reader, uid, user, isMaintenance }: DuelScope<unknown>,
  now: Date,
): Promise<Viewer & { readonly slotDuels: readonly DuelRecord[] }> {
  const slotDuels = await readSlotDuels(reader, uid, slotsOf(user));
  const used = slotDuels.filter((duel) => !isOverdue(duel, now)).length;
  return { uid, now, isMaintenance, slotDuels, hasFreeSlot: used < FRIENDLY_LIMIT };
}

/** The lobby view of one duel, also right after a move that is not stored yet. */
export async function describeDuel(
  reader: DuelReader,
  board: DuelBoard,
  viewer: Viewer,
): Promise<DuelLobbyItemData> {
  const other = opponentSeatOf(board, viewer.uid)?.participant;
  const profile =
    other === undefined ? null : await reader.document(`public_profiles/${other.userId}`);
  if (other === undefined || profile === null) {
    throw inconsistent();
  }
  const own = seatOf(board, viewer.uid).participant;
  return toLobbyItem(board.duel, own, other, toOpponent(other.userId, profile), viewer);
}

/** A finished duel has no lobby item; its result is the only view. */
export async function describeState(
  reader: DuelReader,
  board: DuelBoard,
  viewer: Viewer,
): Promise<DuelStateData> {
  const lobbyItem = isTerminal(board.duel) ? null : await describeDuel(reader, board, viewer);
  return toStateData(board, viewer, lobbyItem);
}
