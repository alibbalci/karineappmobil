import { randomInt, randomUUID } from 'node:crypto';

import { deleteApp } from 'firebase-admin/app';
import { Timestamp } from 'firebase-admin/firestore';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { devDocuments, seedDocuments } from '../../scripts/seed_dev_plan.js';
import { readAuthRecords } from '../../src/core/auth/admin-identity-verifier.js';
import type { Suspension } from '../../src/core/auth/suspension.js';
import {
  acquireLease,
  createMaintenanceStore,
  LEASE_MS,
} from '../../src/core/contract/maintenance-lease.js';
import type { WorkerName } from '../../src/core/contract/maintenance-state.js';
import type { MaintenanceLogEntry } from '../../src/core/contract/maintenance-worker.js';
import { runMaintenance } from '../../src/core/contract/maintenance-worker.js';
import { seasonWeekAt } from '../../src/core/keys/season-week.js';
import { createAdministrator } from '../../src/features/auth/application/provision-local-admin.js';
import { readReadyAccount } from '../../src/features/auth/data/firestore-account-store.js';
import { createFirestoreAdminStore } from '../../src/features/auth/data/firestore-admin-store.js';
import { createLocalAdminProvisionStore } from '../../src/features/auth/data/local-admin-provision-store.js';
import { openAdminRound } from '../../src/features/auth/presentation/admin-worker-dev.js';
import { cancelSuspendedDuels } from '../../src/features/duel/application/cancel-suspended-duels.js';
import type { RankedQueueData } from '../../src/features/duel/domain/ranked-queue.js';
import { enrollInternally } from '../../src/features/league/application/enroll-member.js';
import { openLeagueRound } from '../../src/features/league/presentation/league-worker-dev.js';
import { cancelSuspendedPractice } from '../../src/features/practice/application/cancel-suspended-practice.js';
import { createFirestorePracticeStore } from '../../src/features/practice/data/firestore-practice-store.js';
import { emailOf, PASSWORD, profileInput } from '../fixtures/accounts.js';
import { adminClient, adminRequest } from '../fixtures/admin.js';
import { adminApp, adminAuth, database, readyClient, TestClient } from '../fixtures/client.js';
import { DUEL_COURSE, duelCatalog } from '../fixtures/duel.js';
import { resetEmulators } from '../fixtures/emulator.js';
import { appConfig } from '../fixtures/home.js';
import {
  count,
  dataOf,
  ensure,
  join,
  nextOperation,
  read,
  servicesAt,
  store,
} from '../fixtures/league_client.js';

const HOUR_MS = 3_600_000;

beforeEach(async () => {
  await resetEmulators();
});

afterEach(async () => {
  await TestClient.disposeAll();
});

afterAll(async () => {
  await resetEmulators();
  await deleteApp(adminApp);
});

const base = (clock: () => Date) => ({
  clock,
  newLeaseId: () => randomUUID(),
  maintenanceStore: (worker: WorkerName) => createMaintenanceStore(database, worker),
  log: () => undefined,
});

/** One league round as the schedule composes it, without its dev guard. */
function leagueRound(clock: () => Date): Promise<MaintenanceLogEntry> {
  const { league, duel } = servicesAt(clock);
  const duels = {
    ...duel,
    randomInt: (limit: number) => randomInt(limit),
    newDuelId: () => randomUUID(),
    reportEvent: () => undefined,
  };
  return runMaintenance('league', base(clock), (cursors) =>
    openLeagueRound({ league, duels }, cursors),
  );
}

function adminRound(): Promise<MaintenanceLogEntry> {
  const clock = () => new Date();
  const practice = { store: createFirestorePracticeStore(database, readReadyAccount), clock };
  const { duel } = servicesAt(clock);
  const services = {
    store: createFirestoreAdminStore(database),
    clock,
    readAuthRecords: (uids: readonly string[]) => readAuthRecords(adminAuth, uids),
    steps: [
      (target: Suspension) => cancelSuspendedPractice(practice, target),
      (target: Suspension, isInTime: () => boolean) => cancelSuspendedDuels(duel, target, isInTime),
    ],
  };
  return runMaintenance('admin', base(clock), (cursors) => openAdminRound(services, cursors));
}

/** Everything but the worker's own state. */
async function domainDocuments(): Promise<Record<string, unknown>> {
  const collections = await database.listCollections();
  const snapshots = await Promise.all(
    collections.filter(({ id }) => id !== 'maintenance_workers').map((found) => found.get()),
  );
  return Object.fromEntries(
    snapshots.flatMap(({ docs }) => docs.map((doc) => [doc.ref.path, doc.data()])),
  );
}

