import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { deleteApp } from 'firebase-admin/app';
import { Timestamp } from 'firebase-admin/firestore';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { SeasonWeek } from '../../src/core/keys/season-week.js';
import { seasonWeekAt } from '../../src/core/keys/season-week.js';
import type { HomeOverviewData } from '../../src/features/home/domain/home-overview.js';
import { closeDueSeasons } from '../../src/features/league/application/close-seasons.js';
import type {
  LeagueHistoryData,
  LeagueOverviewData,
} from '../../src/features/league/domain/league-overview.js';
import { accountDocuments } from '../fixtures/duel.js';
import { operationUuid, profileInput } from '../fixtures/accounts.js';
import {
  adminApp,
  database,
  readyClient,
  refusal,
  request,
  signUp,
  TestClient,
} from '../fixtures/client.js';
import { resetEmulators } from '../fixtures/emulator.js';
import type { Documents } from '../fixtures/home.js';
import { appConfig, membershipIdOf } from '../fixtures/home.js';
import { scoredWeek } from '../fixtures/league.js';
import {
  count,
  dataOf,
  ensure,
  home,
  leagueHistory,
  nextOperation,
  overview,
  read,
  servicesAt,
  store,
} from '../fixtures/league_client.js';

const CONFIG = 'app_config/mobile';
const DAY_MS = 86_400_000;
const weeksAgo = (weeks: number): SeasonWeek =>
  seasonWeekAt(new Date(seasonWeekAt(new Date()).startsAt.getTime() - weeks * 7 * DAY_MS + DAY_MS));
const stored = ({ seasonId, startsAt, endsAt }: SeasonWeek) => ({
  seasonId,
  startsAt: Timestamp.fromDate(startsAt),
  endsAt: Timestamp.fromDate(endsAt),
});
const inWeek = ({ startsAt }: SeasonWeek) => Timestamp.fromMillis(startsAt.getTime() + DAY_MS);

beforeEach(async () => {
  await resetEmulators();
  await store({ [CONFIG]: appConfig(Timestamp.now()) });
});

afterEach(async () => {
  await TestClient.disposeAll();
});

afterAll(async () => {
  await resetEmulators();
  await deleteApp(adminApp);
});

describe('membership', () => {
  // The emulator lets the 18 requests for one group through one by one, which
  // alone takes up to half a minute on a slow machine.
  it('places nine users at once in two groups, each exactly once', async () => {
    const clients: TestClient[] = [];
    for (let index = 1; index <= 9; index += 1) {
      clients.push(await readyClient(index));
    }
    // Every user asks twice at the same moment, as after a lost answer.
    const operations = clients.map(() => nextOperation());
    const answers = await Promise.all(
      [...clients, ...clients].map((client, index) =>
        ensure(client, operations[index % clients.length]),
      ),
    );
    for (const [index, client] of clients.entries()) {
      if (!('data' in (answers[index] as object))) {
        dataOf(await ensure(client));
      }
    }
    expect(await count('league_memberships')).toBe(9);
    expect(await count('league_seasons')).toBe(1);
    const groups = await database.collection('league_groups').orderBy('groupNumber').get();
    expect(groups.docs.map((group) => group.get('memberCount') as number)).toEqual([8, 1]);
    const boards = await Promise.all(
      clients.map(async (client) => dataOf<LeagueOverviewData>(await overview(client))),
    );
    expect(boards.map(({ groupSize }) => groupSize).sort()).toEqual([1, 8, 8, 8, 8, 8, 8, 8, 8]);
    for (const [index, client] of clients.entries()) {
      const board = boards[index];
      expect(board?.rows.filter(({ isSelf }) => isSelf)).toMatchObject([
        { userId: client.user.uid, rank: board?.ownRank, lp: 0 },
      ]);
      expect(Object.keys(board?.rows[0] ?? {}).sort()).toEqual([
        'avatarPath',
        'isSelf',
        'lp',
        'rank',
        'title',
        'userId',
        'username',
        'wins',
      ]);
      const { leagueCard } = dataOf<HomeOverviewData>(await home(client));
      expect(leagueCard).toMatchObject({
        state: 'READY',
        leagueTier: 'SULH',
        lp: board?.lp,
        rank: board?.ownRank,
        groupSize: board?.groupSize,
      });
    }
  }, 90_000);

  it('guards all three calls and never enrolls in maintenance', async () => {
    const calls = (client: TestClient) => [
      () => ensure(client),
      () => overview(client),
      () => leagueHistory(client),
    ];
    const expectAll = async (client: TestClient, expected: unknown) => {
      for (const call of calls(client)) {
        expect(await call()).toEqual(expected);
      }
    };
    await expectAll(new TestClient(), refusal('AUTH_REQUIRED', 'unauthenticated'));
    const unverified = await signUp(3);
    await unverified.createProfile(3, profileInput(3));
    await expectAll(unverified, refusal('EMAIL_NOT_VERIFIED', 'permission-denied'));
    const client = await readyClient(1);
    const config = database.doc(CONFIG);
    await config.update({ maintenanceEnabled: true });
    expect(await ensure(client)).toEqual(refusal('MAINTENANCE', 'failed-precondition'));
    expect(dataOf(await overview(client))).toMatchObject({ state: 'PENDING_MEMBERSHIP', rows: [] });
    await config.update({ androidMinBuild: 2 });
    await expectAll(client, refusal('UPDATE_REQUIRED', 'failed-precondition'));
    await config.update({ androidMinBuild: 1, maintenanceEnabled: false });
    const operation = operationUuid(1234);
    const first = dataOf(await ensure(client, operation));
    expect(dataOf(await ensure(client, operation))).toEqual(first);
    // The payload can name neither a tier, a group nor another user.
    for (const payload of [{ leagueTier: 'YARGITAY' }, { groupId: 'x' }, { userId: 'x' }]) {
      expect(await client.call('getLeagueOverview', request(null, payload))).toEqual(
        refusal('INVALID_INPUT', 'invalid-argument'),
      );
    }
    expect(await client.call('getHomeOverview', request(operation, {}))).toHaveProperty(
      'transport',
    );
    expect(await count('league_memberships')).toBe(1);
  });
});

