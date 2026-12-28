import { deleteApp, initializeApp } from 'firebase/app';
import type { Auth as ClientAuth, User } from 'firebase/auth';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth as getClientAuth,
} from 'firebase/auth';
import {
  connectFunctionsEmulator,
  FunctionsError,
  getFunctions,
  httpsCallable,
} from 'firebase/functions';
import { initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { expect } from 'vitest';

import { assertLocalEnvironment, LOCAL_PROJECT_ID } from '../../src/core/auth/local-environment.js';
import { emailOf, operationUuid, PASSWORD, profileInput } from './accounts.js';

assertLocalEnvironment(process.env);

export const adminApp = initializeAdminApp({ projectId: LOCAL_PROJECT_ID }, 'test-admin');
export const adminAuth = getAuth(adminApp);
export const database = getFirestore(adminApp);

/** One independent installation of the client SDK. */
export class TestClient {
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

export function request(operationId: string | null, payload: unknown) {
  return {
    contractVersion: 1,
    operationId,
    client: { platform: 'ANDROID', buildNumber: 1 },
    payload,
  };
}

export async function signUp(index: number): Promise<TestClient> {
  const client = new TestClient();
  await createUserWithEmailAndPassword(client.auth, emailOf(index), PASSWORD);
  return client;
}

/** An account with a complete profile and a fresh, verified token. */
export async function readyClient(index: number): Promise<TestClient> {
  const client = await signUp(index);
  await client.createProfile(index, profileInput(index));
  await adminAuth.updateUser(client.user.uid, { emailVerified: true });
  await client.user.getIdToken(true);
  return client;
}

export const refusal = (appCode: string, transport: string) => ({
  transport: `functions/${transport}`,
  details: expect.objectContaining({ appCode }) as unknown,
});
