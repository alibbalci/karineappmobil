import { Timestamp } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';

import type { MaintenanceStore } from '../../src/core/contract/maintenance-lease.js';
import { acquireLease, LEASE_MS } from '../../src/core/contract/maintenance-lease.js';
import type {
  MaintenanceCursors,
  MaintenanceState,
  WorkerName,
} from '../../src/core/contract/maintenance-state.js';
import {
  emptyState,
  stateFields,
  toMaintenanceState,
} from '../../src/core/contract/maintenance-state.js';
import type {
  MaintenanceLogEntry,
  MaintenancePhase,
  MaintenanceRound,
} from '../../src/core/contract/maintenance-worker.js';
import { runMaintenance, runScheduled } from '../../src/core/contract/maintenance-worker.js';
import type { StoredFields } from '../../src/core/contract/stored-record.js';
import { instantOf } from '../../src/core/contract/stored-record.js';
import { seasonWeekAt } from '../../src/core/keys/season-week.js';
import { awardAchievements } from '../../src/features/achievements/application/award-achievements.js';
import { openAdminRound } from '../../src/features/auth/presentation/admin-worker-dev.js';
import { remindDeadlines } from '../../src/features/duel/application/remind-deadlines.js';
import {
  newQueueRoundState,
  runRankedQueueRound,
} from '../../src/features/duel/application/run-ranked-queue.js';
import {
  settleAwaitedVerdicts,
  settleOverdueDuels,
} from '../../src/features/duel/application/settle-overdue-duels.js';
import { closeDueSeasons } from '../../src/features/league/application/close-seasons.js';
import { enrollInternally } from '../../src/features/league/application/enroll-member.js';
import { openLeagueRound } from '../../src/features/league/presentation/league-worker-dev.js';
import { operationUuid, T0 } from '../fixtures/accounts.js';
import { MemoryAdminStore, MemoryAuth } from '../fixtures/admin_store.js';
import {
  accountDocuments,
  DUEL_COURSE,
  duelCatalog,
  duelUuid,
  LARGE_COURSE,
  MemoryDuelStore,
  storedDuel,
} from '../fixtures/duel.js';
import type { Documents, Fields } from '../fixtures/home.js';
import { appConfig } from '../fixtures/home.js';
import { MemoryLeagueStore, scoredWeek } from '../fixtures/league.js';

const AT = instantOf(T0);
const HOUR = 3_600_000;
const later = (milliseconds: number) => new Date(T0.getTime() + milliseconds);
const uidOf = (index: number) => `uid-${String(index).padStart(3, '0')}`;

/** One stored document with the serial transactions of Firestore. */
class MemoryMaintenanceStore implements MaintenanceStore {
  fields: StoredFields | null = null;
  writeCount = 0;

  update: MaintenanceStore['update'] = (work) => {
    const { fields, result } = work(this.fields);
    if (fields !== null) {
      this.fields = fields;
      this.writeCount += 1;
    }
    return Promise.resolve(result);
  };
}

const at = new Timestamp(1_768_000_000, 123_456_000);
const LEASED: MaintenanceState = {
  lease: { id: operationUuid(1), until: later(LEASE_MS) },
  cursors: {
    positions: {
      verdict: { id: 'duel-1', fields: { createdAt: at } },
      reminder: null,
      queue: { id: 'uid-1', fields: { requestedAt: at } },
    },
    searches: [
      {
        uid: 'uid-1',
        previous: { id: 'uid-2', fields: { requestedAt: at, courseId: 'x' } },
        recentUid: 'uid-3',
      },
    ],
  },
  attemptCount: 2,
  lastErrorCode: 'ITEM_FAILED',
};