/**
 * Two calls of the same minute. The second one finds the lease, or comes after
 * the release and has nothing left; either way the work happens once.
 */
async function callTwice(round: () => Promise<MaintenanceLogEntry>) {
  const calls = await Promise.all([round(), round()]);
  const totals: Record<string, number> = {};
  for (const { result, isBacklog, counts } of calls) {
    expect(['BUSY', 'SUCCEEDED']).toContain(result);
    expect(isBacklog).toBe(false);
    for (const [name, total] of Object.entries(counts)) {
      totals[name] = (totals[name] ?? 0) + total;
    }
  }
  expect(calls.map(({ result }) => result)).toContain('SUCCEEDED');
  return totals;
}

describe('lease in Firestore (CLOUD2-TC-006)', () => {
  it('has one owner, keeps the precision and shuts out an expired one', async () => {
    let now = Date.now();
    const acquire = () =>
      acquireLease(
        'league',
        createMaintenanceStore(database, 'league'),
        () => new Date(now),
        () => randomUUID(),
      );
    const leases = (await Promise.all([1, 2, 3, 4].map(acquire))).filter((lease) => lease !== null);
    expect(leases).toHaveLength(1);
    const at = new Timestamp(1_768_000_000, 123_456_000);
    const cursors = {
      positions: {
        verdict: { id: 'duel-1', fields: { createdAt: at } },
        reminder: null,
        queue: null,
      },
      searches: [],
    };
    expect(await leases[0]?.checkpoint(cursors)).toBe(true);
    now += LEASE_MS;
    const [next, other] = await Promise.all([acquire(), acquire()]);
    const owner = next ?? other;
    expect([next, other].filter((lease) => lease !== null)).toHaveLength(1);
    expect(owner?.cursors).toEqual(cursors);
    expect(await leases[0]?.checkpoint({ ...cursors, searches: [] })).toBe(false);
    expect(await leases[0]?.release(cursors, null)).toBeNull();
    expect(await read('maintenance_workers/league')).toMatchObject({
      schemaVersion: 1,
      attemptCount: 1,
      lastErrorCode: 'LEASE_EXPIRED',
    });
    expect(await owner?.release(cursors, null)).toBe(0);
  });
});

describe('scheduled rounds over the real stores (CLOUD2-TC-007)', () => {
  beforeEach(async () => {
    const at = Timestamp.now();
    await store({ 'app_config/mobile': appConfig(at), ...duelCatalog(at) });
  });

  it('closes the week, settles and matches once, however often it is called', async () => {
    const clients = await Promise.all([1, 2].map((index) => readyClient(index)));
    for (const client of clients) {
      dataOf(await ensure(client));
    }
    const [a, b] = clients as [TestClient, TestClient];
    dataOf(await join(a, DUEL_COURSE));
    const { matchedDuelId } = dataOf<RankedQueueData>(await join(b, DUEL_COURSE));
    expect(matchedDuelId).not.toBeNull();

    // A day after the week, when the duel has ended too.
    const now = new Date(seasonWeekAt(new Date()).endsAt.getTime() + 25 * HOUR_MS);
    const clock = () => now;
    const before = await domainDocuments();
    const running = await acquireLease(
      'league',
      createMaintenanceStore(database, 'league'),
      clock,
      () => randomUUID(),
    );
    expect(await leagueRound(clock)).toMatchObject({ result: 'BUSY', counts: {} });
    expect(await domainDocuments()).toEqual(before);
    expect(await running?.release(running.cursors, null)).toBe(0);

    expect(await callTwice(() => leagueRound(clock))).toMatchObject({
      closedSeasons: 1,
      closedGroups: 1,
      settledDuels: 1,
      matches: 0,
    });
    expect(await read(`duels/${matchedDuelId ?? ''}`)).not.toMatchObject({ status: 'ACTIVE' });
    const settled = await domainDocuments();
    expect(await leagueRound(clock)).toMatchObject({ counts: { settledDuels: 0 } });
    expect(await domainDocuments()).toEqual(settled);

    for (const { user } of clients) {
      await enrollInternally(servicesAt(clock).league, user.uid);
      await database.doc(`match_queue/${user.uid}`).set({
        requestId: nextOperation(),
        courseId: DUEL_COURSE,
        leagueTier: 'SULH',
        status: 'WAITING',
        requestedAt: Timestamp.fromDate(now),
        expiresAt: Timestamp.fromMillis(now.getTime() + 24 * HOUR_MS),
        matchedDuelId: null,
        updatedAt: Timestamp.fromDate(now),
      });
    }
    expect(await leagueRound(clock)).toMatchObject({ result: 'SUCCEEDED', counts: { matches: 1 } });
    expect(await leagueRound(clock)).toMatchObject({ counts: { matches: 0 } });
    expect(await count('duels')).toBe(2);
    expect(await read('maintenance_workers/league')).toMatchObject({
      leaseId: null,
      attemptCount: 0,
      cursors: { verdict: null, reminder: null, queue: null, searches: [] },
    });
  });

  it('finishes a suspension and an announcement once', async () => {
    const admin = await adminClient(1);
    const [member, suspended] = await Promise.all([readyClient(2), readyClient(3)]);
    const change = (name: string, payload: unknown) =>
      admin.call(name, { ...adminRequest(payload), operationId: nextOperation() });
    const { announcementId } = dataOf<{ announcementId: string }>(
      await change('adminCreateAnnouncement', { title: 'Duyuru', body: 'Metin' }),
    );
    dataOf(await change('adminPublishAnnouncement', { announcementId }));
    dataOf(
      await change('adminSetUserStatus', {
        userId: suspended.user.uid,
        expectedStatus: 'ACTIVE',
        nextStatus: 'SUSPENDED',
        reason: 'Kural ihlali',
      }),
    );
    expect(await callTwice(adminRound)).toMatchObject({
      cleanedSuspensions: 1,
      distributedAnnouncements: 1,
      notifications: 1,
    });
    const done = await domainDocuments();
    expect(await adminRound()).toMatchObject({
      counts: { cleanedSuspensions: 0, distributedAnnouncements: 0, notifications: 0 },
    });
    expect(await domainDocuments()).toEqual(done);
    const notices = await database.collection('notifications').get();
    expect(notices.docs.map((notice) => notice.get('userId') as string)).toEqual([member.user.uid]);
  });
});

