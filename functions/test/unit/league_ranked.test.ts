import { describe, expect, it } from 'vitest';

import type { RandomInt } from '../../src/core/contract/random-order.js';
import { instantOf } from '../../src/core/contract/stored-record.js';
import type { AppError } from '../../src/core/errors/app-error.js';
import { OwnRankedDuelError } from '../../src/core/errors/app-error.js';
import { key } from '../../src/core/keys/key.js';
import { seasonWeekAt } from '../../src/core/keys/season-week.js';
import { awardAchievements } from '../../src/features/achievements/application/award-achievements.js';
import {
  cancelDuelInvitation,
  createDuelInvitation,
  respondToDuelInvitation,
} from '../../src/features/duel/application/duel-invitations.js';
import type { DuelContext } from '../../src/features/duel/application/duel-request.js';
import {
  openDuelQuestion,
  submitDuelAnswer,
  syncDuelState,
} from '../../src/features/duel/application/play-duel.js';
import {
  cancelRankedQueue,
  getRankedQueueStatus,
  joinRankedQueue,
} from '../../src/features/duel/application/ranked-requests.js';
import {
  getDuelHistory,
  getDuelLobby,
  getDuelResult,
  getDuelReview,
  getDuelState,
} from '../../src/features/duel/application/read-duel.js';
import {
  newQueueRoundState,
  runRankedQueueRound,
} from '../../src/features/duel/application/run-ranked-queue.js';
import {
  settleAwaitedVerdicts,
  settleOverdueDuels,
} from '../../src/features/duel/application/settle-overdue-duels.js';
import { participantIdOf } from '../../src/features/duel/domain/duel-record.js';
import {
  parseCancelDuelInvitation,
  parseCancelRankedQueue,
  parseCreateDuelInvitation,
  parseGetDuelHistory,
  parseGetDuelLobby,
  parseGetDuelResult,
  parseGetDuelReview,
  parseGetDuelState,
  parseGetRankedQueueStatus,
  parseJoinRankedQueue,
  parseOpenDuelQuestion,
  parseRespondToDuelInvitation,
  parseSubmitDuelAnswer,
  parseSyncDuelState,
} from '../../src/features/duel/presentation/duel-requests.js';
import { closeDueSeasons } from '../../src/features/league/application/close-seasons.js';
import { enrollInternally } from '../../src/features/league/application/enroll-member.js';
import { operationUuid, profileInput, T0, T0_SEC } from '../fixtures/accounts.js';
import {
  accountDocuments,
  answered,
  DUEL_COURSE,
  duelCatalog,
  duelUuid,
  LARGE_COURSE,
  MemoryDuelStore,
  SMALL_COURSE,
} from '../fixtures/duel.js';
import type { Documents, Fields } from '../fixtures/home.js';
import {
  appConfig,
  groupIdOf,
  membershipIdOf,
  questionIdOf,
  versionIdOf,
} from '../fixtures/home.js';
import { MemoryLeagueStore } from '../fixtures/league.js';
import { awardPath, pointEvent } from '../fixtures/profile.js';

const uidOf = (index: number) => `uid-${String(index).padStart(3, '0')}`;
const [A, B, C, D] = [1, 2, 3, 4].map(uidOf) as [string, string, string, string];
const AT = instantOf(T0);
const SECOND = 1000;
const HOUR = 3_600_000;
const WEEK = seasonWeekAt(T0);
const NEXT_WEEK = seasonWeekAt(WEEK.endsAt);
const refuses = (code: string) => expect.objectContaining({ code }) as AppError;
const keepOrder: RandomInt = (limit) => limit - 1;

const NO_QUEUE = {
  status: 'NONE',
  requestId: null,
  courseId: null,
  leagueTier: null,
  requestedAt: null,
  expiresAt: null,
  matchedDuelId: null,
};

/** Ready users that are all in this week's league, and every ranked call. */
class World {
  readonly store: MemoryDuelStore;
  readonly #league: MemoryLeagueStore;
  readonly #verdicts = { position: null };
  readonly #queue = newQueueRoundState();
  readonly #userCount: number;
  now = T0;
  #operations = 0;
  #duels = 0;

  constructor(userCount = 4, documents: Documents = {}) {
    this.#userCount = userCount;
    const accounts = Array.from({ length: userCount }, (_, index) =>
      accountDocuments(uidOf(index + 1), index + 1, AT),
    );
    this.store = new MemoryDuelStore({
      'app_config/mobile': appConfig(AT),
      ...duelCatalog(AT),
      ...(Object.assign({}, ...accounts) as Documents),
      ...documents,
    });
    this.#league = new MemoryLeagueStore(this.store);
  }

  static async enrolled(userCount = 4, documents: Documents = {}): Promise<World> {
    const world = new World(userCount, documents);
    await world.enrollAll();
    return world;
  }

  async enrollAll(): Promise<void> {
    for (let index = 1; index <= this.#userCount; index += 1) {
      await this.enroll(uidOf(index));
    }
  }

