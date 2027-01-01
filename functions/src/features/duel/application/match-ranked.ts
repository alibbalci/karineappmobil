import { acceptsNewWork } from '../../../core/auth/client-access.js';
import { isActiveCourse } from '../../../core/contract/course-pool.js';
import type { StoredRecord } from '../../../core/contract/stored-record.js';
import { isList, isText, requireValue } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import { COMPLETION_MS } from '../domain/duel-board.js';
import type { QueueEntry } from '../domain/ranked-queue.js';
import { effective, isWaiting, queuePath, toQueueEntry } from '../domain/ranked-queue.js';
import { noticeWrites, slotWrite } from './commit-duel.js';
import type { DuelContext, DuelServices } from './duel-request.js';
import type { DuelReader } from './duel-store.js';
import { rankedSlotOf } from './load-duel.js';
import { buildDuel, pickQuestions } from './open-duel.js';
import { readWeekMemberships } from './week-memberships.js';

/** Everything a match needs; no caller is involved. */
export type MatchServices = DuelServices &
  Pick<DuelContext, 'randomInt' | 'newDuelId' | 'reportEvent'>;

const DAY_MS = 24 * 3_600_000;
const PAGE_SIZE = 25;
/** One search looks at so many requests; the next round goes on from there. */
const SCAN_LIMIT = 100;
const MATCH_ATTEMPTS = 3;

/** Where an unfinished search goes on, with the recent rival it has seen. */
export interface SearchState {
  readonly previous: StoredRecord;
  readonly recentUid: string | null;
}

type Search =
  | { readonly kind: 'FOUND'; readonly uid: string }
  | { readonly kind: 'NOBODY' }
  | { readonly kind: 'UNFINISHED'; readonly state: SearchState };

/** What came out of trying to match one waiting user. */
export type MatchOutcome =
  | { readonly isMatched: true }
  | {
      readonly isMatched: false;
      readonly state: SearchState | null;
      /** The time ran out between two attempts, so this user is not done. */
      readonly isStopped?: true;
    };

/**
 * Looks for an opponent and creates the duel. The pair is checked again in
 * the transaction that writes it, so a lost race only means another search.
 */
export async function matchWaitingUser(
  services: MatchServices,
  uid: string,
  state: SearchState | null = null,
  isInTime: () => boolean = () => true,
): Promise<MatchOutcome> {
  for (let attempt = 0; attempt < MATCH_ATTEMPTS; attempt += 1) {
    if (attempt > 0 && !isInTime()) {
      return { isMatched: false, state, isStopped: true };
    }
    const search = await services.store.read((reader) =>
      findRival(reader, uid, services.clock(), state, isInTime),
    );
    if (search.kind !== 'FOUND') {
      return { isMatched: false, state: search.kind === 'UNFINISHED' ? search.state : null };
    }
    if (await pairUp(services, uid, search.uid)) {
      return { isMatched: true };
    }
  }
  return { isMatched: false, state: null };
}

/**
 * Longest waiting first. Somebody the user met in the last 24 hours is only
 * taken after the whole queue had nobody else (PDD-11 7.5).
 */
async function findRival(
  reader: DuelReader,
  uid: string,
  now: Date,
  state: SearchState | null,
  isInTime: () => boolean,
): Promise<Search> {
  const own = await readCandidate(reader, uid, now);
  if (own === null) {
    return { kind: 'NOBODY' };
  }
  const recent = await readRecentRivals(reader, uid, now);
  let previous = state?.previous ?? null;
  let recentUid = state?.recentUid ?? null;
  for (let scanned = 0; scanned < SCAN_LIMIT; scanned += PAGE_SIZE) {
    const { courseId, leagueTier } = own;
    const page = await reader.waitingAfter(courseId, leagueTier, previous, PAGE_SIZE);
    for (const record of page) {
      const isRecent = recent.has(record.id);
      const isUseful = record.id !== uid && !(isRecent && recentUid !== null);
      const rival = isUseful ? await readCandidate(reader, record.id, now) : null;
      if (rival !== null && canMeet(own, rival)) {
        if (!isRecent) {
          return { kind: 'FOUND', uid: record.id };
        }
        recentUid = record.id;
      }
      previous = record;
    }
    if (page.length < PAGE_SIZE || previous === null) {
      return recentUid === null ? { kind: 'NOBODY' } : { kind: 'FOUND', uid: recentUid };
    }
    if (!isInTime()) {
      break;
    }
  }
  return previous === null
    ? { kind: 'NOBODY' }
    : { kind: 'UNFINISHED', state: { previous, recentUid } };
}