describe('maintenance state (CLOUD2-TC-006)', () => {
  it('keeps cursors with their full precision and nothing else of a record', () => {
    const fields = stateFields('league', LEASED, T0);
    expect(toMaintenanceState('league', fields)).toEqual({
      ...LEASED,
      cursors: {
        ...LEASED.cursors,
        searches: [
          {
            uid: 'uid-1',
            previous: { id: 'uid-2', fields: { requestedAt: at } },
            recentUid: 'uid-3',
          },
        ],
      },
    });
    for (const worker of ['league', 'admin'] as const) {
      const empty = emptyState(worker);
      expect(toMaintenanceState(worker, null)).toEqual(empty);
      expect(toMaintenanceState(worker, stateFields(worker, empty, T0))).toEqual(empty);
    }
  });

  const valid = stateFields('league', LEASED, T0);
  const cursors = valid['cursors'] as Fields;
  const search = (cursors['searches'] as Fields[])[0] ?? {};
  it.each<[string, Fields]>([
    ['another schema', { schemaVersion: 2 }],
    ['no update time', { updatedAt: null }],
    ['a lease without an end', { leaseUntil: null }],
    ['an end without a lease', { leaseId: null }],
    ['a lease that is no UUID', { leaseId: 'x' }],
    ['a lease end as text', { leaseUntil: '2026-01-01' }],
    ['a negative count', { attemptCount: -1 }],
    ['an unknown error', { lastErrorCode: 'PROVIDER_TEXT' }],
    ['an error without a failure', { attemptCount: 0 }],
    ['a failure without an error', { lastErrorCode: null }],
    ['no cursors', { cursors: null }],
    ['the cursors of the other worker', { cursors: { suspension: null, announcement: null } }],
    ['an extra cursor', { cursors: { ...cursors, other: null } }],
    ['a cursor without an ID', { cursors: { ...cursors, queue: { at } } }],
    ['a cursor with a path', { cursors: { ...cursors, queue: { id: 'a/b', at } } }],
    ['a cursor with a plain time', { cursors: { ...cursors, queue: { id: 'a', at: AT } } }],
    ['searches that are no list', { cursors: { ...cursors, searches: {} } }],
    ['a search without a rival field', { cursors: { ...cursors, searches: [{ id: 'a', at }] } }],
    ['the same search twice', { cursors: { ...cursors, searches: [search, search] } }],
    [
      'too many searches',
      {
        cursors: {
          ...cursors,
          searches: Array.from({ length: 101 }, (_, index) => ({ ...search, uid: uidOf(index) })),
        },
      },
    ],
  ])('refuses %s and changes nothing', async (_name, change) => {
    const store = new MemoryMaintenanceStore();
    store.fields = { ...valid, ...change };
    const { entry, isWarning, opened } = await runWith(store, 'league', []);
    expect(entry).toMatchObject({ result: 'STATE_INVALID' });
    expect([isWarning, opened, store.writeCount]).toEqual([true, false, 0]);
  });
});

/** Runs one round over the given phases, later than the lease of `LEASED`. */
async function runWith(
  store: MaintenanceStore,
  worker: WorkerName,
  phases: readonly MaintenancePhase[],
  clock = () => later(LEASE_MS * 2),
) {
  const logged: [MaintenanceLogEntry, boolean][] = [];
  let opened = false;
  const entry = await runMaintenance(
    worker,
    {
      clock,
      newLeaseId: () => operationUuid(99),
      maintenanceStore: () => store,
      log: (...line) => logged.push(line),
    },
    (cursors) => {
      opened = true;
      return { phases, cursors: () => cursors };
    },
  );
  expect(logged).toHaveLength(1);
  return { entry, isWarning: logged[0]?.[1], opened };
}

