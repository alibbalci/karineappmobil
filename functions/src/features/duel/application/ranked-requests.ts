import { isActiveCourse, readCoursePool } from '../../../core/contract/course-pool.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import { AppError, OwnRankedDuelError } from '../../../core/errors/app-error.js';
import { isOverdue } from '../domain/duel-board.js';
import { QUESTION_COUNT } from '../domain/duel-record.js';
import type { QueueEntry, RankedQueueData } from '../domain/ranked-queue.js';
import {
  effective,
  isWaiting,
  newQueueEntry,
  queuePath,
  toQueueData,
  toQueueEntry,
} from '../domain/ranked-queue.js';
import type { DuelContext, DuelEffect, DuelRequest, DuelScope } from './duel-request.js';
import { runMutation, runRead } from './duel-request.js';
import type { DuelReader } from './duel-store.js';
import { readActiveRanked } from './load-duel.js';
import { matchWaitingUser } from './match-ranked.js';
import { OverdueSlots, withSettledSlots } from './open-duel.js';
import { readWeekMemberships } from './week-memberships.js';

export type JoinInput = { readonly courseId: string };
export type CancelQueueInput = { readonly requestId: string };

export const readQueueEntry = async (
  reader: DuelReader,
  uid: string,
): Promise<QueueEntry | null> => {
  const fields = await reader.document(queuePath(uid));
  return fields === null ? null : toQueueEntry(fields);
};

/** Puts the caller into the queue once, then looks for an opponent. */
export async function joinRankedQueue(
  context: DuelContext,
  parse: () => DuelRequest<JoinInput>,
): Promise<RankedQueueData> {
  const settled = new Set<string>();
  const joined = await withSettledSlots(context, () =>
    runMutation(
      context,
      {
        functionName: 'joinRankedQueue',
        maintenanceOf: () => 'BLOCK_NEW',
        resourceType: 'RANKED_REQUEST',
      },
      parse,
      (scope, operationId) => enterQueue(context, scope, operationId, settled),
      (scope, requestId) => readOwnRequest(context, scope, requestId),
    ),
  );
  if (joined.status !== 'WAITING') {
    return joined;
  }
  // The request is stored; a search that fails now is repeated by the worker.
  try {
    await matchWaitingUser(context, context.identity.uid);
    const latest = await context.store.read(async (reader) =>
      toQueueData(await readQueueEntry(reader, context.identity.uid), context.clock()),
    );
    return latest.requestId === joined.requestId ? latest : joined;
  } catch {
    return joined;
  }
}

async function enterQueue(
  { clock, reportEvent }: DuelContext,
  { reader, uid, user, input: { courseId } }: DuelScope<JoinInput>,
  operationId: string,
  settled: Set<string>,
): Promise<DuelEffect<RankedQueueData>> {
  const now = clock();
  const active = await readActiveRanked(reader, uid, user);
  if (active !== null) {
    if (isOverdue(active, now) && !settled.has(active.duelId)) {
      settled.add(active.duelId);
      throw new OverdueSlots([active.duelId]);
    }
    throw new OwnRankedDuelError('ACTIVE_RANKED_EXISTS', active.duelId);
  }
  const stored = await readQueueEntry(reader, uid);
  if (isWaiting(stored, now)) {
    if (stored.courseId !== courseId) {
      throw new AppError('QUEUE_ALREADY_WAITING');
    }
    return requestEffect(stored, [], now);
  }
  if (!(await isActiveCourse(reader, courseId))) {
    throw new AppError('RESOURCE_NOT_FOUND');
  }
  const { questions } = await readCoursePool(reader, courseId, () => {
    reportEvent('DUEL_CANDIDATE_INVALID');
  });
  if (questions.length < QUESTION_COUNT) {
    throw new AppError('NO_DUEL_QUESTIONS');
  }
  const membership = (await readWeekMemberships(reader, [uid], now))?.get(uid);
  if (membership === undefined) {
    throw new AppError('LEAGUE_MEMBERSHIP_PENDING');
  }
  const entry = newQueueEntry(operationId, courseId, membership.leagueTier, now);
  const write: DocumentWrite = {
    kind: stored === null ? 'create' : 'update',
    path: queuePath(uid),
    fields: { ...entry, updatedAt: now },
  };
  return requestEffect(entry, [write], now);
}

function requestEffect(
  entry: QueueEntry,
  writes: readonly DocumentWrite[],
  now: Date,
): DuelEffect<RankedQueueData> {
  const { requestId } = entry;
  const data = toQueueData(entry, now);
  return {
    resourceId: requestId,
    isAccepted: true,
    resultMeta: { requestId },
    writes,
    respond: () => data,
  };
}

/** A repeated operation never brings an older request back. */
async function readOwnRequest(
  { clock }: DuelContext,
  { reader, uid }: DuelScope<unknown>,
  requestId: string,
): Promise<RankedQueueData> {
  const entry = await readQueueEntry(reader, uid);
  if (entry?.requestId !== requestId) {
    throw new AppError('INVALID_STATE');
  }
  return toQueueData(entry, clock());
}

/** Only reads; the worker or the next change stores an ended waiting time. */
export function getRankedQueueStatus(
  context: DuelContext,
  parse: () => DuelRequest<Readonly<Record<string, never>>>,
): Promise<RankedQueueData> {
  return runRead(context, parse, async ({ reader, uid }) =>
    toQueueData(await readQueueEntry(reader, uid), context.clock()),
  );
}

/** Ends the own waiting; a match that was faster stays (PDD-11 7.5). */
export function cancelRankedQueue(
  context: DuelContext,
  parse: () => DuelRequest<CancelQueueInput>,
): Promise<RankedQueueData> {
  return runMutation(
    context,
    {
      functionName: 'cancelRankedQueue',
      maintenanceOf: () => 'ALLOW_EXISTING',
      resourceType: 'RANKED_REQUEST',
    },
    parse,
    async ({ reader, uid, input: { requestId } }) => {
      const now = context.clock();
      const stored = await readQueueEntry(reader, uid);
      if (stored?.requestId !== requestId) {
        throw new AppError('INVALID_STATE');
      }
      if (stored.matchedDuelId !== null) {
        throw new OwnRankedDuelError('QUEUE_ALREADY_MATCHED', stored.matchedDuelId);
      }
      const current = effective(stored, now);
      const ended: QueueEntry =
        current.status === 'WAITING' ? { ...current, status: 'CANCELLED' } : current;
      const write: DocumentWrite = {
        kind: 'update',
        path: queuePath(uid),
        fields: { status: ended.status, updatedAt: now },
      };
      return requestEffect(ended, ended.status === stored.status ? [] : [write], now);
    },
    (scope, requestId) => readOwnRequest(context, scope, requestId),
  );
}
