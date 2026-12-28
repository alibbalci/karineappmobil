import { deleteApp, initializeApp } from 'firebase/app';
import type { Auth as ClientAuth, User } from 'firebase/auth';
import {
  applyActionCode,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth as getClientAuth,
  sendEmailVerification,
  signInAnonymously,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import {
  connectFunctionsEmulator,
  FunctionsError,
  getFunctions,
  httpsCallable,
} from 'firebase/functions';
import {
  deleteApp as deleteAdminApp,
  initializeApp as initializeAdminApp,
} from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { assertLocalEnvironment, LOCAL_PROJECT_ID } from '../../src/core/auth/local-environment.js';
import { key } from '../../src/core/keys/key.js';
import {
  completeRecords,
  emailOf,
  operationUuid,
  PASSWORD,
  profileInput,
} from '../fixtures/accounts.js';
import { latestOobCode, resetEmulators } from '../fixtures/emulator.js';

assertLocalEnvironment(process.env);

const adminApp = initializeAdminApp({ projectId: LOCAL_PROJECT_ID }, 'test-admin');
const adminAuth = getAuth(adminApp);
const database = getFirestore(adminApp);

/** One independent installation of the client SDK. */
class TestClient {
  static #created: TestClient[] = [];
  readonly #app = initializeApp(
    { projectId: LOCAL_PROJECT_ID, apiKey: 'demo-key' },
    `client-${String(TestClient.#created.length)}-${String(Date.now())}`,
  );
  readonly auth: ClientAuth = getClientAuth(this.#app);
  readonly #functions = getFunctions(this.#app, 'us-central1');

  constructor() {
    connectAuthEmulator(this.auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFunctionsEmulator(this.#functions, '127.0.0.1', 5001);
    TestClient.#created.push(this);
  }

  static async disposeAll(): Promise<void> {
    await Promise.all(TestClient.#created.splice(0).map((client) => deleteApp(client.#app)));
  }

  get user(): User {
    const { currentUser } = this.auth;
    if (currentUser === null) {
      throw new Error('signed out');
    }
    return currentUser;
  }

  /** The response body, or the error's transport code and details. */
  async call(name: string, data: unknown): Promise<unknown> {
    try {
      return (await httpsCallable(this.#functions, name)(data)).data;
    } catch (error) {
      if (error instanceof FunctionsError) {
        return { transport: error.code, details: error.details };
      }
      throw error;
    }
  }

  createProfile(operation: number, input: unknown = profileInput(1)): Promise<unknown> {
    return this.call('createUserProfile', request(operationUuid(operation), input));
  }

  sessionState(): Promise<unknown> {
    return this.call('getSessionState', request(null, {}));
  }
}

function request(operationId: string | null, payload: unknown) {
  return {
    contractVersion: 1,
    operationId,
    client: { platform: 'ANDROID', buildNumber: 1 },
    payload,
  };
}

async function signUp(index: number): Promise<TestClient> {
  const client = new TestClient();
  await createUserWithEmailAndPassword(client.auth, emailOf(index), PASSWORD);
  return client;
}

/** An account with a complete profile and a fresh, verified token. */
async function readyClient(index: number): Promise<TestClient> {
  const client = await signUp(index);
  await client.createProfile(index, profileInput(index));
  await adminAuth.updateUser(client.user.uid, { emailVerified: true });
  await client.user.getIdToken(true);
  return client;
}

const refusal = (appCode: string, transport: string) => ({
  transport: `functions/${transport}`,
  details: expect.objectContaining({ appCode }) as unknown,
});

const created = (profileStatus: string, nextState: string) =>
  expect.objectContaining({ data: { profileStatus, nextState } }) as unknown;

const session = (state: string, profileComplete: boolean, emailVerified: boolean) =>
  expect.objectContaining({ data: { state, profileComplete, emailVerified } }) as unknown;

const BUSINESS_COLLECTIONS = [
  'users',
  'public_profiles',
  'usernames',
  'user_statistics',
  'api_operations',
];

/** Everything stored, by path, with comparable values. */
async function storedDocuments(): Promise<Record<string, unknown>> {
  const collections = await Promise.all(
    BUSINESS_COLLECTIONS.map((name) => database.collection(name).get()),
  );
  return Object.fromEntries(
    collections.flatMap(({ docs }) => docs.map((doc) => [doc.ref.path, doc.data()])),
  );
}

beforeEach(resetEmulators);
afterEach(() => TestClient.disposeAll());
afterAll(async () => {
  await resetEmulators();
  await deleteAdminApp(adminApp);
});

describe('createUserProfile', () => {
  it('commits four documents and one operation together (API-AUTH-TC-001)', async () => {
    const client = await signUp(1);
    const { uid } = client.user;
    expect(await client.sessionState()).toEqual(session('PROFILE_REQUIRED', false, false));

    const response = await client.createProfile(1, { ...profileInput(1), firstName: ' Ada\u00a0' });
    expect(response).toEqual({
      contractVersion: 1,
      operationId: operationUuid(1),
      serverTime: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/) as unknown,
      data: { profileStatus: 'CREATED', nextState: 'EMAIL_VERIFICATION_REQUIRED' },
    });

    const stored = await storedDocuments();
    const operationPath = `api_operations/${key('api-operation', uid, operationUuid(1))}`;
    expect(Object.keys(stored).sort()).toEqual(
      [
        operationPath,
        `public_profiles/${uid}`,
        `user_statistics/${uid}`,
        'usernames/karine_test_001',
        `users/${uid}`,
      ].sort(),
    );
    const at = (stored['usernames/karine_test_001'] as { createdAt: unknown }).createdAt;
    expect(at).toBeInstanceOf(Timestamp);
    const expected = completeRecords(uid, 1, at);
    expect(stored[`users/${uid}`]).toEqual(expected.user);
    expect(stored[`public_profiles/${uid}`]).toEqual(expected.publicProfile);
    expect(stored[`user_statistics/${uid}`]).toEqual(expected.statistics);
    expect(stored['usernames/karine_test_001']).toEqual(expected.reservation);
    expect(stored[operationPath]).toEqual({
      actorUserId: uid,
      operationId: operationUuid(1),
      functionName: 'createUserProfile',
      contractVersion: 1,
      payloadHash: expect.stringMatching(/^[0-9a-f]{64}$/) as unknown,
      status: 'SUCCEEDED',
      resourceType: 'PROFILE',
      resourceId: uid,
      resultMeta: { profileStatus: 'CREATED' },
      errorCode: null,
      createdAt: at,
      updatedAt: at,
      completedAt: at,
    });
    expect(JSON.stringify(stored)).not.toMatch(/example\.test|Test1234/);
  });

  it('gives a contested username to exactly one account (API-AUTH-TC-002)', async () => {
    const [first, second] = await Promise.all([signUp(1), signUp(2)]);
    const results = await Promise.all([first.createProfile(1), second.createProfile(2)]);

    const winner = results.findIndex((result) => !Object.hasOwn(result as object, 'transport'));
    expect(results[winner]).toEqual(created('CREATED', 'EMAIL_VERIFICATION_REQUIRED'));
    const loser = results[1 - winner];
    expect(loser).toEqual(refusal('USERNAME_TAKEN', 'already-exists'));

    const [winnerUid, loserUid] =
      winner === 0 ? [first.user.uid, second.user.uid] : [second.user.uid, first.user.uid];
    expect(JSON.stringify(loser)).not.toContain(winnerUid);
    const stored = await storedDocuments();
    expect(Object.keys(stored)).toHaveLength(5);
    expect(stored['usernames/karine_test_001']).toMatchObject({ uid: winnerUid });
    expect(JSON.stringify(stored)).not.toContain(loserUid);
  });

  it('is idempotent for one account (API-AUTH-TC-003, TC-AUTH-004)', async () => {
    const client = await signUp(1);
    const parallel = await Promise.all([client.createProfile(1), client.createProfile(1)]);
    expect(parallel).toContainEqual(created('CREATED', 'EMAIL_VERIFICATION_REQUIRED'));
    expect(parallel).toContainEqual(created('ALREADY_CREATED', 'EMAIL_VERIFICATION_REQUIRED'));
    const before = await storedDocuments();

    expect(await client.createProfile(1)).toEqual(
      created('ALREADY_CREATED', 'EMAIL_VERIFICATION_REQUIRED'),
    );
    expect(await client.createProfile(1, profileInput(2))).toEqual(
      refusal('OPERATION_ID_REUSED', 'failed-precondition'),
    );
    expect(await client.createProfile(2, profileInput(2))).toEqual(
      refusal('PROFILE_ALREADY_CREATED', 'already-exists'),
    );
    expect(await storedDocuments()).toEqual(before);

    // A new operation with the same values adds only its own record.
    expect(await client.createProfile(3)).toEqual(
      created('ALREADY_CREATED', 'EMAIL_VERIFICATION_REQUIRED'),
    );
    const after = await storedDocuments();
    expect(after).toMatchObject(before);
    expect(Object.keys(after)).toHaveLength(6);
  });

  it('refuses malformed and injected requests without a write (SEC-AUTH-TC-011)', async () => {
    const client = await signUp(1);
    for (const extra of [
      ...['uid', 'role', 'email', 'password', 'membershipPlan', 'emailVerified', 'createdAt'],
    ]) {
      const result = await client.createProfile(1, { ...profileInput(1), [extra]: 'x' });
      expect(result).toEqual(refusal('INVALID_INPUT', 'invalid-argument'));
    }
    expect(await client.createProfile(1, { ...profileInput(1), username: 'Ali' })).toEqual({
      transport: 'functions/invalid-argument',
      details: {
        appCode: 'INVALID_INPUT',
        operationId: operationUuid(1),
        fieldErrors: { username: 'INVALID_FORMAT' },
        retryAfterSeconds: null,
      },
    });
    const valid = request(operationUuid(1), profileInput(1));
    expect(await client.call('createUserProfile', { ...valid, contractVersion: 2 })).toEqual(
      refusal('INVALID_CONTRACT_VERSION', 'invalid-argument'),
    );
    const web = { ...valid, client: { platform: 'WEB', buildNumber: 1 } };
    expect(await client.call('createUserProfile', web)).toEqual(
      refusal('INVALID_INPUT', 'invalid-argument'),
    );
    expect(await storedDocuments()).toEqual({});
  });

  it('refuses callers without a password account (API-AUTH-TC-004)', async () => {
    const client = new TestClient();
    expect(await client.createProfile(1)).toEqual(refusal('AUTH_REQUIRED', 'unauthenticated'));
    expect(await client.sessionState()).toEqual(refusal('AUTH_REQUIRED', 'unauthenticated'));
    await signInAnonymously(client.auth);
    expect(await client.createProfile(1)).toEqual(refusal('SESSION_INVALID', 'unauthenticated'));
    expect(await storedDocuments()).toEqual({});
  });
});

describe('getSessionState', () => {
  it('becomes ready only with a refreshed verified token (SEC-AUTH-TC-006)', async () => {
    const client = await signUp(1);
    await client.createProfile(1);
    expect(await client.sessionState()).toEqual(
      session('EMAIL_VERIFICATION_REQUIRED', true, false),
    );

    await sendEmailVerification(client.user);
    await applyActionCode(client.auth, await latestOobCode(emailOf(1), 'VERIFY_EMAIL'));
    // The record is verified now, but this token still carries the old claim.
    expect((await adminAuth.getUser(client.user.uid)).emailVerified).toBe(true);
    expect(await client.sessionState()).toEqual(
      session('EMAIL_VERIFICATION_REQUIRED', true, false),
    );

    await client.user.getIdToken(true);
    expect(await client.sessionState()).toEqual(session('READY', true, true));
    expect(await client.createProfile(1)).toEqual(created('ALREADY_CREATED', 'READY'));
  });

  it('reports blocked accounts and stops their writes (SEC-AUTH-TC-007, API-AUTH-TC-008)', async () => {
    const client = await readyClient(1);
    const user = database.doc(`users/${client.user.uid}`);
    const block = async (change: object, state: string) => {
      await user.update(change);
      const before = await storedDocuments();
      expect(await client.sessionState()).toEqual(session(state, true, true));
      expect(await client.createProfile(9)).toEqual(refusal(state, 'permission-denied'));
      expect(await storedDocuments()).toEqual(before);
    };
    await block({ role: 'APP_ADMIN' }, 'ROLE_NOT_ALLOWED');
    await block({ status: 'SUSPENDED' }, 'ACCOUNT_SUSPENDED');
    await block({ status: 'DELETING' }, 'ACCOUNT_DELETING');
  });

  it('honours a deletion lock even without a profile (TC-AUTH-005)', async () => {
    const client = await signUp(1);
    await database.doc(`account_deletions/${client.user.uid}`).set({ status: 'PENDING' });
    expect(await client.sessionState()).toEqual(session('ACCOUNT_DELETING', false, false));
    expect(await client.createProfile(1)).toEqual(refusal('ACCOUNT_DELETING', 'permission-denied'));
    expect(await storedDocuments()).toEqual({});
  });

  it('never repairs or accepts inconsistent records (API-AUTH-TC-009)', async () => {
    const client = await readyClient(1);
    for (const path of [
      'usernames/karine_test_001',
      `public_profiles/${client.user.uid}`,
      `user_statistics/${client.user.uid}`,
      `users/${client.user.uid}`,
    ]) {
      const document = database.doc(path);
      const saved = (await document.get()).data() ?? {};
      await document.delete();
      const before = await storedDocuments();
      expect(await client.sessionState()).toEqual(refusal('INTERNAL_ERROR', 'internal'));
      expect(await client.createProfile(9)).toEqual(refusal('INTERNAL_ERROR', 'internal'));
      expect(await storedDocuments()).toEqual(before);
      await document.set(saved);
    }
    expect(await client.sessionState()).toEqual(session('READY', true, true));
  });

  it('refuses stale, revoked, disabled and deleted sessions (SEC-AUTH-TC-008)', async () => {
    const stale = await readyClient(1);
    const future = Math.floor(Date.now() / 1000) + 3600;
    await database.doc(`users/${stale.user.uid}`).update({ minAuthTimeSec: future });
    const invalid = refusal('SESSION_INVALID', 'unauthenticated');
    expect(await stale.sessionState()).toEqual(invalid);

    const revoked = await readyClient(2);
    // Revocation has a resolution of one second.
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await adminAuth.revokeRefreshTokens(revoked.user.uid);
    expect(await revoked.sessionState()).toEqual(invalid);
    await signInWithEmailAndPassword(revoked.auth, emailOf(2), PASSWORD);
    expect(await revoked.sessionState()).toEqual(session('READY', true, true));

    const disabled = await readyClient(3);
    await adminAuth.updateUser(disabled.user.uid, { disabled: true });
    expect(await disabled.sessionState()).toEqual(invalid);

    const deleted = await readyClient(4);
    await adminAuth.deleteUser(deleted.user.uid);
    expect(await deleted.sessionState()).toEqual(invalid);
  });
});