describe('maintenance lease (CLOUD2-TC-006)', () => {
  const world = () => {
    const store = new MemoryMaintenanceStore();
    const state = { now: T0, ids: 0 };
    const acquire = () =>
      acquireLease(
        'admin',
        store,
        () => state.now,
        () => operationUuid(++state.ids),
      );
    return { store, state, acquire };
  };
  const cursorsAt = (id: string): MaintenanceCursors => ({
    positions: { suspension: { id, fields: { createdAt: at } }, announcement: null },
    searches: [],
  });

  it('has one owner in a race and frees itself with the release', async () => {
    const { store, acquire } = world();
    const leases = (await Promise.all([acquire(), acquire(), acquire()])).filter(Boolean);
    expect(leases).toHaveLength(1);
    expect(store.writeCount).toBe(1);
    expect(await leases[0]?.release(cursorsAt('a'), null)).toBe(0);
    expect(store.fields).toMatchObject({ leaseId: null, leaseUntil: null, attemptCount: 0 });
    expect((await acquire())?.cursors).toEqual(cursorsAt('a'));
  });

  it('goes on behind the last checkpoint of a round that died', async () => {
    const { store, state, acquire } = world();
    const old = await acquire();
    expect(await old?.checkpoint(cursorsAt('a'))).toBe(true);
    state.now = later(LEASE_MS - 1);
    expect(await acquire()).toBeNull();
    state.now = later(LEASE_MS);
    // The end itself already belongs to the next round.
    expect(await old?.checkpoint(cursorsAt('b'))).toBe(false);
    const next = await acquire();
    expect(next?.cursors).toEqual(cursorsAt('a'));
    expect(store.fields).toMatchObject({ attemptCount: 1, lastErrorCode: 'LEASE_EXPIRED' });

    const before = store.fields;
    expect(await old?.checkpoint(cursorsAt('c'))).toBe(false);
    expect(await old?.release(cursorsAt('c'), null)).toBeNull();
    expect(store.fields).toBe(before);
    expect(await next?.release(cursorsAt('d'), 'ITEM_FAILED')).toBe(2);
    expect(store.fields).toMatchObject({ attemptCount: 2, lastErrorCode: 'ITEM_FAILED' });
  });

  it('keeps its lease when the transaction runs again after its commit', async () => {
    const store = new MemoryMaintenanceStore();
    const twice: MaintenanceStore = {
      update: async (work) => {
        await store.update(work);
        return store.update(work);
      },
    };
    const lease = await acquireLease(
      'admin',
      twice,
      () => T0,
      () => operationUuid(1),
    );
    expect(lease).not.toBeNull();
    expect(store.writeCount).toBe(1);
  });
});

describe('maintenance round (CLOUD2-TC-007)', () => {
  const phase = (untilMs: number, run: MaintenancePhase['run']): MaintenancePhase => ({
    untilMs,
    run,
  });
  const report = (failedCount = 0, counts = {}, isBacklog = false) =>
    Promise.resolve({ failedCount, counts, isBacklog });

  it('gives each phase its own end and leaves the rest to the next round', async () => {
    const store = new MemoryMaintenanceStore();
    let now = 0;
    const seen: unknown[] = [];
    const use = (name: string, untilMs: number) =>
      phase(untilMs, (isInTime) => {
        while (isInTime()) {
          now += 10_000;
        }
        seen.push([name, now]);
        return report(0, { [name]: 1 });
      });
    const { entry, isWarning } = await runWith(
      store,
      'admin',
      [use('a', 30_000), use('b', 20_000), use('c', 60_000), use('d', 500_000)],
      () => later(now),
    );
    // The end of `b` has already passed; `d` cannot go beyond the round.
    expect(seen).toEqual([
      ['a', 30_000],
      ['c', 60_000],
      ['d', 80_000],
    ]);
    expect(entry).toEqual({
      worker: 'admin',
      result: 'SUCCEEDED',
      errorCode: null,
      attemptCount: 0,
      isBacklog: true,
      counts: { a: 1, c: 1, d: 1 },
    });
    expect(isWarning).toBe(false);
    expect(store.fields).toMatchObject({ leaseId: null });
  });

  it('goes on after a failed phase and warns from the fifth failed round', async () => {
    const store = new MemoryMaintenanceStore();
    const phases = [
      phase(10_000, () => Promise.reject(new Error('provider text'))),
      phase(20_000, () => report(2, { done: 3 })),
    ];
    for (let round = 1; round <= 5; round += 1) {
      const { entry, isWarning } = await runWith(store, 'admin', phases);
      expect(entry).toMatchObject({
        result: 'FAILED',
        errorCode: 'PHASE_FAILED',
        attemptCount: round,
        counts: { done: 3, failed: 2 },
      });
      expect(isWarning).toBe(round === 5);
      expect(JSON.stringify(entry)).not.toContain('provider text');
    }
    const { entry } = await runWith(store, 'admin', [phase(10_000, () => report(0, {}, true))]);
    expect(entry).toMatchObject({ result: 'SUCCEEDED', attemptCount: 0, isBacklog: true });
    expect(store.fields).toMatchObject({ attemptCount: 0, lastErrorCode: null });
  });

  it('stops when another round took over, and when the store is away', async () => {
    const store = new MemoryMaintenanceStore();
    let now = 0;
    const reached: string[] = [];
    const moved = { id: 'a', fields: { createdAt: at } };
    const round: MaintenanceRound = {
      phases: [
        phase(75_000, () => {
          now = LEASE_MS;
          return report();
        }),
        phase(75_000, () => {
          reached.push('second');
          return report();
        }),
      ],
      cursors: () => ({ positions: { suspension: moved, announcement: null }, searches: [] }),
    };
    const warnings: boolean[] = [];
    const dependencies = {
      clock: () => later(now),
      newLeaseId: () => operationUuid(1),
      maintenanceStore: (): MaintenanceStore => store,
      log: (_entry: MaintenanceLogEntry, isWarning: boolean) => warnings.push(isWarning),
    };
    expect(await runMaintenance('admin', dependencies, () => round)).toMatchObject({
      result: 'LEASE_LOST',
    });
    expect(reached).toEqual([]);
    expect(store.fields).toMatchObject({ cursors: { suspension: null } });

    const away = { update: () => Promise.reject(new Error('provider text')) };
    const entry = await runMaintenance(
      'admin',
      { ...dependencies, maintenanceStore: () => away },
      () => round,
    );
    expect(entry).toMatchObject({ result: 'UNAVAILABLE', counts: {} });
    expect(warnings).toEqual([true, true]);
  });

  it('fails the scheduled call with a fixed text, and only for a failed round', async () => {
    const store = new MemoryMaintenanceStore();
    const steps: string[] = [];
    const dependencies = {
      assertEnvironment: () => {
        steps.push('environment');
      },
      clock: () => T0,
      newLeaseId: () => operationUuid(1),
      maintenanceStore: () => {
        steps.push('store');
        return store;
      },
      log: () => undefined,
    };
    const run = (failedCount: number) =>
      runScheduled('admin', dependencies, (cursors) => ({
        phases: [phase(1000, () => report(failedCount))],
        cursors: () => cursors,
      }));
    await run(0);
    await expect(run(1)).rejects.toThrow(/^MAINTENANCE_FAILED$/);
    expect(steps).toEqual(['environment', 'store', 'environment', 'store']);
    // A second call of the same minute only finds the lease.
    store.fields = stateFields(
      'admin',
      { ...emptyState('admin'), lease: { id: operationUuid(2), until: later(1) } },
      T0,
    );
    await run(1);
    dependencies.assertEnvironment = () => {
      throw new Error('not dev');
    };
    steps.length = 0;
    await expect(run(0)).rejects.toThrow('not dev');
    expect(steps).toEqual([]);
  });
});

