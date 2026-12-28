import { signInWithEmailAndPassword } from 'firebase/auth';
import { deleteApp } from 'firebase-admin/app';
import { Timestamp } from 'firebase-admin/firestore';
import { spawnSync } from 'node:child_process';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { initialAdminDocuments } from '../../src/features/auth/domain/admin-creation.js';
import { emailOf, operationUuid, PASSWORD, profileInput } from '../fixtures/accounts.js';
import {
  adminArguments,
  adminClient,
  adminEmailOf,
  adminNameOf,
  adminRequest,
  mobileConfig,
  provision,
  signIn,
} from '../fixtures/admin.js';
import {
  adminApp,
  adminAuth,
  database,
  readyClient,
  refusal,
  request,
  TestClient,
} from '../fixtures/client.js';
import { resetEmulators } from '../fixtures/emulator.js';
import { appConfig } from '../fixtures/home.js';

const CONFIG = 'app_config/mobile';
const AT = new Date('2026-12-21T09:00:00.000Z');
const OPEN = expect.objectContaining({
  data: expect.objectContaining({ configVersion: 1 }) as unknown,
}) as unknown;
const WRONG_ROLE = refusal('ROLE_NOT_ALLOWED', 'permission-denied');
const INVALID_SESSION = refusal('SESSION_INVALID', 'unauthenticated');

/** Every stored document, by path. */
async function allDocuments(): Promise<Record<string, unknown>> {
  const snapshots = await Promise.all(
    (await database.listCollections()).map((collection) => collection.get()),
  );
  return Object.fromEntries(
    snapshots.flatMap(({ docs }) => docs.map((doc) => [doc.ref.path, doc.data()])),
  );
}

/** Every Auth account without its sign-in times. */
async function allAccounts() {
  const { users } = await adminAuth.listUsers();
  return users
    .map(({ uid, email, disabled, emailVerified, passwordHash, customClaims }) => ({
      ...{ uid, email, disabled, emailVerified, passwordHash, customClaims },
    }))
    .sort((left, right) => left.uid.localeCompare(right.uid));
}

/** The command an operator types; the password goes only through stdin. */
function runCommand(args: readonly string[], input = `${PASSWORD}\n`) {
  const { status, stdout, stderr } = spawnSync('npm', ['run', 'seed:local', '--', ...args], {
    input,
    encoding: 'utf8',
  });
  return { status, output: `${stdout}${stderr}` };
}

beforeEach(async () => {
  await resetEmulators();
  await database.doc(CONFIG).set(appConfig(Timestamp.fromDate(AT)));
});
afterEach(() => TestClient.disposeAll());
afterAll(async () => {
  await resetEmulators();
  await deleteApp(adminApp);
});

