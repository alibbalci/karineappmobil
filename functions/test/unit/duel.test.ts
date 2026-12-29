import { describe, expect, it } from 'vitest';

import type { RandomInt } from '../../src/core/contract/random-order.js';
import { instantOf } from '../../src/core/contract/stored-record.js';
import type { AppError } from '../../src/core/errors/app-error.js';
import { RateLimitedError } from '../../src/core/errors/app-error.js';
import { key } from '../../src/core/keys/key.js';
import { awardAchievements } from '../../src/features/achievements/application/award-achievements.js';
import {
  cancelDuelInvitation,
  createDuelInvitation,
  findDuelOpponent,
  respondToDuelInvitation,
} from '../../src/features/duel/application/duel-invitations.js';
import type { DuelContext } from '../../src/features/duel/application/duel-request.js';
import {
  openDuelQuestion,
  submitDuelAnswer,
  syncDuelState,
} from '../../src/features/duel/application/play-duel.js';
import {
  getDuelHistory,
  getDuelLobby,
  getDuelResult,
  getDuelReview,
  getDuelState,
} from '../../src/features/duel/application/read-duel.js';
import { settleOverdueDuels } from '../../src/features/duel/application/settle-overdue-duels.js';
import { answerIdOf, participantIdOf } from '../../src/features/duel/domain/duel-record.js';
import {
  parseCancelDuelInvitation,
  parseCreateDuelInvitation,
  parseFindDuelOpponent,
  parseGetDuelHistory,
  parseGetDuelLobby,
  parseGetDuelResult,
  parseGetDuelReview,
  parseGetDuelState,
  parseOpenDuelQuestion,
  parseRespondToDuelInvitation,
  parseSubmitDuelAnswer,
  parseSyncDuelState,
} from '../../src/features/duel/presentation/duel-requests.js';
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
  storedDuel,
} from '../fixtures/duel.js';
import type { Documents, Fields } from '../fixtures/home.js';
import { appConfig, progress, progressPath, questionIdOf, versionIdOf } from '../fixtures/home.js';
import { awardNoticePath, awardPath } from '../fixtures/profile.js';

const [A, B, C, D, E] = ['uid-a', 'uid-b', 'uid-c', 'uid-d', 'uid-e'] as const;
const USERS = [A, B, C, D, E];
const AT = instantOf(T0);
const SECOND = 1000;
const HOUR = 3_600_000;
const DAY_KEY = '2026-01-15';

const usernameOf = (uid: string) => profileInput(USERS.indexOf(uid as typeof A) + 1).username;
const refuses = (code: string) => expect.objectContaining({ code }) as AppError;
/** With this value Fisher-Yates keeps every item in its place. */
const keepOrder: RandomInt = (limit) => limit - 1;

/** The twelve calls of any user on one stored world, with a movable clock. */
class World {
  readonly store: MemoryDuelStore;
  readonly events: string[] = [];
  now = T0;
  randomInt: RandomInt = keepOrder;
  #operations = 0;
  #duels = 0;

  constructor(documents: Documents = {}) {
    this.store = new MemoryDuelStore({
      'app_config/mobile': appConfig(AT),
      ...duelCatalog(AT),
      ...(Object.assign(
        {},
        ...USERS.map((uid, index) => accountDocuments(uid, index + 1, AT)),
      ) as Documents),
      ...documents,
    });
  }

  read(path: string): Fields {
    return this.store.documents[path] ?? {};
  }

  change(path: string, fields: Fields): void {
    this.store.documents[path] = { ...this.read(path), ...fields };
  }