/** Gives the time for so many checks, then none. */
const checks = (count: number) => {
  let left = count;
  return () => left-- > 0;
};

/** Ready users in this week's league, over the documents of the unit stores. */
class World {
  readonly data: MemoryDuelStore;
  now = T0;
  #duels = 0;

  constructor(userCount: number, documents: Documents = {}) {
    const users = Array.from({ length: userCount }, (_, index) =>
      accountDocuments(uidOf(index + 1), index + 1, AT),
    );
    this.data = new MemoryDuelStore({
      'app_config/mobile': appConfig(AT),
      ...duelCatalog(AT),
      ...(Object.assign({}, ...users) as Documents),
      ...documents,
    });
  }

  get league() {
    return {
      store: new MemoryLeagueStore(this.data),
      clock: () => this.now,
      awardAchievements,
    };
  }

  get duels() {
    return {
      store: this.data,
      clock: () => this.now,
      awardAchievements,
      enrollMember: (uid: string) => enrollInternally(this.league, uid),
      randomInt: (limit: number) => limit - 1,
      newDuelId: () => duelUuid(900 + ++this.#duels),
      reportEvent: () => undefined,
    };
  }

  /** A request in the queue; only an enrolled user can really be matched. */
  async wait(uid: string, order: number, courseId = DUEL_COURSE, isReal = false) {
    if (isReal) {
      await enrollInternally(this.league, uid);
    }
    this.data.documents[`match_queue/${uid}`] = {
      requestId: operationUuid(order),
      courseId,
      leagueTier: 'SULH',
      status: 'WAITING',
      requestedAt: instantOf(later(order)),
      expiresAt: instantOf(later(order + 24 * HOUR)),
      matchedDuelId: null,
      updatedAt: AT,
    };
  }

  statusOf = (path: string) => this.data.documents[path]?.['status'];
}

const activeDuel = (index: number, deadline: Date, fields: Fields = {}) =>
  storedDuel(
    duelUuid(index),
    [uidOf(index * 2 - 1), uidOf(index * 2)],
    instantOf(later(index)),
    AT,
    {
      status: 'ACTIVE',
      acceptedAt: AT,
      completionDeadlineAt: instantOf(new Date(deadline.getTime() + index)),
      ...fields,
    },
  );
const RANKED = { type: 'RANKED', initiatorId: null, invitationExpiresAt: null };

describe('rounds that run out of time (CLOUD2-TC-007)', () => {
  it('leaves an unfinished week to the next round', async () => {
    const week = seasonWeekAt(T0);
    const world = new World(
      2,
      scoredWeek(
        'SULH',
        [
          { uid: uidOf(1), wins: 1 },
          { uid: uidOf(2), wins: 0 },
        ],
        {
          seasonId: week.seasonId,
          startsAt: instantOf(week.startsAt),
          endsAt: instantOf(week.endsAt),
        },
        AT,
      ),
    );
    world.now = week.endsAt;
    const none = { closedSeasonCount: 0, closedGroupCount: 0, failedCount: 0 };
    const season = `league_seasons/${week.seasonId}`;
    expect(await closeDueSeasons(world.league, checks(0))).toEqual(none);
    expect(world.statusOf(season)).toBe('OPEN');
    expect(await closeDueSeasons(world.league, checks(1))).toEqual(none);
    expect(world.statusOf(season)).toBe('CLOSING');
    const done = { closedSeasonCount: 1, closedGroupCount: 1, failedCount: 0 };
    expect(await closeDueSeasons(world.league)).toEqual(done);
    expect(await closeDueSeasons(world.league)).toEqual(none);
  });

  it('settles and reminds from where the last round stopped', async () => {
    const world = new World(6, {
      ...activeDuel(1, later(HOUR / 2), RANKED),
      ...activeDuel(2, later(HOUR / 2), RANKED),
      ...activeDuel(3, later(HOUR / 2), RANKED),
    });
    const verdicts = { position: null };
    const first = await settleAwaitedVerdicts(world.duels, verdicts, checks(2));
    expect(first).toEqual({ settledCount: 2, failedCount: 0 });
    expect(verdicts.position).toMatchObject({ id: duelUuid(2) });
    // A broken duel is counted and passed, so it holds nobody up.
    world.data.documents[`duels/${duelUuid(3)}`] = {
      ...world.data.documents[`duels/${duelUuid(3)}`],
      questionRefs: 'broken',
    };
    expect(await settleAwaitedVerdicts(world.duels, verdicts)).toEqual({
      settledCount: 0,
      failedCount: 1,
    });
    expect(verdicts.position).toBeNull();

    const reminders = { position: null };
    // One check for the page, one for each duel.
    expect(await remindDeadlines(world.duels, reminders, checks(2))).toEqual({
      remindedCount: 2,
      failedCount: 0,
    });
    expect(reminders.position).toMatchObject({ id: duelUuid(1) });
    expect(await remindDeadlines(world.duels, reminders)).toEqual({
      remindedCount: 2,
      failedCount: 1,
    });
    expect(world.data.list('notifications')).toHaveLength(4);

    world.now = later(HOUR);
    expect(await settleOverdueDuels(world.duels, checks(1))).toMatchObject({ settledCount: 1 });
    expect([1, 2].map((index) => world.statusOf(`duels/${duelUuid(index)}`))).toEqual([
      'CANCELLED',
      'ACTIVE',
    ]);
  });

  it('visits waiting requests in turn and keeps a cut-off search', async () => {
    const world = new World(2);
    await world.wait(uidOf(1), 1, DUEL_COURSE, true);
    for (let index = 0; index < 30; index += 1) {
      await world.wait(`filler-${String(index).padStart(3, '0')}`, 10 + index);
    }
    await world.wait(uidOf(2), 100, DUEL_COURSE, true);
    const queue = newQueueRoundState();
    // The start, the page, the visit; then the search stops behind one page.
    await runRankedQueueRound(world.duels, queue, { isInTime: checks(2), searches: 100 });
    expect(queue.position).toMatchObject({ id: uidOf(1) });
    expect(queue.searches.get(uidOf(1))?.previous.id).toBe('filler-023');
    const report = await runRankedQueueRound(world.duels, queue, { searches: 100 });
    expect(report).toMatchObject({ matchedCount: 1, failedCount: 0 });
    expect(queue.searches.size).toBe(0);
    expect(world.data.list('duels')).toHaveLength(1);
  });

  it('never holds more searches than allowed and never drops one', async () => {
    const world = new World(2);
    await world.wait(uidOf(1), 1, DUEL_COURSE, true);
    await world.wait(uidOf(2), 2, LARGE_COURSE, true);
    for (const [course, courseId] of [DUEL_COURSE, LARGE_COURSE].entries()) {
      for (let index = 0; index < 120; index += 1) {
        await world.wait(`filler-${String(course)}-${String(index)}`, 10 + index, courseId);
      }
    }
    const queue = newQueueRoundState();
    const seen: string[][] = [];
    for (let round = 0; round < 3; round += 1) {
      await runRankedQueueRound(world.duels, queue, { searches: 1 });
      seen.push([...queue.searches.keys()]);
    }
    // The second user only starts after the first search has seen everybody.
    expect(seen).toEqual([[uidOf(1)], [uidOf(2)], []]);
    // Without a limit, as in the local worker, both start in one round.
    const local = newQueueRoundState();
    await runRankedQueueRound(world.duels, local);
    expect([...local.searches.keys()]).toEqual([uidOf(1), uidOf(2)]);
  });
});

describe('composed workers (CLOUD2-TC-007)', () => {
  const dependencies = (store: MaintenanceStore, clock: () => Date) => {
    let ids = 0;
    return {
      clock,
      newLeaseId: () => operationUuid(++ids),
      maintenanceStore: () => store,
      log: () => undefined,
    };
  };

  it('continues an unfinished league search after a restart', async () => {
    const world = new World(4, activeDuel(1, later(HOUR / 2), RANKED));
    const store = new MemoryMaintenanceStore();
    await world.wait(uidOf(3), 1, DUEL_COURSE, true);
    for (let index = 0; index < 120; index += 1) {
      await world.wait(`filler-${String(index).padStart(3, '0')}`, 10 + index);
    }
    await world.wait(uidOf(4), 1000, DUEL_COURSE, true);
    // Nothing but the stored document connects the two rounds.
    const round = () =>
      runMaintenance(
        'league',
        dependencies(store, () => world.now),
        (cursors) => openLeagueRound(world, cursors),
      );
    expect(await round()).toMatchObject({
      result: 'SUCCEEDED',
      isBacklog: true,
      counts: { checkedVerdicts: 1, reminders: 2, matches: 0 },
    });
    expect(store.fields).toMatchObject({
      cursors: { queue: { id: 'filler-098' }, searches: [{ uid: uidOf(3), recentUid: null }] },
    });
    expect(await round()).toMatchObject({
      isBacklog: false,
      counts: { reminders: 0, matches: 1 },
    });
    expect(store.fields).toMatchObject({ cursors: { queue: null, searches: [] } });
    const before = structuredClone(world.data.documents);
    await round();
    expect(world.data.documents).toEqual(before);
  });

  it('stays on an announcement until everybody has it, once', async () => {
    const id = '50000000-0000-4000-8000-000000000001';
    const data = new World(60, {
      [`announcements/${id}`]: {
        title: 'Duyuru',
        body: 'Metin',
        audience: 'ALL_ACTIVE_USERS',
        status: 'PUBLISHED',
        createdBy: 'uid-admin',
        createdAt: AT,
        updatedAt: AT,
        publishedAt: AT,
        cancelledAt: null,
        distributionStatus: 'PENDING',
        distributionCursor: null,
      },
    }).data;
    const store = new MemoryMaintenanceStore();
    let now = 0;
    const auth = new MemoryAuth();
    auth.onRead = () => {
      now += 40_000;
    };
    const services = {
      store: new MemoryAdminStore(data),
      clock: () => later(now),
      readAuthRecords: auth.read,
      steps: [],
    };
    const round = () =>
      runMaintenance('admin', dependencies(store, services.clock), (cursors) =>
        openAdminRound(services, cursors),
      );
    expect(await round()).toMatchObject({
      result: 'SUCCEEDED',
      isBacklog: true,
      counts: { distributedAnnouncements: 0, notifications: 50 },
    });
    expect(store.fields).toMatchObject({ cursors: { announcement: null } });
    now += 60_000;
    expect(await round()).toMatchObject({
      isBacklog: false,
      counts: { distributedAnnouncements: 1, notifications: 10 },
    });
    expect(data.list('notifications')).toHaveLength(60);
  });
});