describe('dev start data on the demo emulator', () => {
  it('plans without a write, creates once and keeps what is there (CLOUD2-TC-003)', async () => {
    const total = Object.keys(devDocuments(Timestamp.now())).length;
    const edited = { ...appConfig(Timestamp.now()), configVersion: 7 };
    await store({ 'app_config/mobile': edited });
    const expected = { missingCount: total - 1, existingCount: 1 };
    expect(await seedDocuments(database, 'plan')).toEqual(expected);
    expect(Object.keys(await domainDocuments())).toEqual(['app_config/mobile']);
    expect(await seedDocuments(database, 'apply')).toEqual(expected);
    const created = await domainDocuments();
    expect(Object.keys(created)).toHaveLength(total);
    expect(created['app_config/mobile']).toEqual(edited);
    expect(await seedDocuments(database, 'apply')).toEqual({
      missingCount: 0,
      existingCount: total,
    });
    expect(await domainDocuments()).toEqual(created);

    const [solution] = (await database.collection('question_solutions').limit(1).get()).docs;
    await solution?.ref.delete();
    for (const mode of ['plan', 'apply'] as const) {
      await expect(seedDocuments(database, mode)).rejects.toThrow('nothing was changed');
    }
    expect(Object.keys(await domainDocuments())).toHaveLength(total - 1);
  });

  it('creates an unverified administrator once (CLOUD2-TC-004)', async () => {
    const provisionStore = createLocalAdminProvisionStore(adminAuth, database);
    const account = { email: emailOf(1), password: PASSWORD, emailVerified: false };
    const profile = profileInput(1);
    const uid = await createAdministrator(provisionStore, account, profile);
    expect(await adminAuth.getUser(uid)).toMatchObject({ disabled: false, emailVerified: false });
    expect(await read(`users/${uid}`)).toMatchObject({ role: 'APP_ADMIN', status: 'ACTIVE' });
    const before = await domainDocuments();
    await expect(
      createAdministrator(provisionStore, account, profileInput(2)),
    ).rejects.toMatchObject({ code: 'EMAIL_TAKEN' });
    await expect(
      createAdministrator(provisionStore, { ...account, email: emailOf(2) }, profile),
    ).rejects.toMatchObject({ code: 'USERNAME_TAKEN' });
    expect(await domainDocuments()).toEqual(before);
    expect((await adminAuth.listUsers()).users).toHaveLength(1);
  });
});