describe('weekly closing', () => {
  it('closes once, promotes, and starts the new week at zero', async () => {
    const client = await readyClient(1);
    const { uid } = client.user;
    const last = weeksAgo(1);
    const at = inWeek(last);
    const rivals = Array.from({ length: 5 }, (_, index) => `rival-${String(index)}`);
    await store({
      ...(Object.assign(
        {},
        ...rivals.map((rival, index) => accountDocuments(rival, 50 + index, at)),
      ) as Documents),
      ...scoredWeek(
        'SULH',
        [{ uid, wins: 4, correctCount: 17 }, ...rivals.map((rival) => ({ uid: rival, wins: 0 }))],
        stored(last),
        at,
      ),
    });
    expect(dataOf(await ensure(client))).toMatchObject({
      state: 'PENDING_MEMBERSHIP',
      leagueTier: 'SULH',
      lp: null,
    });
    expect(dataOf(await leagueHistory(client))).toEqual({ items: [], nextCursor: null });
    // Two workers at once and the script afterwards finish it only once.
    const { league } = servicesAt(() => new Date());
    await Promise.all([closeDueSeasons(league), closeDueSeasons(league)]);
    const finished = await read(`league_memberships/${membershipIdOf(uid, last.seasonId)}`);
    const { stdout } = await promisify(execFile)(
      'npm',
      ['run', '--silent', 'worker:league:local', '--', '--once'],
      { env: process.env },
    );
    expect(stdout).toContain('closed seasons 0');
    expect(stdout).toContain('failed 0');
    expect(await read(`league_memberships/${membershipIdOf(uid, last.seasonId)}`)).toEqual(
      finished,
    );
    expect(finished).toMatchObject({ finalRank: 1, transition: 'PROMOTED', nextTier: 'ASLIYE' });
    expect(await count('notifications')).toBe(1);
    expect(dataOf(await ensure(client))).toMatchObject({
      state: 'READY',
      leagueTier: 'ASLIYE',
      lp: 0,
      groupSize: 1,
    });
    expect(dataOf<LeagueHistoryData>(await leagueHistory(client)).items).toMatchObject([
      { seasonId: last.seasonId, leagueTier: 'SULH', lp: 12, finalRank: 1, nextTier: 'ASLIYE' },
    ]);
  });

  it('pages 22 closed weeks and binds the cursor to its owner', async () => {
    const [client, other] = [await readyClient(1), await readyClient(2)];
    const { uid } = client.user;
    for (let weeks = 22; weeks >= 1; weeks -= 1) {
      const week = weeksAgo(weeks);
      await store(scoredWeek('SULH', [{ uid, wins: 1 }], stored(week), inWeek(week)));
    }
    const { league } = servicesAt(() => new Date());
    expect(await closeDueSeasons(league)).toEqual({
      closedSeasonCount: 22,
      closedGroupCount: 22,
      failedCount: 0,
    });
    dataOf(await ensure(client));
    const page = dataOf<LeagueHistoryData>(await leagueHistory(client));
    expect(page.items.map(({ seasonId }) => seasonId)).toEqual(
      Array.from({ length: 20 }, (_, index) => weeksAgo(index + 1).seasonId),
    );
    const rest = dataOf<LeagueHistoryData>(await leagueHistory(client, page.nextCursor));
    expect(rest.items.map(({ seasonId }) => seasonId)).toEqual(
      [21, 22].map((weeks) => weeksAgo(weeks).seasonId),
    );
    expect(rest.nextCursor).toBeNull();
    const invalid = refusal('INVALID_INPUT', 'invalid-argument');
    expect(await leagueHistory(other, page.nextCursor)).toEqual(invalid);
    expect(await leagueHistory(client, 'x')).toEqual(invalid);
  });
});