describe('adminGetMobileConfig', () => {
  it('answers a provisioned administrator with the exact contract (SEC-ROLE-TC-003)', async () => {
    const admin = await adminClient(1);
    await database.doc(CONFIG).update({
      androidMinBuild: 900,
      iosMinBuild: 901,
      maintenanceEnabled: true,
      maintenanceMessage: 'Bakım',
      internalNote: 'hidden',
    });
    const before = await allDocuments();
    expect(await mobileConfig(admin)).toEqual({
      contractVersion: 1,
      operationId: null,
      serverTime: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/) as unknown,
      data: {
        androidMinBuild: 900,
        iosMinBuild: 901,
        maintenanceEnabled: true,
        maintenanceMessage: 'Bakım',
        configVersion: 1,
        updatedAt: AT.toISOString(),
      },
    });
    expect(await allDocuments()).toEqual(before);

    const unavailable = refusal('TEMPORARILY_UNAVAILABLE', 'unavailable');
    await database.doc(CONFIG).update({ configVersion: 0 });
    expect(await mobileConfig(admin)).toEqual(unavailable);
    await database.doc(CONFIG).delete();
    expect(await mobileConfig(admin)).toEqual(unavailable);
  });

  it('accepts only the WEB envelope with an empty payload', async () => {
    const admin = await adminClient(1);
    const invalid = refusal('INVALID_INPUT', 'invalid-argument');
    for (const data of [
      request(null, {}),
      { ...adminRequest(), client: { platform: 'WEB', buildNumber: 1 } },
      { ...adminRequest(), operationId: operationUuid(1) },
      { ...adminRequest(), role: 'APP_ADMIN' },
      adminRequest({ role: 'APP_ADMIN' }),
      adminRequest({ uid: admin.user.uid }),
    ]) {
      expect(await mobileConfig(admin, data)).toEqual(invalid);
    }
    expect(await mobileConfig(admin, { ...adminRequest(), contractVersion: 2 })).toEqual(
      refusal('INVALID_CONTRACT_VERSION', 'invalid-argument'),
    );
  });

  it('refuses mobile users whatever they claim (SEC-ROLE-TC-002)', async () => {
    expect(await mobileConfig(new TestClient())).toEqual(
      refusal('AUTH_REQUIRED', 'unauthenticated'),
    );
    const user = await readyClient(1);
    // The role is refused first, so a bad request says nothing more.
    for (const data of [adminRequest(), request(null, {}), adminRequest({ role: 'APP_ADMIN' })]) {
      expect(await mobileConfig(user, data)).toEqual(WRONG_ROLE);
    }
    await adminAuth.setCustomUserClaims(user.user.uid, { role: 'APP_ADMIN', admin: true });
    await user.user.getIdToken(true);
    expect(await mobileConfig(user)).toEqual(WRONG_ROLE);
  });

  it('follows the stored account of an open session (SEC-ROLE-TC-005/009)', async () => {
    const admin = await adminClient(1);
    const { uid } = admin.user;
    const user = database.doc(`users/${uid}`);
    const saved = (await user.get()).data() ?? {};
    expect(await mobileConfig(admin)).toEqual(OPEN);

    const internal = refusal('INTERNAL_ERROR', 'internal');
    const future = Math.floor(Date.now() / 1000) + 3600;
    for (const [change, expected] of [
      [{ status: 'SUSPENDED' }, refusal('ACCOUNT_SUSPENDED', 'permission-denied')],
      [{ status: 'DELETING' }, refusal('ACCOUNT_DELETING', 'permission-denied')],
      [{ role: 'USER' }, WRONG_ROLE],
      [{ role: 'OWNER' }, internal],
      [{ status: 'PAUSED' }, internal],
      [{ firstName: 1 }, internal],
      [{ minAuthTimeSec: future }, INVALID_SESSION],
    ] as const) {
      await user.update(change);
      expect(await mobileConfig(admin)).toEqual(expected);
      await user.set(saved);
    }

    await user.delete();
    expect(await mobileConfig(admin)).toEqual(refusal('PROFILE_REQUIRED', 'failed-precondition'));
    await user.set(saved);
    const reservation = database.doc(`usernames/${adminNameOf(1)}`);
    const owner = (await reservation.get()).data() ?? {};
    await reservation.set({ ...owner, uid: 'someone-else' });
    expect(await mobileConfig(admin)).toEqual(internal);
    await reservation.set(owner);
    const deletion = database.doc(`account_deletions/${uid}`);
    await deletion.set({ status: 'PENDING' });
    expect(await mobileConfig(admin)).toEqual(refusal('ACCOUNT_DELETING', 'permission-denied'));
    await deletion.delete();
    expect(await mobileConfig(admin)).toEqual(OPEN);
  });

  it('refuses unverified, revoked, disabled and deleted sessions (SEC-AUTH-TC-008)', async () => {
    const unverified = await adminClient(1, false);
    expect(await mobileConfig(unverified)).toEqual(
      refusal('EMAIL_NOT_VERIFIED', 'permission-denied'),
    );

    const revoked = await adminClient(2);
    // Revocation has a resolution of one second.
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await adminAuth.revokeRefreshTokens(revoked.user.uid);
    expect(await mobileConfig(revoked)).toEqual(INVALID_SESSION);
    await signInWithEmailAndPassword(revoked.auth, adminEmailOf(2), PASSWORD);
    expect(await mobileConfig(revoked)).toEqual(OPEN);

    const disabled = await adminClient(3);
    await adminAuth.updateUser(disabled.user.uid, { disabled: true });
    expect(await mobileConfig(disabled)).toEqual(INVALID_SESSION);

    const deleted = await adminClient(4);
    await adminAuth.deleteUser(deleted.user.uid);
    expect(await mobileConfig(deleted)).toEqual(INVALID_SESSION);
  });

  it('gives an administrator no mobile work (SEC-ROLE-TC-004)', async () => {
    const admin = await adminClient(1);
    const before = await allDocuments();
    const courseId = 'anayasa-hukuku';
    const session = { courseId, topicId: null, requestedCount: 5 };
    const invitation = { courseId, opponentUserId: 'someone', opponentUsername: 'karine_test_002' };
    const calls = [
      ['createUserProfile', request(operationUuid(1), profileInput(1))],
      ['getHomeOverview', request(null, {})],
      ['getPracticeCatalog', request(null, { courseId: null })],
      ['startPracticeSession', request(operationUuid(2), session)],
      ['getDuelLobby', request(null, { incomingCursor: null })],
      ['createDuelInvitation', request(operationUuid(3), invitation)],
      ['joinRankedQueue', request(operationUuid(4), { courseId })],
      ['getMyProfileOverview', request(null, {})],
    ] as const;
    for (const [name, data] of calls) {
      expect([name, await admin.call(name, data)]).toEqual([name, WRONG_ROLE]);
    }
    expect(await admin.sessionState()).toMatchObject({ data: { state: 'ROLE_NOT_ALLOWED' } });
    expect(await allDocuments()).toEqual(before);
  });
});

