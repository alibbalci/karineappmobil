import { deleteApp } from 'firebase-admin/app';
import { Timestamp } from 'firebase-admin/firestore';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { key } from '../../src/core/keys/key.js';
import { seasonWeekAt } from '../../src/core/keys/season-week.js';
import {
  settleAwaitedVerdicts,
  settleOverdueDuels,
} from '../../src/features/duel/application/settle-overdue-duels.js';
import type { DuelLobbyData, DuelStateData } from '../../src/features/duel/domain/duel-data.js';
import type { RankedQueueData } from '../../src/features/duel/domain/ranked-queue.js';
import type { HomeOverviewData } from '../../src/features/home/domain/home-overview.js';
import { closeDueSeasons } from '../../src/features/league/application/close-seasons.js';
import type { LeagueOverviewData } from '../../src/features/league/domain/league-overview.js';
import {
  adminApp,
  database,
  readyClient,
  refusal,
  request,
  TestClient,
} from '../fixtures/client.js';
import { DUEL_COURSE, duelCatalog, LARGE_COURSE } from '../fixtures/duel.js';
import { resetEmulators } from '../fixtures/emulator.js';
import { appConfig, membershipIdOf } from '../fixtures/home.js';
import {
  count,
  dataOf,
  ensure,
  home,
  join,
  leave,
  openQuestion,
  overview,
  queueStatus,
  read,
  servicesAt,
  solve,
  store,
  submitAnswer,
} from '../fixtures/league_client.js';

const CONFIG = 'app_config/mobile';
const HOUR_MS = 3_600_000;

const member = async (index: number): Promise<TestClient> => {
  const client = await readyClient(index);
  dataOf(await ensure(client));
  return client;
};
const result = (client: TestClient, duelId: string) =>
  client.call('getDuelResult', request(null, { duelId }));
const lobby = async (client: TestClient) =>
  dataOf<DuelLobbyData>(await client.call('getDuelLobby', request(null, { incomingCursor: null })));
const queue = async (client: TestClient) => dataOf<RankedQueueData>(await queueStatus(client));
const membershipOf = (
  { user: { uid } }: TestClient,
  seasonId = seasonWeekAt(new Date()).seasonId,
) => read(`league_memberships/${membershipIdOf(uid, seasonId)}`);

async function matched(a: TestClient, b: TestClient): Promise<string> {
  dataOf(await join(a, DUEL_COURSE));
  const { matchedDuelId } = dataOf<RankedQueueData>(await join(b, DUEL_COURSE));
  expect(matchedDuelId).not.toBeNull();
  return matchedDuelId ?? '';
}

beforeEach(async () => {
  await resetEmulators();
  await store({ [CONFIG]: appConfig(Timestamp.now()), ...duelCatalog(Timestamp.now()) });
});

afterEach(async () => {
  await TestClient.disposeAll();
});

afterAll(async () => {
  await resetEmulators();
  await deleteApp(adminApp);
});