  enroll(uid: string): Promise<void> {
    return enrollInternally({ store: this.#league, clock: () => this.now }, uid);
  }

  closeWeek() {
    return closeDueSeasons({
      store: this.#league,
      clock: () => this.now,
      awardAchievements,
    });
  }

  read(path: string): Fields {
    return this.store.documents[path] ?? {};
  }

  change(path: string, fields: Fields): void {
    this.store.documents[path] = { ...this.read(path), ...fields };
  }

  pass(milliseconds: number): void {
    this.now = new Date(this.now.getTime() + milliseconds);
  }

  nextOperation(): string {
    return operationUuid(++this.#operations);
  }

  contextOf(uid: string): DuelContext {
    return {
      store: this.store,
      identity: { uid, emailVerified: true, authTimeSec: T0_SEC },
      clock: () => this.now,
      awardAchievements,
      randomInt: keepOrder,
      newDuelId: () => duelUuid(++this.#duels),
      reportEvent: () => undefined,
    };
  }

  #request(payload: unknown, operationId: string | null = null) {
    const client = { platform: 'IOS', buildNumber: 1 };
    return { contractVersion: 1, operationId, client, payload };
  }

  join(uid: string, courseId = DUEL_COURSE, operation = this.nextOperation()) {
    return joinRankedQueue(this.contextOf(uid), () =>
      parseJoinRankedQueue(this.#request({ courseId }, operation)),
    );
  }

  status(uid: string) {
    return getRankedQueueStatus(this.contextOf(uid), () =>
      parseGetRankedQueueStatus(this.#request({})),
    );
  }

  leave(uid: string, requestId: string | null, operation = this.nextOperation()) {
    return cancelRankedQueue(this.contextOf(uid), () =>
      parseCancelRankedQueue(this.#request({ requestId }, operation)),
    );
  }

  invite(uid: string, opponent: string) {
    const username = this.read(`users/${opponent}`)['username'];
    const payload = {
      opponentUserId: opponent,
      opponentUsername: username,
      courseId: DUEL_COURSE,
    };
    return createDuelInvitation(this.contextOf(uid), () =>
      parseCreateDuelInvitation(this.#request(payload, this.nextOperation())),
    );
  }

  respond(uid: string, duelId: string, decision: string) {
    return respondToDuelInvitation(this.contextOf(uid), () =>
      parseRespondToDuelInvitation(this.#request({ duelId, decision }, this.nextOperation())),
    );
  }

  withdraw(uid: string, duelId: string) {
    return cancelDuelInvitation(this.contextOf(uid), () =>
      parseCancelDuelInvitation(this.#request({ duelId }, this.nextOperation())),
    );
  }

  open(uid: string, duelId: string, index: number) {
    const payload = { duelId, expectedQuestionIndex: index };
    return openDuelQuestion(this.contextOf(uid), () =>
      parseOpenDuelQuestion(this.#request(payload, this.nextOperation())),
    );
  }

  submit(uid: string, duelId: string, questionIndex: number, selectedOptionKey: string) {
    const refs = this.read(`duels/${duelId}`)['questionRefs'] as Fields[];
    const payload = { duelId, questionIndex, ...refs[questionIndex], selectedOptionKey };
    return submitDuelAnswer(this.contextOf(uid), () =>
      parseSubmitDuelAnswer(this.#request(payload, this.nextOperation())),
    );
  }

  sync(uid: string, duelId: string) {
    return syncDuelState(this.contextOf(uid), () =>
      parseSyncDuelState(this.#request({ duelId }, this.nextOperation())),
    );
  }

  state(uid: string, duelId: string) {
    return getDuelState(this.contextOf(uid), () => parseGetDuelState(this.#request({ duelId })));
  }

  lobby(uid: string) {
    return getDuelLobby(this.contextOf(uid), () =>
      parseGetDuelLobby(this.#request({ incomingCursor: null })),
    );
  }

  result(uid: string, duelId: string) {
    return getDuelResult(this.contextOf(uid), () => parseGetDuelResult(this.#request({ duelId })));
  }

  review(uid: string, duelId: string) {
    return getDuelReview(this.contextOf(uid), () => parseGetDuelReview(this.#request({ duelId })));
  }

  history(uid: string) {
    return getDuelHistory(this.contextOf(uid), () =>
      parseGetDuelHistory(this.#request({ cursor: null })),
    );
  }

  #services() {
    return { ...this.contextOf(A), enrollMember: (uid: string) => this.enroll(uid) };
  }

  settleOverdue() {
    return settleOverdueDuels(this.#services());
  }

  settleAwaited() {
    return settleAwaitedVerdicts(this.#services(), this.#verdicts);
  }

  matchQueue() {
    return runRankedQueueRound(this.#services(), this.#queue);
  }

  /** One request for each user, then the duel between them. */
  async matched(first: string = A, second: string = B, courseId = DUEL_COURSE): Promise<string> {
    await this.join(first, courseId);
    return (await this.join(second, courseId)).matchedDuelId ?? '';
  }

  async solve(uid: string, duelId: string, choices: string): Promise<void> {
    for (const [index, choice] of [...choices].entries()) {
      await this.open(uid, duelId, index);
      this.pass(SECOND);
      await this.submit(uid, duelId, index, choice);
    }
  }

  membership(uid: string, seasonId = WEEK.seasonId): Fields {
    return this.read(`league_memberships/${membershipIdOf(uid, seasonId)}`);
  }

  points(): Fields[] {
    return this.store.list('league_point_events').map(({ fields }) => fields);
  }

  ranked(uid: string): Fields {
    return this.read(`user_statistics/${uid}`)['ranked'] as Fields;
  }

  notices(uid: string): unknown[] {
    return this.store
      .list('notifications')
      .filter(({ fields }) => fields['userId'] === uid)
      .map(({ fields }) => fields['title']);
  }

  /** A request that waits since `at` without any search. */
  wait(uid: string, at: Date, fields: Fields = {}): void {
    this.store.documents[`match_queue/${uid}`] = {
      requestId: operationUuid(90_000 + Number(uid.slice(-3))),
      courseId: DUEL_COURSE,
      leagueTier: 'SULH',
      status: 'WAITING',
      requestedAt: instantOf(at),
      expiresAt: instantOf(new Date(at.getTime() + 24 * HOUR)),
      matchedDuelId: null,
      updatedAt: instantOf(at),
      ...fields,
    };
  }
}

const zero = { wins: 0, draws: 0, losses: 0, forfeitWins: 0, forfeitLosses: 0 };

describe('ranked queue', () => {
  it('waits 24 hours for one request and repeats it unchanged', async () => {
    const world = await World.enrolled();
    expect(await world.status(A)).toEqual(NO_QUEUE);
    const operation = world.nextOperation();
    const waiting = await world.join(A, DUEL_COURSE, operation);
    expect(waiting).toEqual({
      status: 'WAITING',
      requestId: operation,
      courseId: DUEL_COURSE,
      leagueTier: 'SULH',
      requestedAt: T0.toISOString(),
      expiresAt: new Date(T0.getTime() + 24 * HOUR).toISOString(),
      matchedDuelId: null,
    });
    expect(world.read(`match_queue/${A}`)).toEqual({
      requestId: operation,
      courseId: DUEL_COURSE,
      leagueTier: 'SULH',
      status: 'WAITING',
      requestedAt: AT,
      expiresAt: instantOf(new Date(T0.getTime() + 24 * HOUR)),
      matchedDuelId: null,
      updatedAt: AT,
    });
    expect(world.read(`api_operations/${key('api-operation', A, operation)}`)).toMatchObject({
      resourceType: 'RANKED_REQUEST',
      resourceId: operation,
      resultMeta: { requestId: operation },
    });
    // API-DUEL-MATCH-TC-007: neither a repeat nor a new operation adds time.
    world.pass(HOUR);
    expect(await world.join(A, DUEL_COURSE, operation)).toEqual(waiting);
    expect(await world.join(A)).toEqual(waiting);
    expect(await world.status(A)).toEqual(waiting);
    expect((await world.lobby(A)).rankedQueue).toEqual(waiting);
    await expect(world.join(A, LARGE_COURSE)).rejects.toEqual(refuses('QUEUE_ALREADY_WAITING'));
  });

  it('refuses courses, members and versions that cannot be matched', async () => {
    const world = new World();
    await expect(world.join(A)).rejects.toEqual(refuses('LEAGUE_MEMBERSHIP_PENDING'));
    await world.enrollAll();
    await expect(world.join(A, SMALL_COURSE)).rejects.toEqual(refuses('NO_DUEL_QUESTIONS'));
    await expect(world.join(A, 'unknown')).rejects.toEqual(refuses('RESOURCE_NOT_FOUND'));
    await expect(world.join(A, 'Not a course')).rejects.toEqual(refuses('INVALID_INPUT'));
    expect(world.store.list('match_queue')).toHaveLength(0);
    world.change(`match_queue/${A}`, { status: 'WAITING' });
    await expect(world.status(A)).rejects.toEqual(refuses('INTERNAL_ERROR'));
  });

  it('cancels only the current waiting request', async () => {
    const world = await World.enrolled();
    const { requestId } = await world.join(A);
    await expect(world.leave(A, operationUuid(77))).rejects.toEqual(refuses('INVALID_STATE'));
    await expect(world.leave(B, requestId)).rejects.toEqual(refuses('INVALID_STATE'));
    const operation = world.nextOperation();
    const cancelled = await world.leave(A, requestId, operation);
    expect(cancelled).toMatchObject({ status: 'CANCELLED', requestId, matchedDuelId: null });
    expect(await world.leave(A, requestId, operation)).toEqual(cancelled);
    expect(await world.leave(A, requestId)).toEqual(cancelled);
    const next = await world.join(A);
    expect(next).toMatchObject({ status: 'WAITING' });
    // The old operations never touch or bring back the old request.
    await expect(world.leave(A, requestId, operation)).rejects.toEqual(refuses('INVALID_STATE'));
    await expect(world.join(A, DUEL_COURSE, requestId ?? '')).rejects.toEqual(
      refuses('INVALID_STATE'),
    );
    expect(await world.status(A)).toEqual(next);
  });

  it('expires at the exact 24 hours, before the worker stores it', async () => {
    const world = await World.enrolled();
    const { requestId } = await world.join(A);
    await world.join(C, LARGE_COURSE);
    world.pass(24 * HOUR - 1);
    expect(await world.status(A)).toMatchObject({ status: 'WAITING' });
    world.pass(1);
    const before = structuredClone(world.store.documents);
    expect(await world.status(A)).toMatchObject({ status: 'EXPIRED', requestId });
    expect(world.store.documents).toEqual(before);
    expect(await world.join(B)).toMatchObject({ status: 'WAITING' });
    expect(await world.leave(A, requestId)).toMatchObject({ status: 'EXPIRED' });
    expect(await world.matchQueue()).toEqual({ expiredCount: 1, matchedCount: 0, failedCount: 0 });
    expect(world.read(`match_queue/${C}`)['status']).toBe('EXPIRED');
    expect(world.points()).toHaveLength(0);
    // Only an explicit new request waits again.
    expect(await world.join(A)).toMatchObject({ status: 'MATCHED' });
  });
});

describe('matching', () => {
  it('creates one shared duel for both (API-DUEL-MATCH-TC-001, 008)', async () => {
    const world = await World.enrolled();
    const { requestId } = await world.join(A);
    const second = await world.join(B);
    const duelId = duelUuid(1);
    expect(second).toMatchObject({ status: 'MATCHED', matchedDuelId: duelId });
    expect(await world.status(A)).toMatchObject({
      status: 'MATCHED',
      requestId,
      matchedDuelId: duelId,
    });
    const refs = [1, 2, 3, 4, 5].map((number) => ({
      questionId: questionIdOf(DUEL_COURSE, number),
      versionId: versionIdOf(DUEL_COURSE, number),
    }));
    expect(world.read(`duels/${duelId}`)).toEqual({
      type: 'RANKED',
      courseId: DUEL_COURSE,
      participantIds: [B, A],
      deletedParticipantCount: 0,
      initiatorId: null,
      questionRefs: refs,
      questionVersionIds: refs.map(({ versionId }) => versionId),
      status: 'ACTIVE',
      invitationExpiresAt: null,
      acceptedAt: AT,
      completionDeadlineAt: instantOf(new Date(T0.getTime() + 24 * HOUR)),
      resolutionType: null,
      winnerId: null,
      cancellationReason: null,
      createdAt: AT,
      updatedAt: AT,
      resolvedAt: null,
    });
    for (const uid of [A, B]) {
      expect(world.read(`users/${uid}`)).toMatchObject({
        activeRankedDuelId: duelId,
        activeFriendlyDuelIds: [],
      });
      expect(world.read(`duel_participants/${participantIdOf(duelId, uid)}`)).toMatchObject({
        status: 'NOT_STARTED',
        startedAt: null,
      });
      expect(world.notices(uid)).toEqual(['Lig rakibin bulundu']);
    }
    const lobby = await world.lobby(A);
    expect(lobby).toMatchObject({ activeFriendly: [], incomingInvites: [], friendlyUsedCount: 0 });
    expect(lobby.activeRanked).toEqual({
      duelId,
      type: 'RANKED',
      courseId: DUEL_COURSE,
      status: 'ACTIVE',
      invitationDirection: null,
      opponent: {
        userId: B,
        username: profileInput(2).username,
        avatarPath: null,
        leagueTier: 'SULH',
        title: 'STAJYER',
      },
      ownProgress: 'NOT_STARTED',
      opponentCompleted: false,
      invitationExpiresAt: null,
      completionDeadlineAt: new Date(T0.getTime() + 24 * HOUR).toISOString(),
      cancellationReason: null,
      canStartOrResume: true,
      canAccept: false,
      canReject: false,
      canCancelInvitation: false,
    });
    await expect(world.join(A, LARGE_COURSE)).rejects.toEqual(
      new OwnRankedDuelError('ACTIVE_RANKED_EXISTS', duelId),
    );
    await expect(world.leave(A, requestId)).rejects.toEqual(
      new OwnRankedDuelError('QUEUE_ALREADY_MATCHED', duelId),
    );
    expect(new OwnRankedDuelError('ACTIVE_RANKED_EXISTS', duelId).toDetails(null)).toEqual({
      appCode: 'ACTIVE_RANKED_EXISTS',
      operationId: null,
      fieldErrors: {},
      retryAfterSeconds: null,
      duelId,
    });
  });

  it('needs the same course and tier, not the same group (TC-002, TC-LEAGUE-019)', async () => {
    const world = await World.enrolled(9);
    await world.join(A, LARGE_COURSE);
    expect(await world.join(B)).toMatchObject({ status: 'WAITING' });
    const ninth = uidOf(9);
    expect(world.membership(ninth)['groupId']).not.toBe(world.membership(B)['groupId']);
    const asked = new Date(T0.getTime() - HOUR);
    world.wait(ninth, asked, { leagueTier: 'ASLIYE' });
    expect((await world.matchQueue()).matchedCount).toBe(1);
    // The stale tier followed the own membership; the waiting time stayed.
    expect(world.read(`match_queue/${ninth}`)).toMatchObject({
      status: 'MATCHED',
      leagueTier: 'SULH',
      requestedAt: instantOf(asked),
    });
    expect(world.read(`match_queue/${B}`)['status']).toBe('MATCHED');
    expect(world.read(`match_queue/${A}`)['status']).toBe('WAITING');
  });

  it('takes the longest waiting usable account, then the smaller UID', async () => {
    const world = await World.enrolled(8);
    const waitingSince = (minutes: number) => new Date(T0.getTime() - minutes * 60_000);
    world.wait(uidOf(2), waitingSince(90));
    world.store.healths.set(uidOf(2), 'SUSPENDED');
    world.wait(uidOf(3), waitingSince(80));
    world.change(`users/${uidOf(3)}`, { activeRankedDuelId: duelUuid(99) });
    world.wait(uidOf(4), waitingSince(24 * 60));
    world.wait(uidOf(5), waitingSince(60));
    delete world.store.documents[`league_memberships/${membershipIdOf(uidOf(5), WEEK.seasonId)}`];
    world.wait(uidOf(7), waitingSince(10));
    world.wait(uidOf(6), waitingSince(10));
    const { matchedDuelId } = await world.join(A);
    expect(world.read(`duels/${matchedDuelId ?? ''}`)['participantIds']).toEqual([A, uidOf(6)]);
  });

  it('prefers somebody new over a rival of the last 24 hours (TC-003, 004)', async () => {
    const world = await World.enrolled();
    const first = await world.matched(A, B);
    await world.solve(A, first, 'AAAAA');
    await world.solve(B, first, 'AAAAA');
    await world.join(A);
    world.pass(SECOND);
    await world.join(C);
    // C met nobody yet, so A gets C although B asked earlier.
    expect((await world.status(A)).status).toBe('MATCHED');
    const second = (await world.status(A)).matchedDuelId ?? '';
    expect(world.read(`duels/${second}`)['participantIds']).toEqual([C, A]);
    await world.solve(A, second, 'AAAAA');
    await world.solve(C, second, 'AAAAA');
    world.wait(B, T0);
    world.wait(D, new Date(T0.getTime() + SECOND));
    const third = (await world.join(A)).matchedDuelId ?? '';
    expect(world.read(`duels/${third}`)['participantIds']).toEqual([A, D]);
    await world.solve(A, third, 'AAAAA');
    await world.solve(D, third, 'AAAAA');
    // With nobody else in the queue the earlier rival is fine.
    const fourth = (await world.join(A)).matchedDuelId ?? '';
    expect(world.read(`duels/${fourth}`)['participantIds']).toEqual([A, B]);
  });

  it('defers a long search instead of taking an earlier rival at once', async () => {
    const world = await World.enrolled(130);
    const duel = await world.matched(A, B);
    await world.solve(A, duel, 'AAAAA');
    await world.solve(B, duel, 'AAAAA');
    world.wait(B, new Date(T0.getTime() - 2 * SECOND));
    for (let index = 3; index <= 129; index += 1) {
      world.wait(uidOf(index), new Date(T0.getTime() - SECOND));
      world.store.healths.set(uidOf(index), 'SUSPENDED');
    }
    // One search looks at 100 requests, so nobody knows yet who else waits.
    expect(await world.join(A)).toMatchObject({ status: 'WAITING' });
    expect((await world.matchQueue()).matchedCount).toBe(0);
    expect((await world.matchQueue()).matchedCount).toBe(0);
    // The next round finishes the search: really nobody else is there.
    expect((await world.matchQueue()).matchedCount).toBe(1);
    expect(await world.status(A)).toMatchObject({ status: 'MATCHED' });
  });

  it('keeps both waiting in maintenance or without five questions', async () => {
    const world = await World.enrolled();
    world.wait(A, T0);
    world.wait(B, T0);
    world.change('app_config/mobile', { maintenanceEnabled: true });
    await expect(world.join(C)).rejects.toEqual(refuses('MAINTENANCE'));
    expect(await world.matchQueue()).toMatchObject({ matchedCount: 0, failedCount: 0 });
    expect(await world.status(A)).toMatchObject({ status: 'WAITING' });
    expect(await world.leave(A, operationUuid(90_001))).toMatchObject({ status: 'CANCELLED' });
    world.wait(A, T0);
    world.change('app_config/mobile', { maintenanceEnabled: false });
    const question = `questions/${questionIdOf(DUEL_COURSE, 1)}`;
    world.change(question, { status: 'WITHDRAWN' });
    expect(await world.matchQueue()).toMatchObject({ matchedCount: 0, failedCount: 0 });
    world.change(`courses/${DUEL_COURSE}`, { isActive: false });
    expect(await world.matchQueue()).toMatchObject({ matchedCount: 0, failedCount: 0 });
    world.change(question, { status: 'PUBLISHED' });
    world.change(`courses/${DUEL_COURSE}`, { isActive: true });
    expect(await world.matchQueue()).toMatchObject({ matchedCount: 1, failedCount: 0 });
    expect(world.store.list('duels')).toHaveLength(1);
  });

  it('chooses questions by what both know already (API-DUEL-MATCH-TC-009)', async () => {
    const known = [1, 2, 3].map((number) => answered(A, number, AT));
    const shared = [1, 2, 3].map((number) => answered(B, number, AT, true));
    const world = await World.enrolled(
      4,
      Object.assign({}, ...known, ...shared, answered(B, 4, AT)) as Documents,
    );
    const duelId = await world.matched(A, B, LARGE_COURSE);
    const refs = world.read(`duels/${duelId}`)['questionRefs'] as { questionId: string }[];
    const ids = refs.map(({ questionId }) => questionId);
    expect(new Set(ids).size).toBe(5);
    for (const number of [4, 5, 6, 7, 8]) {
      expect(ids).toContain(questionIdOf(LARGE_COURSE, number));
    }
  });

  it('survives a broken request in the queue', async () => {
    const world = await World.enrolled();
    world.wait(A, T0, { expiresAt: AT });
    world.wait(C, T0);
    expect(await world.matchQueue()).toMatchObject({ matchedCount: 0, failedCount: 3 });
  });
});

describe('ranked verdict', () => {
  it('gives +3 and +0 with everything else in one step (API-LEAGUE-TC-005)', async () => {
    const world = await World.enrolled();
    const duelId = await world.matched();
    await world.solve(A, duelId, 'AAAAB');
    expect(await world.state(A, duelId)).toMatchObject({
      duelStatus: 'ACTIVE',
      ownStatus: 'COMPLETED',
      lobbyItem: { canStartOrResume: false },
    });
    await expect(world.result(A, duelId)).rejects.toEqual(refuses('RESULT_NOT_READY'));
    expect(world.membership(A)['lp']).toBe(0);
    await world.solve(B, duelId, 'AABBC');
    const at = instantOf(world.now);
    const result = await world.result(A, duelId);
    expect(result).toMatchObject({
      type: 'RANKED',
      status: 'RESOLVED',
      resolutionType: 'NORMAL',
      outcome: 'WIN',
      own: { correctCount: 4 },
      opponent: { correctCount: 2 },
      lpDelta: 3,
      seasonId: WEEK.seasonId,
      canReview: true,
    });
    expect(await world.result(B, duelId)).toMatchObject({ outcome: 'LOSS', lpDelta: 0 });
    expect((await world.result(B, duelId)).seasonId).toBe(WEEK.seasonId);
    expect((await world.review(B, duelId)).answers).toHaveLength(5);
    const event = (uid: string, outcome: string, delta: number, correctCount: number) => ({
      duelId,
      userId: uid,
      seasonId: WEEK.seasonId,
      membershipId: membershipIdOf(uid, WEEK.seasonId),
      outcome,
      resolutionType: 'NORMAL',
      delta,
      correctCount,
      appliedAt: at,
    });
    expect(world.points()).toHaveLength(2);
    expect(world.read(`league_point_events/${key('league-point', duelId, A)}`)).toEqual(
      event(A, 'WIN', 3, 4),
    );
    expect(world.read(`league_point_events/${key('league-point', duelId, B)}`)).toEqual(
      event(B, 'LOSS', 0, 2),
    );
    expect(world.membership(A)).toMatchObject({
      lp: 3,
      wins: 1,
      draws: 0,
      losses: 0,
      correctCount: 4,
      lpReachedAt: at,
      updatedAt: at,
    });
    expect(world.membership(B)).toMatchObject({
      lp: 0,
      wins: 0,
      losses: 1,
      correctCount: 2,
      lpReachedAt: AT,
    });
    expect(world.read(`user_statistics/${A}`)).toMatchObject({
      ranked: { ...zero, wins: 1 },
      friendly: zero,
      distinctCorrectCount: 4,
    });
    expect(world.ranked(B)).toEqual({ ...zero, losses: 1 });
    for (const uid of [A, B]) {
      expect(world.read(`users/${uid}`)['activeRankedDuelId']).toBeNull();
      expect(world.notices(uid)).toEqual(['Lig rakibin bulundu', 'Düello kararı hazır']);
    }
    expect((await world.history(B)).items).toMatchObject([
      { duelId, type: 'RANKED', outcome: 'LOSS', lpDelta: 0, opponent: { userId: A } },
    ]);
    // Whatever repeats the verdict finds it done.
    const after = structuredClone(world.store.documents);
    await world.settleOverdue();
    await world.settleAwaited();
    await expect(world.submit(A, duelId, 4, 'A')).rejects.toEqual(refuses('ANSWER_ALREADY_LOCKED'));
    expect(world.store.documents).toEqual(after);
  });

  // TC-ACH-007..010
  it.each([
    [['WIN', 'WIN', 'WIN', 'WIN'], true],
    [['LOSS', 'WIN', 'WIN', 'WIN', 'WIN'], true],
    [['WIN', 'WIN', 'WIN', 'WIN', 'DRAW'], false],
    [['WIN', 'WIN', 'WIN'], false],
  ])('after %j a ranked win completes the row of five: %s', async (outcomes, isEarned) => {
    const earlier = outcomes.map((outcome, index) => {
      // The row goes on over the end of a week.
      const at = new Date(T0.getTime() - (outcomes.length - index) * 24 * HOUR);
      return pointEvent(A, `earlier-${String(index)}`, outcome, instantOf(at));
    });
    const world = await World.enrolled(2, Object.assign({}, ...earlier) as Documents);
    const duelId = await world.matched();
    await world.solve(A, duelId, 'BBBBB');
    // Winning because the opponent never finished counts as well.
    world.pass(24 * HOUR);
    await world.settleOverdue();
    expect(world.ranked(A)).toMatchObject({ wins: 1, forfeitWins: 1 });
    expect(awardPath(A, 'CASE_LAW_STREAK') in world.store.documents).toBe(isEarned);
  });

  it('gives +1 each for a draw, whoever was faster', async () => {
    const world = await World.enrolled();
    const duelId = await world.matched();
    await world.solve(A, duelId, 'AAABB');
    world.pass(HOUR);
    await world.solve(B, duelId, 'BBAAA');
    for (const uid of [A, B]) {
      expect(await world.result(uid, duelId)).toMatchObject({ outcome: 'DRAW', lpDelta: 1 });
      expect(world.membership(uid)).toMatchObject({ lp: 1, draws: 1, wins: 0 });
      expect(world.ranked(uid)).toEqual({ ...zero, draws: 1 });
    }
  });

  it('gives a forfeit to who finished, even with fewer correct answers', async () => {
    const world = await World.enrolled();
    const duelId = await world.matched();
    await world.solve(A, duelId, 'BBBBB');
    await world.solve(B, duelId, 'AAAA');
    world.now = new Date(T0.getTime() + 24 * HOUR);
    expect(await world.settleOverdue()).toEqual({ settledCount: 1, failedCount: 0 });
    expect(await world.result(A, duelId)).toMatchObject({
      resolutionType: 'FORFEIT',
      outcome: 'WIN',
      lpDelta: 3,
      opponent: { answeredCount: 4, correctCount: 4 },
    });
    expect(world.membership(B)).toMatchObject({ lp: 0, losses: 1, correctCount: 4 });
    expect(world.ranked(A)).toEqual({ ...zero, wins: 1, forfeitWins: 1 });
    expect(world.ranked(B)).toEqual({ ...zero, losses: 1, forfeitLosses: 1 });
  });

  it('cancels without points when nobody finished or an account is lost', async () => {
    const world = await World.enrolled();
    const duelId = await world.matched(A, B);
    const other = await world.matched(C, D);
    await world.solve(A, duelId, 'AAA');
    world.store.healths.set(C, 'SUSPENDED');
    world.now = new Date(T0.getTime() + 24 * HOUR);
    await world.settleOverdue();
    expect(await world.result(A, duelId)).toMatchObject({
      status: 'CANCELLED',
      cancellationReason: 'BOTH_INCOMPLETE',
      outcome: null,
      lpDelta: 0,
      seasonId: null,
    });
    expect(world.read(`duels/${other}`)['cancellationReason']).toBe('ACCOUNT_SUSPENDED');
    expect(world.points()).toHaveLength(0);
    expect(world.membership(A)).toMatchObject({ lp: 0, correctCount: 0 });
    expect(world.ranked(A)).toEqual(zero);
    expect(world.notices(A)).toContain('Düello iptal edildi');
    // A suspension gives no result notice; the opponent sees the fixed state.
    expect(world.notices(D)).not.toContain('Düello iptal edildi');
    expect(world.read(`users/${A}`)['activeRankedDuelId']).toBeNull();
    // The study day of a locked answer stays.
    expect(world.read(`user_statistics/${A}`)['currentStreak']).toBe(1);
  });

  it('settles an overdue ranked slot before it refuses a new request', async () => {
    const world = await World.enrolled();
    const duelId = await world.matched();
    await world.solve(A, duelId, 'AAAAA');
    world.pass(24 * HOUR);
    expect(await world.join(A)).toMatchObject({ status: 'WAITING' });
    expect(world.read(`duels/${duelId}`)['status']).toBe('RESOLVED');
  });

  it('never accepts, rejects or withdraws a ranked duel', async () => {
    const world = await World.enrolled();
    const duelId = await world.matched();
    for (const call of [
      world.respond(A, duelId, 'ACCEPT'),
      world.respond(B, duelId, 'REJECT'),
      world.withdraw(A, duelId),
    ]) {
      await expect(call).rejects.toEqual(refuses('INVALID_STATE'));
    }
    await expect(world.state(C, duelId)).rejects.toEqual(refuses('ACCESS_DENIED'));
    // Three friendly duels stay possible next to it.
    await world.invite(A, B);
    await world.invite(A, C);
    await world.invite(A, D);
    expect(await world.lobby(A)).toMatchObject({
      friendlyUsedCount: 3,
      activeRanked: { duelId, type: 'RANKED' },
    });
  });

  it('finishes a matched duel in maintenance', async () => {
    const world = await World.enrolled();
    const duelId = await world.matched();
    world.change('app_config/mobile', { maintenanceEnabled: true });
    expect((await world.lobby(A)).activeRanked).toMatchObject({ canStartOrResume: true });
    await world.solve(A, duelId, 'AAAAA');
    await world.solve(B, duelId, 'BBBBB');
    expect(await world.result(A, duelId)).toMatchObject({ lpDelta: 3 });
  });

  it('leaves the league alone when a friendly duel ends (TC-LEAGUE-008)', async () => {
    const world = await World.enrolled();
    const { duelId } = await world.invite(A, B);
    await world.respond(B, duelId, 'ACCEPT');
    await world.solve(A, duelId, 'AAAAA');
    await world.solve(B, duelId, 'BBBBB');
    expect(await world.result(A, duelId)).toMatchObject({
      type: 'FRIENDLY',
      outcome: 'WIN',
      lpDelta: 0,
      seasonId: null,
    });
    expect(world.points()).toHaveLength(0);
    expect(world.membership(A)).toMatchObject({ lp: 0, wins: 0, correctCount: 0 });
    expect(world.ranked(A)).toEqual(zero);
  });
});

describe('week change', () => {
  const lateSunday = new Date(WEEK.endsAt.getTime() - HOUR);

  /** Two finished players whose verdict falls into the unopened new week. */
  async function awaited(): Promise<{ world: World; duelId: string }> {
    const world = await World.enrolled();
    world.now = lateSunday;
    const duelId = await world.matched();
    await world.solve(A, duelId, 'AAAAA');
    world.now = NEXT_WEEK.startsAt;
    await world.solve(B, duelId, 'AAAAB');
    return { world, duelId };
  }

  it('keeps the answers and waits, then scores the new week once (TC-010)', async () => {
    const { world, duelId } = await awaited();
    for (const uid of [A, B]) {
      expect(await world.state(uid, duelId)).toMatchObject({
        duelStatus: 'ACTIVE',
        ownStatus: 'COMPLETED',
        answeredCount: 5,
        opponentCompleted: true,
      });
      expect(world.read(`users/${uid}`)['activeRankedDuelId']).toBe(duelId);
    }
    expect(await world.sync(A, duelId)).toMatchObject({ duelStatus: 'ACTIVE' });
    expect(world.read(`user_statistics/${A}`)).toMatchObject({
      ranked: zero,
      distinctCorrectCount: 0,
    });
    // The old week is not closed yet, so nobody can enter the new one.
    expect(await world.settleAwaited()).toEqual({ settledCount: 1, failedCount: 0 });
    expect(world.points()).toHaveLength(0);
    expect(await world.closeWeek()).toMatchObject({ closedSeasonCount: 1, failedCount: 0 });
    await world.settleAwaited();
    expect(await world.result(A, duelId)).toMatchObject({
      lpDelta: 3,
      seasonId: NEXT_WEEK.seasonId,
    });
    expect(world.membership(A)).toMatchObject({ lp: 0, wins: 0 });
    expect(world.membership(A, NEXT_WEEK.seasonId)).toMatchObject({ lp: 3, wins: 1 });
    expect(world.membership(B, NEXT_WEEK.seasonId)).toMatchObject({ lp: 0, losses: 1 });
    expect(world.points()).toHaveLength(2);
    const after = structuredClone(world.store.documents);
    await world.settleAwaited();
    expect(world.store.documents).toEqual(after);
  });

  it('scores the old week until its very last moment (TC-LEAGUE-020)', async () => {
    const world = await World.enrolled();
    world.now = lateSunday;
    const duelId = await world.matched();
    await world.solve(A, duelId, 'AAAAA');
    world.now = new Date(WEEK.endsAt.getTime() - 5 * SECOND - 1);
    await world.solve(B, duelId, 'BBBBB');
    expect(world.now.getTime()).toBe(WEEK.endsAt.getTime() - 1);
    expect((await world.result(A, duelId)).seasonId).toBe(WEEK.seasonId);
    world.pass(1);
    await world.closeWeek();
    expect(world.membership(A)).toMatchObject({ lp: 3, finalRank: 1, nextTier: 'SULH' });
  });

  it('opens nothing after the deadline while the verdict waits', async () => {
    const world = await World.enrolled();
    world.now = lateSunday;
    const duelId = await world.matched();
    await world.solve(A, duelId, 'AAAAA');
    await world.solve(B, duelId, 'A');
    world.now = new Date(lateSunday.getTime() + 24 * HOUR);
    await expect(world.open(B, duelId, 1)).rejects.toEqual(refuses('INVALID_STATE'));
    await expect(world.submit(B, duelId, 1, 'A')).rejects.toEqual(refuses('INVALID_STATE'));
    expect(await world.state(B, duelId)).toMatchObject({
      duelStatus: 'ACTIVE',
      lobbyItem: { canStartOrResume: false },
    });
    // An unanswerable slot still counts as the running ranked duel.
    await expect(world.join(B)).rejects.toEqual(
      new OwnRankedDuelError('ACTIVE_RANKED_EXISTS', duelId),
    );
    await world.closeWeek();
    expect(await world.settleOverdue()).toEqual({ settledCount: 1, failedCount: 0 });
    expect(await world.result(B, duelId)).toMatchObject({
      resolutionType: 'FORFEIT',
      seasonId: NEXT_WEEK.seasonId,
    });
  });

  it('pauses the queue and keeps its place for the new week', async () => {
    const world = await World.enrolled();
    world.now = lateSunday;
    world.wait(A, lateSunday);
    world.wait(B, lateSunday);
    world.now = NEXT_WEEK.startsAt;
    expect((await world.matchQueue()).matchedCount).toBe(0);
    await world.closeWeek();
    world.change(`league_memberships/${membershipIdOf(A, WEEK.seasonId)}`, { nextTier: 'ASLIYE' });
    await world.enroll(A);
    await world.enroll(B);
    expect((await world.matchQueue()).matchedCount).toBe(0);
    expect(world.read(`match_queue/${A}`)).toMatchObject({
      leagueTier: 'ASLIYE',
      requestedAt: instantOf(lateSunday),
    });
    expect(world.read(`match_queue/${B}`)['leagueTier']).toBe('SULH');
  });
});

describe('stored proof', () => {
  async function finished(): Promise<{ world: World; duelId: string }> {
    const world = await World.enrolled();
    const duelId = await world.matched();
    await world.solve(A, duelId, 'AAAAA');
    await world.solve(B, duelId, 'BBBBB');
    return { world, duelId };
  }

  it('shows no result when an event is missing or contradicts it', async () => {
    const { world, duelId } = await finished();
    const path = `league_point_events/${key('league-point', duelId, B)}`;
    const valid = world.read(path);
    for (const change of [
      { delta: 3 },
      { outcome: 'WIN', delta: 3 },
      { correctCount: 1 },
      { seasonId: NEXT_WEEK.seasonId },
      { appliedAt: AT },
      { resolutionType: 'FORFEIT' },
      { userId: C },
    ]) {
      world.store.documents[path] = { ...valid, ...change };
      await expect(world.result(A, duelId)).rejects.toEqual(refuses('INTERNAL_ERROR'));
    }
    delete world.store.documents[path];
    await expect(world.result(A, duelId)).rejects.toEqual(refuses('INTERNAL_ERROR'));
    await expect(world.history(A)).rejects.toEqual(refuses('INTERNAL_ERROR'));
  });

  it('keeps the own points after the opponent was deleted (PDD-06 5.4)', async () => {
    const { world, duelId } = await finished();
    world.change(`duels/${duelId}`, {
      participantIds: [A],
      deletedParticipantCount: 1,
      winnerId: null,
    });
    const participant = `duel_participants/${participantIdOf(duelId, A)}`;
    const retainedResult = {
      outcome: 'WIN',
      resolutionType: 'NORMAL',
      lpDelta: 3,
      seasonId: WEEK.seasonId,
    };
    world.change(participant, { retainedResult });
    delete world.store.documents[`league_point_events/${key('league-point', duelId, B)}`];
    expect(await world.result(A, duelId)).toMatchObject({
      outcome: 'WIN',
      opponent: null,
      lpDelta: 3,
      seasonId: WEEK.seasonId,
    });
    expect((await world.history(A)).items).toMatchObject([
      { lpDelta: 3, opponent: { isDeleted: true, userId: null } },
    ]);
    for (const change of [{ lpDelta: 0 }, { seasonId: null }, { seasonId: '2026-01-05' }]) {
      world.change(participant, { retainedResult: { ...retainedResult, ...change } });
      await expect(world.result(A, duelId)).rejects.toEqual(refuses('INTERNAL_ERROR'));
    }
  });

  it('refuses a ranked duel with invitation fields or a wrong slot', async () => {
    const world = await World.enrolled();
    const duelId = await world.matched();
    const valid = world.read(`duels/${duelId}`);
    for (const change of [
      { initiatorId: A },
      { invitationExpiresAt: AT },
      { status: 'PENDING_ACCEPTANCE', acceptedAt: null, completionDeadlineAt: null },
      { type: 'OTHER' },
      { type: 'FRIENDLY' },
    ]) {
      world.store.documents[`duels/${duelId}`] = { ...valid, ...change };
      await expect(world.state(A, duelId)).rejects.toEqual(refuses('INTERNAL_ERROR'));
    }
    world.store.documents[`duels/${duelId}`] = valid;
    world.change(`users/${C}`, { activeRankedDuelId: duelId });
    await expect(world.lobby(C)).rejects.toEqual(refuses('INTERNAL_ERROR'));
    expect(groupIdOf('SULH', WEEK.seasonId)).toBe(world.membership(A)['groupId']);
  });
});