describe('seed:local -- --admin', () => {
  it('creates a usable administrator with two documents and shows no secret', async () => {
    const { status, output } = runCommand(adminArguments(1));
    expect(status).toBe(0);
    expect(output).toContain('admin created');
    expect(output).not.toContain(PASSWORD);

    const admin = await signIn(adminEmailOf(1));
    const { uid } = admin.user;
    expect(await mobileConfig(admin)).toEqual(OPEN);
    const stored = await allDocuments();
    delete stored[CONFIG];
    const { createdAt } = stored[`usernames/${adminNameOf(1)}`] as { createdAt: Timestamp };
    const profile = { firstName: 'Ada', lastName: 'Yönetici', username: adminNameOf(1) };
    const expected = initialAdminDocuments(uid, profile, createdAt);
    // No public profile, statistics, league or activity exists.
    expect(stored).toEqual({
      [`users/${uid}`]: expected.user,
      [`usernames/${adminNameOf(1)}`]: expected.reservation,
    });

    const [before, accounts] = [await allDocuments(), await allAccounts()];
    const repeated = runCommand(adminArguments(1));
    expect(repeated.status).toBe(1);
    expect(repeated.output).not.toContain(PASSWORD);
    expect(runCommand(adminArguments(2), `${PASSWORD}\nsecond line\n`).status).toBe(1);
    expect(await allDocuments()).toEqual(before);
    expect(await allAccounts()).toEqual(accounts);
  });

  it('never upgrades or takes over an existing user (SEC-ROLE-TC-008)', async () => {
    const user = await readyClient(1);
    const [before, accounts] = [await allDocuments(), await allAccounts()];
    await expect(provision(adminArguments(1, { email: emailOf(1) }))).rejects.toMatchObject({
      code: 'EMAIL_TAKEN',
    });
    const { username } = profileInput(1);
    await expect(provision(adminArguments(1, { username }))).rejects.toMatchObject({
      code: 'USERNAME_TAKEN',
    });
    expect(await allDocuments()).toEqual(before);
    expect(await allAccounts()).toEqual(accounts);
    expect(await user.sessionState()).toMatchObject({ data: { state: 'READY' } });
    expect(await mobileConfig(user)).toEqual(WRONG_ROLE);
  });

  it('gives a contested username to at most one enabled account', async () => {
    const username = adminNameOf(1);
    const results = await Promise.allSettled(
      [1, 2].map((index) => provision(adminArguments(index, { username }))),
    );
    const created = results.flatMap((result) =>
      result.status === 'fulfilled' ? [result.value.uid] : [],
    );
    expect(created).toHaveLength(1);
    const enabled = (await allAccounts()).filter(({ disabled }) => !disabled);
    expect(enabled.map(({ uid }) => uid)).toEqual(created);
    expect((await database.collection('users').get()).docs.map(({ id }) => id)).toEqual(created);
    expect((await database.doc(`usernames/${username}`).get()).data()).toMatchObject({
      uid: created[0],
    });
  });
});