describe('queue', () => {
  it('matches simultaneous requests into one duel for each user', async () => {
    const clients = await Promise.all([1, 2, 3].map(member));
    const answers = await Promise.all(
      [...clients, ...clients].map((client) => join(client, DUEL_COURSE)),
    );
    for (const answer of answers) {
      // A second request of the same user may already find the match.
      expect(JSON.stringify(answer)).toMatch(/WAITING|MATCHED|ACTIVE_RANKED_EXISTS|UNAVAILABLE/);
    }
    const states = await Promise.all(clients.map(queue));
    expect(states.map(({ status }) => status).sort()).toEqual(['MATCHED', 'MATCHED', 'WAITING']);
    const duels = await database.collection('duels').get();
    expect(duels.docs.map((duel) => duel.get('type') as string)).toEqual(['RANKED']);
    const slots = await Promise.all(
      clients.map(async ({ user }) => (await read(`users/${user.uid}`))?.['activeRankedDuelId']),
    );
    expect(slots.filter((slot) => slot === duels.docs[0]?.id)).toHaveLength(2);
    expect(await count('notifications')).toBe(2);
  });

  it('gives a race of cancel and match to one of them, and ends old requests', async () => {
    const [a, b] = await Promise.all([member(1), member(2)]);
    const { requestId } = dataOf<RankedQueueData>(await join(a, DUEL_COURSE));
    expect(await join(a, LARGE_COURSE)).toEqual(
      refusal('QUEUE_ALREADY_WAITING', 'failed-precondition'),
    );
    expect(await leave(b, requestId)).toEqual(refusal('INVALID_STATE', 'failed-precondition'));
    await Promise.all([leave(a, requestId), join(b, DUEL_COURSE)]);
    const { status, matchedDuelId } = await queue(a);
    expect(['MATCHED', 'CANCELLED']).toContain(status);
    expect(await count('duels')).toBe(status === 'MATCHED' ? 1 : 0);
    if (status === 'MATCHED') {
      expect(await leave(a, requestId)).toMatchObject({
        details: { appCode: 'QUEUE_ALREADY_MATCHED', duelId: matchedDuelId },
      });
    }
    const c = await member(3);
    dataOf(await join(c, LARGE_COURSE));
    const requestedAt = Timestamp.fromMillis(Date.now() - 24 * HOUR_MS);
    await database.doc(`match_queue/${c.user.uid}`).update({
      requestedAt,
      expiresAt: Timestamp.fromMillis(requestedAt.toMillis() + 24 * HOUR_MS),
    });
    expect(await queue(c)).toMatchObject({ status: 'EXPIRED' });
    expect(await read(`match_queue/${c.user.uid}`)).toMatchObject({ status: 'WAITING' });
    dataOf(await leave(c, (await queue(c)).requestId));
    expect(await read(`match_queue/${c.user.uid}`)).toMatchObject({ status: 'EXPIRED' });
  });
});