  /** Moves the clock. */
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
      randomInt: this.randomInt,
      newDuelId: () => duelUuid(++this.#duels),
      reportEvent: (eventCode) => this.events.push(eventCode),
    };
  }

  #request(payload: unknown, operationId: string | null = null) {
    return {
      contractVersion: 1,
      operationId,
      client: { platform: 'IOS', buildNumber: 1 },
      payload,
    };
  }

  find(uid: string, username: string) {
    return findDuelOpponent(this.contextOf(uid), () =>
      parseFindDuelOpponent(this.#request({ username })),
    );
  }

  invite(
    uid: string,
    opponent: string,
    courseId = DUEL_COURSE,
    operation = this.nextOperation(),
    overrides: Fields = {},
  ) {
    const payload = {
      opponentUserId: opponent,
      opponentUsername: usernameOf(opponent),
      courseId,
      ...overrides,
    };
    return createDuelInvitation(this.contextOf(uid), () =>
      parseCreateDuelInvitation(this.#request(payload, operation)),
    );
  }

  respond(
    uid: string,
    duelId: string,
    decision: 'ACCEPT' | 'REJECT' = 'ACCEPT',
    operation = this.nextOperation(),
  ) {
    return respondToDuelInvitation(this.contextOf(uid), () =>
      parseRespondToDuelInvitation(this.#request({ duelId, decision }, operation)),
    );
  }

  cancel(uid: string, duelId: string) {
    return cancelDuelInvitation(this.contextOf(uid), () =>
      parseCancelDuelInvitation(this.#request({ duelId }, this.nextOperation())),
    );
  }

  open(uid: string, duelId: string, index: number, operation = this.nextOperation()) {
    return openDuelQuestion(this.contextOf(uid), () =>
      parseOpenDuelQuestion(this.#request({ duelId, expectedQuestionIndex: index }, operation)),
    );
  }

  submit(
    uid: string,
    duelId: string,
    questionIndex: number,
    selectedOptionKey: string,
    operation = this.nextOperation(),
  ) {
    const refs = this.read(`duels/${duelId}`)['questionRefs'] as Fields[];
    const payload = { duelId, questionIndex, ...refs[questionIndex], selectedOptionKey };
    return submitDuelAnswer(this.contextOf(uid), () =>
      parseSubmitDuelAnswer(this.#request(payload, operation)),
    );
  }

  sync(uid: string, duelId: string, operation = this.nextOperation()) {
    return syncDuelState(this.contextOf(uid), () =>
      parseSyncDuelState(this.#request({ duelId }, operation)),
    );
  }

  state(uid: string, duelId: string) {
    return getDuelState(this.contextOf(uid), () => parseGetDuelState(this.#request({ duelId })));
  }

  lobby(uid: string, incomingCursor: string | null = null) {
    return getDuelLobby(this.contextOf(uid), () =>
      parseGetDuelLobby(this.#request({ incomingCursor })),
    );
  }

  result(uid: string, duelId: string) {
    return getDuelResult(this.contextOf(uid), () => parseGetDuelResult(this.#request({ duelId })));
  }

  review(uid: string, duelId: string) {
    return getDuelReview(this.contextOf(uid), () => parseGetDuelReview(this.#request({ duelId })));
  }

  history(uid: string, cursor: string | null = null) {
    return getDuelHistory(this.contextOf(uid), () =>
      parseGetDuelHistory(this.#request({ cursor })),
    );
  }

  work() {
    return settleOverdueDuels({ ...this.contextOf(A), enrollMember: () => Promise.resolve() });
  }

  /** Opens and answers questions in turn, one second for each. */
  async solve(uid: string, duelId: string, choices: string, first = 0): Promise<void> {
    for (const [offset, choice] of [...choices].entries()) {
      await this.open(uid, duelId, first + offset);
      this.pass(SECOND);
      await this.submit(uid, duelId, first + offset, choice);
    }
  }

  /** An accepted duel between two users. */
  async accepted(sender: string = A, recipient: string = B): Promise<string> {
    const { duelId } = await this.invite(sender, recipient);
    await this.respond(recipient, duelId);
    return duelId;
  }

  slots(uid: string): unknown {
    return this.read(`users/${uid}`)['activeFriendlyDuelIds'];
  }

  statistics(uid: string): Fields {
    return this.read(`user_statistics/${uid}`);
  }

  notices(uid: string): unknown[] {
    return this.store
      .list('notifications')
      .filter(({ fields }) => fields['userId'] === uid)
      .map(({ fields }) => fields['type']);
  }

  answerCount(): number {
    return this.store.list('duel_answers').length;
  }
}

const zeroDuels = { wins: 0, draws: 0, losses: 0, forfeitWins: 0, forfeitLosses: 0 };
/** The numbers of the questions a stored duel uses, in its order. */
function numbersOf(world: World, duelId: string, courseId: string): number[] {
  const refs = world.read(`duels/${duelId}`)['questionRefs'] as { questionId: string }[];
  const all = Array.from({ length: 8 }, (_, index) => questionIdOf(courseId, index + 1));
  return refs.map(({ questionId }) => all.indexOf(questionId) + 1);
}

describe('opponent search', () => {
  it('shows only the public profile of an exact username', async () => {
    const world = new World();
    expect(await world.find(A, usernameOf(B))).toEqual({
      userId: B,
      username: usernameOf(B),
      avatarPath: null,
      leagueTier: 'SULH',
      title: 'STAJYER',
    });
    for (const username of ['ab', 'Karine_Test_002', 'karine-test', ' karine_test_002']) {
      await expect(world.find(A, username)).rejects.toEqual(refuses('INVALID_INPUT'));
    }
  });

  it('gives one answer for self, unknown and unusable accounts', async () => {
    const world = new World();
    world.store.healths.set(C, 'SUSPENDED').set(D, 'INELIGIBLE').set(E, 'DELETED');
    for (const username of [usernameOf(A), 'nobody_here', ...[C, D, E].map(usernameOf)]) {
      await expect(world.find(A, username)).rejects.toEqual(refuses('OPPONENT_UNAVAILABLE'));
    }
    expect(world.read(`users/${A}`)['abuseWindows']).toEqual({
      opponentLookup: { windowStartSec: T0_SEC, count: 5 },
    });
  });

  it('allows twenty searches in a fixed minute, failed ones included', async () => {
    const world = new World();
    world.now = new Date(T0.getTime() + 59_999);
    for (let count = 0; count < 20; count += 1) {
      await world.find(A, count % 2 === 0 ? usernameOf(B) : 'nobody_here').catch(() => null);
    }
    await expect(world.find(A, usernameOf(B))).rejects.toEqual(new RateLimitedError(1));
    await expect(world.find(A, 'x')).rejects.toEqual(refuses('INVALID_INPUT'));
    expect(new RateLimitedError(7).toDetails(null)).toMatchObject({
      appCode: 'RATE_LIMITED',
      retryAfterSeconds: 7,
    });
    world.pass(1);
    expect(await world.find(A, usernameOf(B))).toMatchObject({ userId: B });
  });
});

describe('invitation', () => {
  it('creates the duel, both players, the slot, the notice and the operation', async () => {
    const world = new World();
    const operation = world.nextOperation();
    const item = await world.invite(A, B, DUEL_COURSE, operation);
    const duelId = duelUuid(1);
    expect(item).toEqual({
      duelId,
      type: 'FRIENDLY',
      courseId: DUEL_COURSE,
      status: 'PENDING_ACCEPTANCE',
      invitationDirection: 'OUTGOING',
      opponent: {
        userId: B,
        username: usernameOf(B),
        avatarPath: null,
        leagueTier: 'SULH',
        title: 'STAJYER',
      },
      ownProgress: 'NOT_STARTED',
      opponentCompleted: false,
      invitationExpiresAt: '2026-01-16T09:00:00.000Z',
      completionDeadlineAt: null,
      cancellationReason: null,
      canStartOrResume: true,
      canAccept: false,
      canReject: false,
      canCancelInvitation: true,
    });
    const expected = storedDuel(duelId, [A, B], AT, instantOf(new Date(T0.getTime() + 24 * HOUR)));
    for (const [path, fields] of Object.entries(expected)) {
      expect(world.read(path)).toEqual(fields);
    }
    expect([world.slots(A), world.slots(B)]).toEqual([[duelId], []]);
    const eventId = key('notification-event', 'DUEL_INVITE', duelId);
    expect(world.read(`notifications/${key('notification', B, eventId)}`)).toEqual({
      userId: B,
      eventId,
      type: 'DUEL_INVITE',
      title: 'Yeni düello daveti',
      body: `${usernameOf(A)} seni arkadaş düellosuna davet etti.`,
      targetType: 'DUEL',
      targetId: duelId,
      readAt: null,
      createdAt: AT,
      expiresAt: instantOf(new Date(T0.getTime() + 90 * 24 * HOUR)),
    });
    expect(world.read(`api_operations/${key('api-operation', A, operation)}`)).toMatchObject({
      functionName: 'createDuelInvitation',
      resourceType: 'DUEL',
      resourceId: duelId,
      resultMeta: {},
    });
  });

  it('repeats an operation without a second duel, notice or use', async () => {
    const world = new World();
    const operation = world.nextOperation();
    const item = await world.invite(A, B, DUEL_COURSE, operation);
    const before = structuredClone(world.store.documents);
    expect(await world.invite(A, B, DUEL_COURSE, operation)).toEqual(item);
    expect(world.store.documents).toEqual(before);
    await expect(world.invite(A, C, DUEL_COURSE, operation)).rejects.toEqual(
      refuses('OPERATION_ID_REUSED'),
    );
    await expect(world.sync(A, item.duelId, operation)).rejects.toEqual(
      refuses('OPERATION_ID_REUSED'),
    );
  });

  it('checks the current owner of the username and the account', async () => {
    const world = new World();
    world.store.healths.set(D, 'SUSPENDED');
    const attempts = [
      world.invite(A, A),
      world.invite(A, D),
      world.invite(A, B, DUEL_COURSE, world.nextOperation(), { opponentUsername: usernameOf(C) }),
      world.invite(A, B, DUEL_COURSE, world.nextOperation(), { opponentUsername: 'nobody_here' }),
    ];
    for (const attempt of attempts) {
      await expect(attempt).rejects.toEqual(refuses('OPPONENT_UNAVAILABLE'));
    }
    await expect(world.invite(A, B, 'no-such-course')).rejects.toEqual(
      refuses('RESOURCE_NOT_FOUND'),
    );
    expect(world.store.list('duels')).toEqual([]);
  });

  it('allows one running duel for a pair, in either direction', async () => {
    const world = new World();
    const { duelId } = await world.invite(A, B);
    for (const [from, to] of [
      [A, B],
      [B, A],
    ] as const) {
      await expect(world.invite(from, to)).rejects.toEqual(refuses('DUPLICATE_DUEL'));
    }
    await world.respond(B, duelId);
    await expect(world.invite(B, A)).rejects.toEqual(refuses('DUPLICATE_DUEL'));
  });

  it('limits three own slots; an unanswered invitation costs its receiver none', async () => {
    const world = new World();
    const duelIds: string[] = [];
    for (const sender of [B, C, D]) {
      duelIds.push((await world.invite(sender, A)).duelId);
    }
    expect((await world.lobby(A)).friendlyUsedCount).toBe(0);
    for (const recipient of [B, C, D]) {
      if (recipient !== B) {
        await expect(world.invite(A, recipient)).rejects.toEqual(refuses('DUPLICATE_DUEL'));
      }
    }
    const fourth = (await world.invite(E, A)).duelId;
    for (const duelId of duelIds) {
      await world.respond(A, duelId);
    }
    const lobby = await world.lobby(A);
    expect(lobby.friendlyUsedCount).toBe(3);
    expect(lobby.incomingInvites).toMatchObject([{ duelId: fourth, canAccept: false }]);
    await expect(world.respond(A, fourth)).rejects.toEqual(refuses('FRIENDLY_LIMIT_REACHED'));
    expect(world.read(`duels/${fourth}`)['status']).toBe('PENDING_ACCEPTANCE');
    await world.respond(A, fourth, 'REJECT');
    await expect(world.invite(A, E)).rejects.toEqual(refuses('FRIENDLY_LIMIT_REACHED'));
  });

  it('settles overdue slots before it refuses a new invitation', async () => {
    const world = new World();
    for (const recipient of [B, C, D]) {
      await world.invite(A, recipient);
    }
    await expect(world.invite(A, E)).rejects.toEqual(refuses('FRIENDLY_LIMIT_REACHED'));
    world.pass(24 * HOUR);
    const item = await world.invite(A, B);
    expect(world.slots(A)).toEqual([item.duelId]);
    expect(world.store.list('duels').map(({ fields }) => fields['cancellationReason'])).toEqual([
      'INVITE_EXPIRED',
      'INVITE_EXPIRED',
      'INVITE_EXPIRED',
      null,
    ]);
  });

  it('refuses a broken slot pointer instead of dropping it', async () => {
    const world = new World();
    world.change(`users/${A}`, { activeFriendlyDuelIds: [duelUuid(9)] });
    await expect(world.invite(A, B)).rejects.toEqual(refuses('INTERNAL_ERROR'));
    expect(world.slots(A)).toEqual([duelUuid(9)]);
  });

  it('counts ten new invitations in a fixed hour', async () => {
    const world = new World();
    for (let count = 0; count < 10; count += 1) {
      const { duelId } = await world.invite(A, B);
      await world.cancel(A, duelId);
    }
    world.pass(10 * SECOND);
    await expect(world.invite(A, B)).rejects.toEqual(new RateLimitedError(3590));
    await world.find(A, usernameOf(B));
    expect(world.read(`users/${A}`)['abuseWindows']).toEqual({
      duelInvite: { windowStartSec: T0_SEC, count: 10 },
      opponentLookup: { windowStartSec: T0_SEC, count: 1 },
    });
    world.pass(HOUR);
    expect(await world.invite(A, B)).toMatchObject({ status: 'PENDING_ACCEPTANCE' });
  });
});

describe('question choice', () => {
  it('needs five usable questions of the chosen course', async () => {
    const world = new World();
    await expect(world.invite(A, B, SMALL_COURSE)).rejects.toEqual(refuses('NO_DUEL_QUESTIONS'));
    world.change(`question_solutions/${versionIdOf(DUEL_COURSE, 3)}`, { correctOptionKey: 'F' });
    await expect(world.invite(A, B)).rejects.toEqual(refuses('NO_DUEL_QUESTIONS'));
    expect(world.events).toEqual(['DUEL_CANDIDATE_INVALID']);
    expect(world.read(`users/${A}`)['abuseWindows']).toEqual({});
  });

  it('prefers what neither, then what one of them answered in any mode', async () => {
    const world = new World({
      ...answered(A, 1, AT),
      ...answered(B, 2, AT, true),
      ...answered(A, 3, AT, true),
      ...answered(A, 4, AT),
      ...answered(B, 4, AT),
      ...answered(A, 5, AT),
      ...answered(B, 5, AT),
    });
    const { duelId } = await world.invite(A, B, LARGE_COURSE);
    // Three are new to both; two of the three that one of them knows follow.
    expect(numbersOf(world, duelId, LARGE_COURSE).slice(0, 3)).toEqual([6, 7, 8]);
    expect(numbersOf(world, duelId, LARGE_COURSE).slice(3)).toEqual([1, 2]);
  });

  it('mixes the final order and keeps it equal for both players', async () => {
    const world = new World();
    world.randomInt = () => 0;
    const duelId = await world.accepted();
    const order = numbersOf(world, duelId, DUEL_COURSE);
    expect([...order].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(order).not.toEqual([1, 2, 3, 4, 5]);
    const [first, second] = [await world.open(A, duelId, 0), await world.open(B, duelId, 0)];
    expect(first.currentQuestion).toEqual(second.currentQuestion);
    expect(first.currentQuestion?.options.map((option) => option.key).join('')).toBe('ABCDE');
  });
});

describe('answering an invitation', () => {
  it('starts the shared 24 hours with the acceptance and keeps the sender going', async () => {
    const world = new World();
    const { duelId } = await world.invite(A, B);
    await world.open(A, duelId, 0);
    world.pass(10 * SECOND);
    const operation = world.nextOperation();
    const item = await world.respond(B, duelId, 'ACCEPT', operation);
    expect(item).toMatchObject({
      status: 'ACTIVE',
      invitationDirection: 'INCOMING',
      completionDeadlineAt: '2026-01-16T09:00:10.000Z',
      canStartOrResume: true,
      canAccept: false,
      canReject: false,
    });
    expect([world.slots(A), world.slots(B)]).toEqual([[duelId], [duelId]]);
    expect(await world.state(A, duelId)).toMatchObject({
      questionPhase: 'QUESTION_OPEN',
      questionDeadlineAt: '2026-01-15T09:00:30.000Z',
    });
    world.pass(SECOND);
    expect(await world.respond(B, duelId, 'ACCEPT', operation)).toEqual(item);
    expect(world.notices(A)).toEqual(['DUEL_INVITE_ACCEPTED']);
    await expect(world.respond(B, duelId)).rejects.toEqual(refuses('INVALID_STATE'));
    await expect(world.cancel(A, duelId)).rejects.toEqual(refuses('INVALID_STATE'));
  });

  it('lets only the receiver answer and only the sender withdraw', async () => {
    const world = new World();
    const { duelId } = await world.invite(A, B);
    for (const attempt of [world.respond(A, duelId), world.cancel(B, duelId)]) {
      await expect(attempt).rejects.toEqual(refuses('ACCESS_DENIED'));
    }
    expect(world.read(`duels/${duelId}`)['status']).toBe('PENDING_ACCEPTANCE');
  });

  it.each([
    ['a rejection', 'INVITE_REJECTED', ['DUEL_INVITE_REJECTED'], ['DUEL_INVITE']],
    ['a withdrawal', 'INVITE_WITHDRAWN', [], ['DUEL_INVITE', 'DUEL_RESULT']],
  ])('ends the duel without a score after %s', async (_name, reason, sent, received) => {
    const world = new World();
    const { duelId } = await world.invite(A, B);
    await world.solve(A, duelId, 'A');
    const item =
      reason === 'INVITE_REJECTED'
        ? await world.respond(B, duelId, 'REJECT')
        : await world.cancel(A, duelId);
    expect(item).toMatchObject({
      status: 'CANCELLED',
      cancellationReason: reason,
      canStartOrResume: false,
      canAccept: false,
      canReject: false,
      canCancelInvitation: false,
    });
    expect(world.slots(A)).toEqual([]);
    expect([world.notices(A), world.notices(B)]).toEqual([sent, received]);
    expect(world.statistics(A)['friendly']).toEqual(zeroDuels);
    expect(await world.result(A, duelId)).toEqual({
      duelId,
      type: 'FRIENDLY',
      status: 'CANCELLED',
      resolutionType: null,
      outcome: null,
      own: null,
      opponent: null,
      lpDelta: 0,
      seasonId: null,
      resolvedAt: world.now.toISOString(),
      canReview: false,
      cancellationReason: reason,
    });
    await expect(world.review(A, duelId)).rejects.toEqual(refuses('INVALID_STATE'));
    await expect(world.open(A, duelId, 1)).rejects.toEqual(refuses('INVALID_STATE'));
  });

  it('is too late at the exact expiry, even for a sender who finished', async () => {
    const world = new World();
    const { duelId } = await world.invite(A, B);
    await world.solve(A, duelId, 'AAAAA');
    world.now = new Date(T0.getTime() + 24 * HOUR - 1);
    expect((await world.lobby(B)).incomingInvites).toHaveLength(1);
    world.pass(1);
    expect((await world.lobby(B)).incomingInvites).toEqual([]);
    await expect(world.respond(B, duelId)).rejects.toEqual(refuses('INVITATION_EXPIRED'));
    // The refusal still stored the end of the invitation.
    expect(world.read(`duels/${duelId}`)).toMatchObject({
      status: 'CANCELLED',
      cancellationReason: 'INVITE_EXPIRED',
    });
    expect(world.slots(A)).toEqual([]);
    expect(world.statistics(A)).toMatchObject({ friendly: zeroDuels, distinctCorrectCount: 0 });
  });
});

describe('playing', () => {
  it('lets the sender, but not the receiver, play before the acceptance', async () => {
    const world = new World();
    const { duelId } = await world.invite(A, B);
    await expect(world.open(B, duelId, 0)).rejects.toEqual(refuses('INVALID_STATE'));
    const operation = world.nextOperation();
    const opened = await world.open(A, duelId, 0, operation);
    expect(opened).toMatchObject({
      duelStatus: 'PENDING_ACCEPTANCE',
      ownStatus: 'IN_PROGRESS',
      questionPhase: 'QUESTION_OPEN',
      currentIndex: 0,
      answeredCount: 0,
      totalQuestions: 5,
      questionStartedAt: '2026-01-15T09:00:00.000Z',
      questionDeadlineAt: '2026-01-15T09:00:30.000Z',
      currentQuestion: { questionId: questionIdOf(DUEL_COURSE, 1) },
    });
    world.pass(5 * SECOND);
    expect(await world.open(A, duelId, 0, operation)).toEqual(opened);
    expect(await world.open(A, duelId, 0)).toEqual(opened);
    await expect(world.open(A, duelId, 1)).rejects.toEqual(refuses('INVALID_STATE'));
    expect(Object.keys(opened.currentQuestion ?? {}).sort()).toEqual(
      ['options', 'questionId', 'stem', 'versionId'].sort(),
    );
  });

  it('locks the first choice and says nothing about it being right', async () => {
    const world = new World();
    const duelId = await world.accepted();
    await expect(world.submit(A, duelId, 0, 'A')).rejects.toEqual(refuses('INVALID_STATE'));
    await world.open(A, duelId, 0);
    world.pass(30 * SECOND - 1);
    const operation = world.nextOperation();
    const locked = await world.submit(A, duelId, 0, 'A', operation);
    expect(locked).toEqual({
      duelId,
      questionIndex: 0,
      locked: true,
      selectedOptionKey: 'A',
      answeredCount: 1,
      ownStatus: 'IN_PROGRESS',
      nextQuestionIndex: 1,
    });
    expect(world.read(`duel_answers/${answerIdOf(duelId, A, 0)}`)).toEqual({
      duelId,
      userId: A,
      questionId: questionIdOf(DUEL_COURSE, 1),
      versionId: versionIdOf(DUEL_COURSE, 1),
      questionIndex: 0,
      selectedOptionKey: 'A',
      result: 'CORRECT',
      questionStartedAt: AT,
      questionDeadlineAt: instantOf(new Date(T0.getTime() + 30 * SECOND)),
      lockedAt: instantOf(world.now),
    });
    expect(await world.submit(A, duelId, 0, 'A', operation)).toEqual(locked);
    expect(await world.submit(A, duelId, 0, 'A')).toEqual(locked);
    await expect(world.submit(A, duelId, 0, 'B')).rejects.toEqual(refuses('ANSWER_ALREADY_LOCKED'));
    expect(world.answerCount()).toBe(1);
    expect(world.read(`user_statistics/${A}`)).toMatchObject({ currentStreak: 1 });
    const state = await world.state(A, duelId);
    expect(state).toMatchObject({
      questionPhase: 'BETWEEN_QUESTIONS',
      currentIndex: 1,
      currentQuestion: null,
      questionStartedAt: null,
    });
    // Waiting between questions costs nothing until the next one opens.
    world.pass(HOUR);
    expect((await world.open(A, duelId, 1)).questionStartedAt).toBe(world.now.toISOString());
  });

  it('never shows the opponent score or place', async () => {
    const world = new World();
    const duelId = await world.accepted();
    await world.solve(B, duelId, 'AAB');
    const seen = JSON.stringify([
      await world.state(A, duelId),
      await world.lobby(A),
      await world.open(A, duelId, 0),
      await world.submit(A, duelId, 0, 'C'),
    ]);
    for (const secret of ['correct', 'wrong', 'blank', 'explanation', 'questionRefs', 'result']) {
      expect(seen.toLowerCase()).not.toContain(secret.toLowerCase());
    }
    expect(await world.state(A, duelId)).toMatchObject({ opponentCompleted: false });
  });

  it('refuses a choice at the exact deadline and stores a blank one', async () => {
    const world = new World();
    const duelId = await world.accepted();
    await world.open(A, duelId, 0);
    world.pass(30 * SECOND);
    expect(await world.state(A, duelId)).toMatchObject({
      questionPhase: 'QUESTION_EXPIRED',
      currentQuestion: null,
      questionDeadlineAt: '2026-01-15T09:00:30.000Z',
    });
    await expect(world.submit(A, duelId, 0, 'A')).rejects.toEqual(refuses('QUESTION_TIME_EXPIRED'));
    expect(world.read(`duel_answers/${answerIdOf(duelId, A, 0)}`)).toMatchObject({
      selectedOptionKey: null,
      result: 'BLANK',
      lockedAt: instantOf(new Date(T0.getTime() + 30 * SECOND)),
    });
    world.pass(HOUR);
    await expect(world.submit(A, duelId, 0, 'A')).rejects.toEqual(refuses('QUESTION_TIME_EXPIRED'));
    // Only the opened question timed out; a blank is no study activity.
    expect(world.answerCount()).toBe(1);
    expect(world.statistics(A)).toMatchObject({ currentStreak: 0, lastActivityDayKey: null });
    expect(await world.state(A, duelId)).toMatchObject({ currentIndex: 1, answeredCount: 1 });
  });

  it('never opens a question beyond the duel deadline', async () => {
    const world = new World();
    const duelId = await world.accepted();
    world.now = new Date(T0.getTime() + 24 * HOUR - 12 * SECOND);
    expect((await world.open(A, duelId, 0)).questionDeadlineAt).toBe('2026-01-16T09:00:00.000Z');
  });

  it('counts a study day once and continues the streak of both modes', async () => {
    const world = new World();
    world.change(`user_statistics/${A}`, { currentStreak: 4, lastActivityDayKey: '2026-01-14' });
    world.change(`users/${A}/daily_activity/${DAY_KEY}`, {
      practiceAnsweredCount: 2,
      duelAnsweredCount: 0,
      firstActivityAt: AT,
      updatedAt: AT,
    });
    const duelId = await world.accepted();
    await world.solve(A, duelId, 'AB');
    expect(world.statistics(A)).toMatchObject({ currentStreak: 5, lastActivityDayKey: DAY_KEY });
    expect(world.read(`users/${A}/daily_activity/${DAY_KEY}`)).toMatchObject({
      practiceAnsweredCount: 2,
      duelAnsweredCount: 2,
    });
  });
});

describe('verdict', () => {
  it('compares correct answers once both finished, without waiting', async () => {
    const world = new World();
    const { duelId } = await world.invite(A, B);
    world.change(progressPath(A, DUEL_COURSE, 1), {
      ...progress(1, AT),
      hasCorrectPractice: true,
    });
    await world.solve(A, duelId, 'AAAAB');
    await world.respond(B, duelId);
    await expect(world.result(A, duelId)).rejects.toEqual(refuses('RESULT_NOT_READY'));
    await expect(world.review(A, duelId)).rejects.toEqual(refuses('RESULT_NOT_READY'));
    expect(await world.state(A, duelId)).toMatchObject({
      ownStatus: 'COMPLETED',
      questionPhase: null,
      currentIndex: 4,
      lobbyItem: { canStartOrResume: false },
    });
    await world.solve(B, duelId, 'AABBB');
    expect(world.read(`duels/${duelId}`)).toMatchObject({
      status: 'RESOLVED',
      resolutionType: 'NORMAL',
      winnerId: A,
      resolvedAt: instantOf(world.now),
    });
    expect(await world.result(A, duelId)).toEqual({
      duelId,
      type: 'FRIENDLY',
      status: 'RESOLVED',
      resolutionType: 'NORMAL',
      outcome: 'WIN',
      own: { answeredCount: 5, correctCount: 4, wrongCount: 1, blankCount: 0 },
      opponent: { answeredCount: 5, correctCount: 2, wrongCount: 3, blankCount: 0 },
      lpDelta: 0,
      seasonId: null,
      resolvedAt: world.now.toISOString(),
      canReview: true,
      cancellationReason: null,
    });
    expect(await world.result(B, duelId)).toMatchObject({ outcome: 'LOSS' });
    expect(world.statistics(A)).toMatchObject({
      friendly: { ...zeroDuels, wins: 1 },
      ranked: zeroDuels,
      practice: { correctCount: 0 },
      // Question 1 was already known from practice.
      distinctCorrectCount: 3,
    });
    expect(world.statistics(B)).toMatchObject({
      friendly: { ...zeroDuels, losses: 1 },
      distinctCorrectCount: 2,
    });
    expect(world.read(progressPath(A, DUEL_COURSE, 1))).toMatchObject({
      practiceAnsweredCount: 1,
      duelAnsweredCount: 1,
      hasCorrectDuel: true,
    });
    expect(world.read(progressPath(A, DUEL_COURSE, 5))).toMatchObject({
      practiceAnsweredCount: 0,
      lastPracticeAnsweredAt: null,
      duelAnsweredCount: 1,
      hasCorrectPractice: false,
      hasCorrectDuel: false,
    });
    expect([world.slots(A), world.slots(B)]).toEqual([[], []]);
    expect(world.notices(A)).toEqual(['DUEL_INVITE_ACCEPTED', 'DUEL_RESULT']);
    expect(world.notices(B)).toEqual(['DUEL_INVITE', 'DUEL_RESULT']);
    expect(world.store.list('league_point_events')).toEqual([]);
  });

  it('gives a draw for equal correct answers', async () => {
    const world = new World();
    const duelId = await world.accepted();
    await world.solve(A, duelId, 'AAABB');
    await world.solve(B, duelId, 'BBAAA');
    for (const uid of [A, B]) {
      expect(await world.result(uid, duelId)).toMatchObject({ outcome: 'DRAW' });
      expect(world.statistics(uid)['friendly']).toEqual({ ...zeroDuels, draws: 1 });
    }
  });

  it('gives a forfeit to the only player who finished, whatever the score', async () => {
    const world = new World();
    const duelId = await world.accepted();
    await world.solve(A, duelId, 'BBBBB');
    await world.solve(B, duelId, 'AAA');
    world.now = new Date(T0.getTime() + 24 * HOUR);
    expect(await world.sync(B, duelId)).toMatchObject({ duelStatus: 'RESOLVED', lobbyItem: null });
    expect(await world.result(B, duelId)).toMatchObject({
      resolutionType: 'FORFEIT',
      outcome: 'LOSS',
      own: { answeredCount: 3, correctCount: 3, wrongCount: 0, blankCount: 0 },
    });
    expect(world.statistics(A)['friendly']).toEqual({ ...zeroDuels, wins: 1, forfeitWins: 1 });
    expect(world.statistics(B)['friendly']).toEqual({ ...zeroDuels, losses: 1, forfeitLosses: 1 });
    expect((await world.review(B, duelId)).answers).toHaveLength(3);
  });

  it('cancels when nobody finished, but keeps the study day', async () => {
    const world = new World();
    const duelId = await world.accepted();
    await world.solve(A, duelId, 'AAAA');
    world.pass(25 * HOUR);
    expect(await world.work()).toEqual({ settledCount: 1, failedCount: 0 });
    expect(await world.result(A, duelId)).toMatchObject({ cancellationReason: 'BOTH_INCOMPLETE' });
    expect(world.statistics(A)).toMatchObject({
      friendly: zeroDuels,
      distinctCorrectCount: 0,
      currentStreak: 1,
    });
    expect(world.read(progressPath(A, DUEL_COURSE, 1))).toEqual({});
    expect(world.read(`users/${A}/daily_activity/${DAY_KEY}`)['duelAnsweredCount']).toBe(4);
  });

  it('counts a fifth question that times out at the cutoff as finished', async () => {
    const world = new World();
    const duelId = await world.accepted();
    await world.solve(A, duelId, 'AAAA');
    await world.solve(B, duelId, 'AAABB');
    world.now = new Date(T0.getTime() + 24 * HOUR - 5 * SECOND);
    await world.open(A, duelId, 4);
    world.pass(HOUR);
    await world.work();
    expect(await world.result(A, duelId)).toMatchObject({
      resolutionType: 'NORMAL',
      outcome: 'WIN',
      own: { answeredCount: 5, correctCount: 4, wrongCount: 0, blankCount: 1 },
    });
    expect(world.read(`duel_participants/${participantIdOf(duelId, A)}`)['completedAt']).toEqual(
      instantOf(new Date(T0.getTime() + 24 * HOUR)),
    );
  });

  // TC-ACH-004, TC-ACH-005
  it('awards correct answers only with the verdict', async () => {
    const world = new World();
    world.change(`user_statistics/${A}`, { distinctCorrectCount: 99 });
    const duelId = await world.accepted();
    await world.solve(A, duelId, 'AAAAA');
    expect(world.statistics(A)).toMatchObject({ distinctCorrectCount: 99, currentStreak: 1 });
    expect(world.store.list('user_badges')).toEqual([]);
    expect(world.read(`public_profiles/${A}`)['title']).toBe('STAJYER');
    // The opponent leaves; the own five of five still count.
    world.pass(24 * HOUR);
    await world.work();
    expect(world.read(awardPath(A, 'PRECEDENT'))['sourceEventId']).toBe(duelId);
    expect(world.store.documents).toHaveProperty([awardPath(A, 'LAW_SCHOLAR')]);
    expect(world.read(`public_profiles/${A}`)['title']).toBe('AVUKAT');
    expect(world.store.documents).toHaveProperty([awardNoticePath(A, 'BADGE_EARNED', 'PRECEDENT')]);
    expect(world.store.list('user_badges')).toHaveLength(2);
  });

  it('gives the week badge for a choice of the seventh day, even if cancelled later', async () => {
    const world = new World();
    const streak = { currentStreak: 6, lastActivityDayKey: '2026-01-14' };
    world.change(`user_statistics/${A}`, streak);
    const duelId = await world.accepted();
    await world.solve(A, duelId, 'A');
    expect(world.store.documents).toHaveProperty([awardPath(A, 'CONSISTENT_LAWYER')]);
    world.pass(24 * HOUR);
    await world.work();
    expect(world.read(`duels/${duelId}`)['status']).toBe('CANCELLED');
    expect(world.statistics(A)).toMatchObject({ distinctCorrectCount: 0, currentStreak: 7 });
    expect(world.store.list('user_badges')).toHaveLength(1);
  });

  it('settles only once, however often the worker runs', async () => {
    const world = new World();
    const duelId = await world.accepted();
    await world.solve(A, duelId, 'AAAAA');
    await world.open(B, duelId, 0);
    world.pass(30 * SECOND);
    await world.work();
    expect(world.answerCount()).toBe(6);
    world.pass(24 * HOUR);
    await world.work();
    const settled = structuredClone(world.store.documents);
    world.pass(HOUR);
    expect(await world.work()).toEqual({ settledCount: 0, failedCount: 0 });
    await world.sync(A, duelId);
    const after = Object.fromEntries(
      Object.entries(world.store.documents).filter(([path]) => !path.startsWith('api_operations/')),
    );
    expect(settled).toMatchObject(after);
    expect(world.notices(A).filter((type) => type === 'DUEL_RESULT')).toHaveLength(1);
  });

  it('keeps a broken duel from stopping the worker', async () => {
    const world = new World();
    const broken = await world.accepted();
    const healthy = await world.accepted(C, D);
    delete world.store.documents[`duel_participants/${participantIdOf(broken, A)}`];
    world.pass(25 * HOUR);
    expect(await world.work()).toEqual({ settledCount: 1, failedCount: 1 });
    expect(world.read(`duels/${broken}`)['status']).toBe('ACTIVE');
    expect(world.read(`duels/${healthy}`)['status']).toBe('CANCELLED');
  });
});

describe('outside events', () => {
  const withdraw = (world: World, number: number) => {
    world.change(`question_versions/${versionIdOf(DUEL_COURSE, number)}`, { withdrawnAt: AT });
  };

  it('cancels a running duel with a withdrawn question', async () => {
    const world = new World();
    const duelId = await world.accepted();
    await world.solve(A, duelId, 'AA');
    await world.open(A, duelId, 2);
    withdraw(world, 5);
    await expect(world.state(A, duelId)).rejects.toEqual(refuses('CONTENT_WITHDRAWN'));
    await expect(world.submit(A, duelId, 2, 'A')).rejects.toEqual(refuses('CONTENT_WITHDRAWN'));
    expect(await world.result(B, duelId)).toMatchObject({
      status: 'CANCELLED',
      cancellationReason: 'CONTENT_WITHDRAWN',
      own: null,
    });
    expect(world.statistics(A)).toMatchObject({ friendly: zeroDuels, distinctCorrectCount: 0 });
    expect([world.slots(A), world.slots(B)]).toEqual([[], []]);
    const [notice] = world.store
      .list('notifications')
      .filter(({ fields }) => fields['type'] === 'DUEL_RESULT');
    expect(notice?.fields).toMatchObject({
      title: 'Düello iptal edildi',
      body: 'İçerik güncellendiği için düello iptal edildi.',
    });
  });

  it('keeps an earlier verdict but hides the withdrawn question', async () => {
    const world = new World();
    const duelId = await world.accepted();
    await world.solve(A, duelId, 'ABAAA');
    await world.solve(B, duelId, 'AAAAA');
    const before = await world.review(A, duelId);
    expect(before.answers.map(({ result }) => result)).toEqual([
      'CORRECT',
      'WRONG',
      'CORRECT',
      'CORRECT',
      'CORRECT',
    ]);
    expect(before.answers[1]).toEqual({
      questionIndex: 1,
      questionId: questionIdOf(DUEL_COURSE, 2),
      versionId: versionIdOf(DUEL_COURSE, 2),
      contentStatus: 'AVAILABLE',
      stem: 'Yerel test sorusu 2',
      options: ['A', 'B', 'C', 'D', 'E'].map((option) => ({ key: option, text: option })),
      selectedOptionKey: 'B',
      result: 'WRONG',
      correctOptionKey: 'A',
      explanation: 'Yerel test açıklaması',
      sources: [{ name: 'Yerel test kaynağı', version: '1' }],
      aiAvailable: true,
    });
    withdraw(world, 2);
    // A new current version changes nothing for the pinned one.
    world.change(`questions/${questionIdOf(DUEL_COURSE, 1)}`, { currentVersionId: 'newer' });
    const after = await world.review(A, duelId);
    expect(after.answers[0]).toEqual(before.answers[0]);
    expect(after.answers[1]).toEqual({
      questionIndex: 1,
      questionId: questionIdOf(DUEL_COURSE, 2),
      versionId: versionIdOf(DUEL_COURSE, 2),
      contentStatus: 'CONTENT_WITHDRAWN',
      stem: null,
      options: null,
      selectedOptionKey: null,
      result: null,
      correctOptionKey: null,
      explanation: null,
      sources: null,
      aiAvailable: false,
    });
    expect(await world.sync(A, duelId)).toMatchObject({ duelStatus: 'RESOLVED' });
    expect(await world.result(A, duelId)).toMatchObject({ outcome: 'LOSS' });
  });

  it.each([
    ['SUSPENDED', 'ACCOUNT_SUSPENDED'],
    ['DELETED', 'ACCOUNT_DELETED'],
  ] as const)('cancels when the opponent is %s', async (health, reason) => {
    const world = new World();
    const duelId = await world.accepted();
    await world.solve(B, duelId, 'AAAAA');
    world.store.healths.set(B, health);
    if (health === 'DELETED') {
      delete world.store.documents[`users/${B}`];
    }
    expect(await world.sync(A, duelId)).toMatchObject({ duelStatus: 'CANCELLED' });
    expect(await world.result(A, duelId)).toMatchObject({ cancellationReason: reason });
    // A suspension gives no result notice; the opponent sees the fixed state.
    expect(world.notices(A).includes('DUEL_RESULT')).toBe(health === 'DELETED');
    expect(world.notices(B)).not.toContain('DUEL_RESULT');
  });

  it('shows a deleted opponent only as the kept outcome', async () => {
    const world = new World();
    const duelId = await world.accepted();
    await world.solve(A, duelId, 'AABBB');
    await world.solve(B, duelId, 'AAAAA');
    world.change(`duels/${duelId}`, {
      participantIds: [A],
      deletedParticipantCount: 1,
      initiatorId: A,
      winnerId: null,
    });
    const retained = { outcome: 'LOSS', resolutionType: 'NORMAL', lpDelta: 0, seasonId: null };
    world.change(`duel_participants/${participantIdOf(duelId, A)}`, { retainedResult: retained });
    expect(await world.result(A, duelId)).toMatchObject({
      outcome: 'LOSS',
      own: { correctCount: 2 },
      opponent: null,
    });
    expect((await world.history(A)).items).toMatchObject([
      { outcome: 'LOSS', opponent: { isDeleted: true, userId: null, username: null } },
    ]);
    expect((await world.review(A, duelId)).answers).toHaveLength(5);
    await expect(world.result(B, duelId)).rejects.toEqual(refuses('ACCESS_DENIED'));
  });
});

describe('access', () => {
  const callsOf = (world: World, uid: string, duelId: string) => [
    () => world.respond(uid, duelId),
    () => world.respond(uid, duelId, 'REJECT'),
    () => world.cancel(uid, duelId),
    () => world.state(uid, duelId),
    () => world.open(uid, duelId, 0),
    () => world.submit(uid, duelId, 0, 'A'),
    () => world.sync(uid, duelId),
    () => world.result(uid, duelId),
    () => world.review(uid, duelId),
  ];

  it('refuses a third user and a missing duel', async () => {
    const world = new World();
    const { duelId } = await world.invite(A, B);
    const missing = duelUuid(99);
    for (const call of callsOf(world, C, duelId)) {
      await expect(call()).rejects.toEqual(refuses('ACCESS_DENIED'));
    }
    const submitMissing = 5;
    for (const [index, call] of callsOf(world, A, missing).entries()) {
      // The helper cannot build a submission without the stored questions.
      if (index !== submitMissing) {
        await expect(call()).rejects.toEqual(refuses('RESOURCE_NOT_FOUND'));
      }
    }
  });

  it('starts nothing new in maintenance but finishes what was accepted', async () => {
    const world = new World();
    const accepted = await world.accepted();
    const incoming = (await world.invite(C, A)).duelId;
    const outgoing = (await world.invite(A, D)).duelId;
    const operation = world.nextOperation();
    await world.open(A, outgoing, 0, operation);
    world.change('app_config/mobile', { maintenanceEnabled: true });
    for (const attempt of [
      world.find(A, usernameOf(B)),
      world.invite(A, E),
      world.respond(A, incoming),
      world.open(A, outgoing, 0),
      world.submit(A, outgoing, 0, 'A'),
    ]) {
      await expect(attempt).rejects.toEqual(refuses('MAINTENANCE'));
    }
    expect(await world.state(A, outgoing)).toMatchObject({
      questionPhase: 'QUESTION_OPEN',
      currentQuestion: null,
      lobbyItem: { canStartOrResume: false, canCancelInvitation: true },
    });
    expect((await world.open(A, outgoing, 0, operation)).currentQuestion).toBeNull();
    expect(await world.lobby(A)).toMatchObject({
      incomingInvites: [{ canAccept: false, canReject: true }],
      activeFriendly: [{ canStartOrResume: true }],
    });
    await world.solve(A, accepted, 'AAAAA');
    await world.solve(B, accepted, 'BBBBB');
    expect(await world.result(A, accepted)).toMatchObject({ outcome: 'WIN' });
    await world.respond(A, incoming, 'REJECT');
    world.pass(HOUR);
    await world.work();
    expect(world.read(`duel_answers/${answerIdOf(outgoing, A, 0)}`)['result']).toBe('BLANK');
    await world.cancel(A, outgoing);
    expect((await world.history(A)).items).toHaveLength(3);
    world.change('app_config/mobile', { iosMinBuild: 2 });
    for (const call of callsOf(world, A, accepted)) {
      await expect(call()).rejects.toEqual(refuses('UPDATE_REQUIRED'));
    }
  });

  it('accepts only the exact payload of each function', () => {
    const envelope = (payload: unknown, operationId: string | null) => ({
      contractVersion: 1,
      operationId,
      client: { platform: 'IOS', buildNumber: 1 },
      payload,
    });
    const read = (payload: unknown) => envelope(payload, null);
    const mutation = (payload: unknown) => envelope(payload, operationUuid(1));
    const duelId = duelUuid(1);
    const answer = {
      duelId,
      questionIndex: 0,
      questionId: questionIdOf(DUEL_COURSE, 1),
      versionId: versionIdOf(DUEL_COURSE, 1),
      selectedOptionKey: 'E',
    };
    const invitation = { opponentUserId: B, opponentUsername: 'ab_1', courseId: DUEL_COURSE };
    expect(parseSubmitDuelAnswer(mutation(answer)).input).toEqual(answer);
    expect(parseCreateDuelInvitation(mutation(invitation)).input).toEqual(invitation);
    const refused: (() => unknown)[] = [
      () => parseGetDuelLobby(read({})),
      () => parseGetDuelLobby(read({ incomingCursor: 'x' })),
      () => parseGetDuelHistory(read({ cursor: '' })),
      () => parseGetDuelState(read({ duelId: '../users' })),
      () => parseGetDuelResult(mutation({ duelId })),
      () => parseGetDuelReview(read({ duelId, uid: B })),
      () => parseFindDuelOpponent(read({ username: null })),
      () => parseCreateDuelInvitation(mutation({ ...invitation, opponentUserId: 'a/b' })),
      () => parseCreateDuelInvitation(mutation({ ...invitation, type: 'RANKED' })),
      () => parseRespondToDuelInvitation(mutation({ duelId, decision: 'MAYBE' })),
      () => parseCancelDuelInvitation(read({ duelId })),
      () => parseOpenDuelQuestion(mutation({ duelId, expectedQuestionIndex: 5 })),
      () => parseSyncDuelState(mutation({ duelId, now: 1 })),
      () => parseSubmitDuelAnswer(mutation({ ...answer, selectedOptionKey: null })),
      () => parseSubmitDuelAnswer(mutation({ ...answer, selectedOptionKey: '' })),
      () => parseSubmitDuelAnswer(mutation({ ...answer, questionIndex: 1.5 })),
      () => parseSubmitDuelAnswer(mutation({ ...answer, lockedAt: 'now' })),
    ];
    for (const attempt of refused) {
      expect(attempt).toThrow(refuses('INVALID_INPUT'));
    }
  });
});

describe('lists', () => {
  const hoursAgo = (hours: number) => instantOf(new Date(T0.getTime() - hours * HOUR));
  const inHours = (hours: number) => hoursAgo(-hours);

  it('pages through incoming invitations and never loses one', async () => {
    const documents: Documents = {};
    for (let index = 1; index <= 45; index += 1) {
      // Every third one has expired; the order is newest first.
      const expiresAt = index % 3 === 0 ? hoursAgo(0) : inHours(1);
      Object.assign(
        documents,
        storedDuel(duelUuid(index), [B, A], hoursAgo(index / 10), expiresAt),
      );
    }
    Object.assign(documents, storedDuel(duelUuid(100), [A, C], hoursAgo(0), inHours(1)));
    const world = new World(documents);
    world.change(`users/${A}`, { activeFriendlyDuelIds: [duelUuid(100)] });
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page = await world.lobby(A, cursor);
      expect(page.incomingInvites.length).toBeLessThanOrEqual(20);
      seen.push(...page.incomingInvites.map(({ duelId }) => duelId));
      cursor = page.incomingNextCursor;
      if (cursor !== null) {
        // The position stays valid although its own invitation ends.
        world.change(`duels/${cursor}`, {
          status: 'CANCELLED',
          cancellationReason: 'INVITE_EXPIRED',
          resolvedAt: AT,
        });
      }
    } while (cursor !== null);
    const expected = Array.from({ length: 45 }, (_, index) => index + 1);
    expect(seen).toEqual(expected.filter((index) => index % 3 !== 0).map(duelUuid));
    const { outgoingInvites, activeRanked, rankedQueue, friendlyLimit } = await world.lobby(A);
    expect(outgoingInvites).toMatchObject([{ duelId: duelUuid(100) }]);
    expect({ activeRanked, friendlyLimit }).toEqual({ activeRanked: null, friendlyLimit: 3 });
    expect(rankedQueue).toEqual({
      status: 'NONE',
      requestId: null,
      courseId: null,
      leagueTier: null,
      requestedAt: null,
      expiresAt: null,
      matchedDuelId: null,
    });
  });

  it('stops scanning at its bound and continues from there', async () => {
    const documents: Documents = {};
    for (let index = 1; index <= 130; index += 1) {
      const expiresAt = index <= 120 ? hoursAgo(0) : inHours(1);
      Object.assign(
        documents,
        storedDuel(duelUuid(index), [B, A], hoursAgo(index / 100), expiresAt),
      );
    }
    const world = new World(documents);
    const first = await world.lobby(A);
    expect(first.incomingInvites).toEqual([]);
    expect(first.incomingNextCursor).not.toBeNull();
    const second = await world.lobby(A, first.incomingNextCursor);
    expect(second.incomingInvites).toHaveLength(10);
    expect(second.incomingNextCursor).toBeNull();
  });

  it('lists only finished duels in the history and binds its cursor', async () => {
    const documents: Documents = {};
    for (let index = 1; index <= 21; index += 1) {
      Object.assign(
        documents,
        storedDuel(duelUuid(200 + index), [A, B], hoursAgo(index), inHours(1), {
          status: 'CANCELLED',
          cancellationReason: 'INVITE_REJECTED',
          resolvedAt: AT,
        }),
      );
    }
    const world = new World(documents);
    const running = await world.accepted(A, C);
    const first = await world.history(A);
    expect(first.items.map(({ duelId }) => duelId)).toEqual(
      Array.from({ length: 20 }, (_, index) => duelUuid(201 + index)),
    );
    expect(first.items[0]).toEqual({
      duelId: duelUuid(201),
      type: 'FRIENDLY',
      courseId: DUEL_COURSE,
      status: 'CANCELLED',
      opponent: {
        isDeleted: false,
        userId: B,
        username: usernameOf(B),
        avatarPath: null,
        title: 'STAJYER',
      },
      createdAt: '2026-01-15T08:00:00.000Z',
      resolvedAt: '2026-01-15T09:00:00.000Z',
      outcome: null,
      resolutionType: null,
      lpDelta: 0,
      canReview: false,
    });
    const second = await world.history(A, first.nextCursor);
    expect(second).toMatchObject({ items: [{ duelId: duelUuid(221) }], nextCursor: null });
    for (const [uid, cursor] of [
      [C, first.nextCursor],
      [A, running],
      [A, duelUuid(99)],
    ] as const) {
      await expect(world.history(uid, cursor)).rejects.toEqual(refuses('INVALID_INPUT'));
    }
  });
});