const canMeet = (left: QueueEntry, right: QueueEntry): boolean =>
  left.courseId === right.courseId && left.leagueTier === right.leagueTier;

/**
 * The request of a user who may play right now: still waiting, an active
 * account, no running ranked duel, and in this week's league with that tier.
 */
async function readCandidate(
  reader: DuelReader,
  uid: string,
  now: Date,
): Promise<QueueEntry | null> {
  const fields = await reader.document(queuePath(uid));
  const entry = fields === null ? null : toQueueEntry(fields);
  if (!isWaiting(entry, now)) {
    return null;
  }
  const [health, user, memberships] = await Promise.all([
    reader.accountHealth(uid),
    reader.document(`users/${uid}`),
    readWeekMemberships(reader, [uid], now),
  ]);
  const isFree = health === 'ACTIVE' && user !== null && rankedSlotOf(user) === null;
  return isFree && memberships?.get(uid)?.leagueTier === entry.leagueTier ? entry : null;
}

async function readRecentRivals(
  reader: DuelReader,
  uid: string,
  now: Date,
): Promise<ReadonlySet<string>> {
  const duels = await reader.rankedDuelsSince(uid, new Date(now.getTime() - DAY_MS));
  return new Set(
    duels.flatMap(({ fields }) =>
      requireValue(fields['participantIds'], isList).map((id) => requireValue(id, isText)),
    ),
  );
}

/** Creates the duel, or gives false when one of the two is not free any more. */
function pairUp(services: MatchServices, uid: string, rivalUid: string): Promise<boolean> {
  const { store, clock, newDuelId } = services;
  return store.write(async (reader) => {
    const none = { writes: [], respond: () => false };
    const now = clock();
    const [config, own, rival] = await Promise.all([
      reader.document('app_config/mobile'),
      readCandidate(reader, uid, now),
      readCandidate(reader, rivalUid, now),
    ]);
    if (!acceptsNewWork(config) || own === null || rival === null || !canMeet(own, rival)) {
      return none;
    }
    const { courseId } = own;
    const participantIds = [uid, rivalUid];
    const questionRefs = (await isActiveCourse(reader, courseId))
      ? await pickQuestions(services, reader, courseId, participantIds).catch(nullWhenTooSmall)
      : null;
    if (questionRefs === null) {
      return none;
    }
    const duelId = newDuelId();
    const { duel, writes } = buildDuel(
      duelId,
      {
        type: 'RANKED',
        courseId,
        participantIds,
        initiatorId: null,
        questionRefs,
        status: 'ACTIVE',
        invitationExpiresAt: null,
        acceptedAt: now,
        completionDeadlineAt: new Date(now.getTime() + COMPLETION_MS),
      },
      now,
    );
    return {
      writes: [
        ...writes,
        ...participantIds.map((id) => slotWrite(id, { activeRankedDuelId: duelId }, now)),
        ...participantIds.map((id) => ({
          kind: 'update' as const,
          path: queuePath(id),
          fields: { status: 'MATCHED', matchedDuelId: duelId, updatedAt: now },
        })),
        ...(await noticeWrites(reader, null, duel, new Map(), now)),
      ],
      respond: () => true,
    };
  });
}

/** Without five questions the two simply keep waiting. */
function nullWhenTooSmall(error: unknown): null {
  if (error instanceof AppError && error.code === 'NO_DUEL_QUESTIONS') {
    return null;
  }
  throw error;
}

/** Stores the end of the waiting time, or the tier of a new week. */
export function refreshQueueEntry(
  { store, clock }: DuelServices,
  uid: string,
): Promise<'WAITING' | 'EXPIRED' | 'GONE'> {
  return store.write(async (reader) => {
    const now = clock();
    const fields = await reader.document(queuePath(uid));
    const entry = fields === null ? null : toQueueEntry(fields);
    if (entry?.status !== 'WAITING') {
      return { writes: [], respond: () => 'GONE' };
    }
    const update = (changed: object) => [
      { kind: 'update' as const, path: queuePath(uid), fields: { ...changed, updatedAt: now } },
    ];
    if (effective(entry, now).status === 'EXPIRED') {
      return { writes: update({ status: 'EXPIRED' }), respond: () => 'EXPIRED' };
    }
    // The own place in the queue stays; only the tier follows the new week.
    const membership = (await readWeekMemberships(reader, [uid], now))?.get(uid);
    const isStale = membership !== undefined && membership.leagueTier !== entry.leagueTier;
    return {
      writes: isStale ? update({ leagueTier: membership.leagueTier }) : [],
      respond: () => 'WAITING',
    };
  });
}