describe('ranked duel', () => {
  it('gives the trusted points once, everywhere the same', async () => {
    const [a, b] = await Promise.all([member(1), member(2)]);
    const duelId = await matched(a, b);
    expect((await lobby(a)).activeRanked).toMatchObject({ duelId, invitationDirection: null });
    expect(await join(a, DUEL_COURSE)).toMatchObject({
      details: { appCode: 'ACTIVE_RANKED_EXISTS', duelId },
    });
    // New ranked work stops in maintenance, the matched duel goes on.
    await database.doc(CONFIG).update({ maintenanceEnabled: true });
    expect(await join(a, DUEL_COURSE)).toEqual(refusal('MAINTENANCE', 'failed-precondition'));
    await solve(a, duelId, 'AAAAB');
    await solve(b, duelId, 'AABB');
    await database.doc(CONFIG).update({ maintenanceEnabled: false });
    const opened = dataOf<DuelStateData>(await openQuestion(b, duelId, 4));
    const { duel: services } = servicesAt(() => new Date());
    await Promise.all([
      submitAnswer(b, opened, 'B'),
      submitAnswer(b, opened, 'B'),
      settleAwaitedVerdicts(services, { position: null }),
    ]);
    await settleAwaitedVerdicts(services, { position: null });
    const { seasonId } = seasonWeekAt(new Date());
    expect(dataOf(await result(a, duelId))).toMatchObject({
      type: 'RANKED',
      outcome: 'WIN',
      own: { correctCount: 4 },
      opponent: { correctCount: 2 },
      lpDelta: 3,
      seasonId,
    });
    expect(dataOf(await result(b, duelId))).toMatchObject({ outcome: 'LOSS', lpDelta: 0 });
    expect(await count('league_point_events')).toBe(2);
    expect(await read(`league_point_events/${key('league-point', duelId, b.user.uid)}`)).toEqual(
      expect.objectContaining({ delta: 0, outcome: 'LOSS', correctCount: 2 }),
    );
    expect(await membershipOf(a)).toMatchObject({ lp: 3, wins: 1, correctCount: 4 });
    expect(await membershipOf(b)).toMatchObject({ lp: 0, losses: 1, correctCount: 2 });
    expect(await read(`user_statistics/${a.user.uid}`)).toMatchObject({
      ranked: { wins: 1 },
      friendly: { wins: 0 },
    });
    for (const [client, rank, lp] of [
      [a, 1, 3],
      [b, 2, 0],
    ] as const) {
      const board = dataOf<LeagueOverviewData>(await overview(client));
      expect(board).toMatchObject({ ownRank: rank, lp, groupSize: 2 });
      expect(board.rows.map(({ userId }) => userId)).toEqual([a.user.uid, b.user.uid]);
      expect(dataOf<HomeOverviewData>(await home(client)).leagueCard).toMatchObject({ rank, lp });
      expect((await read(`users/${client.user.uid}`))?.['activeRankedDuelId']).toBeNull();
    }
    // Two notices for each: the match and the verdict.
    expect(await count('notifications')).toBe(4);
  });

  it('scores the new week when the verdict falls behind the closing', async () => {
    const [a, b] = await Promise.all([member(1), member(2)]);
    const duelId = await matched(a, b);
    await solve(a, duelId, 'AAAAA');
    await solve(b, duelId, 'BBBB');
    dataOf(await openQuestion(b, duelId, 4));
    const old = seasonWeekAt(new Date());
    const next = seasonWeekAt(old.endsAt);
    const { league, duel: services } = servicesAt(() => next.startsAt);
    await settleOverdueDuels(services);
    expect(await read(`duels/${duelId}`)).toMatchObject({ status: 'ACTIVE', resolvedAt: null });
    expect(await count('league_point_events')).toBe(0);
    expect(await closeDueSeasons(league)).toMatchObject({ closedSeasonCount: 1, failedCount: 0 });
    const rounds = [1, 2].map(() => settleAwaitedVerdicts(services, { position: null }));
    await Promise.all(rounds);
    await settleAwaitedVerdicts(services, { position: null });
    expect(await read(`duels/${duelId}`)).toMatchObject({
      status: 'RESOLVED',
      resolutionType: 'NORMAL',
      winnerId: a.user.uid,
    });
    expect(await count('league_point_events')).toBe(2);
    expect(await membershipOf(a, old.seasonId)).toMatchObject({ lp: 0, transition: 'STAYED' });
    expect(await membershipOf(a, next.seasonId)).toMatchObject({ lp: 3, wins: 1 });
    expect(await membershipOf(b, next.seasonId)).toMatchObject({ lp: 0, losses: 1 });
  });

  it('gives a forfeit three points and a double failure none', async () => {
    const [a, b, c, d] = (await Promise.all([1, 2, 3, 4].map(member))) as [
      TestClient,
      TestClient,
      TestClient,
      TestClient,
    ];
    const won = await matched(a, b);
    const lost = await matched(c, d);
    await solve(a, won, 'BBBBB');
    await solve(b, won, 'AA');
    await solve(c, lost, 'AA');
    for (const duelId of [won, lost]) {
      await database.doc(`duels/${duelId}`).update({ completionDeadlineAt: Timestamp.now() });
    }
    const { duel: services } = servicesAt(() => new Date());
    await Promise.all([settleOverdueDuels(services), settleOverdueDuels(services)]);
    expect(dataOf(await result(a, won))).toMatchObject({ resolutionType: 'FORFEIT', lpDelta: 3 });
    expect(dataOf(await result(c, lost))).toMatchObject({
      cancellationReason: 'BOTH_INCOMPLETE',
      lpDelta: 0,
      seasonId: null,
    });
    expect(await count('league_point_events')).toBe(2);
    expect(await membershipOf(b)).toMatchObject({ lp: 0, losses: 1, correctCount: 2 });
    expect(await membershipOf(c)).toMatchObject({ lp: 0, losses: 0, correctCount: 0 });
  });
});
