import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createRequire } from 'node:module';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  buildCallableOptions,
  buildMobileCallableOptions,
} from '../../src/core/contract/callable-options.js';

interface Endpoint {
  readonly region: string;
  readonly minInstances: number;
  readonly maxInstances: number;
  readonly callableTrigger?: object;
  readonly scheduleTrigger?: object;
}

interface Build {
  readonly params: readonly unknown[];
}

/** Internals of the pinned CLI and SDK: the same steps as in a real discovery. */
interface PinnedTools {
  readonly stackToWire: (stack: object) => unknown;
  readonly buildFromV1Alpha1: (
    wire: unknown,
    project: string,
    region: string,
    runtime: string,
  ) => Build;
  readonly resolveBackend: (options: object) => Promise<{
    readonly backend: { readonly endpoints: Record<string, Record<string, Endpoint>> };
  }>;
}

const load = createRequire(__filename);
const functionsRoot = load.resolve('firebase-functions').replace(/lib[\\/].*$/, 'lib/');
const pinned = <T>(path: string) => load(path) as T;

const ENDPOINTS = [
  'abandonPracticeSession',
  'adminCancelAnnouncement',
  'adminCreateAnnouncement',
  'adminGetAnnouncements',
  'adminGetAuditLogs',
  'adminGetMobileConfig',
  'adminGetUser',
  'adminGetUsers',
  'adminPublishAnnouncement',
  'adminSetUserStatus',
  'adminUpdateMobileConfig',
  'advancePracticeQuestion',
  'cancelDuelInvitation',
  'cancelRankedQueue',
  'createDuelInvitation',
  'createUserProfile',
  'ensureLeagueMembership',
  'findDuelOpponent',
  'getAchievementOverview',
  'getDuelHistory',
  'getDuelLobby',
  'getDuelResult',
  'getDuelReview',
  'getDuelState',
  'getHomeOverview',
  'getLeagueHistory',
  'getLeagueOverview',
  'getMyProfileOverview',
  'getNotificationTarget',
  'getNotificationUnreadCount',
  'getNotifications',
  'getPracticeCatalog',
  'getPracticeHistory',
  'getPracticeReview',
  'getPracticeSession',
  'getRankedQueueStatus',
  'getSessionState',
  'joinRankedQueue',
  'markAllNotificationsRead',
  'markNotificationRead',
  'openDuelQuestion',
  'respondToDuelInvitation',
  'startPracticeSession',
  'submitDuelAnswer',
  'submitPracticeAnswer',
  'syncDuelState',
  'updateMyProfile',
];

/** Scheduled, so nobody can call them. */
const WORKERS = ['runAdminMaintenance', 'runLeagueMaintenance'];

/** Discovers the real entry point and resolves it with the pinned CLI. */
async function discover(projectId: string, emulator: boolean, userEnvs: object) {
  vi.resetModules();
  vi.stubEnv('FUNCTIONS_EMULATOR', emulator ? 'true' : undefined);
  const callables = (await import('../../src/index.js')) as Record<string, { __endpoint: object }>;
  const { region, enforceAppCheck } = buildMobileCallableOptions(process.env);
  const { stackToWire } = pinned<PinnedTools>(`${functionsRoot}runtime/manifest.js`);
  const wire = stackToWire({
    specVersion: 'v1alpha1',
    requiredAPIs: [],
    extensions: {},
    params: [region, enforceAppCheck].flatMap((option) =>
      typeof option === 'object' ? [(option as unknown as { toSpec(): object }).toSpec()] : [],
    ),
    endpoints: Object.fromEntries(
      Object.entries(callables).map(([name, callable]) => [
        name,
        { ...callable.__endpoint, entryPoint: name },
      ]),
    ),
  });
  const cli = 'firebase-tools/lib/deploy/functions/';
  const build = pinned<PinnedTools>(`${cli}runtimes/discovery/v1alpha1.js`).buildFromV1Alpha1(
    wire,
    projectId,
    'us-central1',
    'nodejs22',
  );
  const { backend } = await pinned<PinnedTools>(`${cli}build.js`).resolveBackend({
    build,
    firebaseConfig: { projectId },
    userEnvs,
    codebase: 'default',
    // A missing value fails here instead of asking for it.
    nonInteractive: true,
    isEmulator: emulator,
  });
  return { params: build.params, endpoints: backend.endpoints };
}

/** The 47 callables and, apart from them, the two scheduled workers. */
function expectEndpoints(endpoints: Record<string, Endpoint>): void {
  const namesWith = (trigger: 'callableTrigger' | 'scheduleTrigger') =>
    Object.keys(endpoints)
      .filter((name) => endpoints[name]?.[trigger] !== undefined)
      .sort();
  expect(namesWith('callableTrigger')).toEqual(ENDPOINTS);
  expect(namesWith('scheduleTrigger')).toEqual(WORKERS);
  expect(Object.keys(endpoints)).toHaveLength(ENDPOINTS.length + WORKERS.length);
}

describe('callable options (CLOUD-TC-006)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('limits instances and leaves App Check off in both environments', () => {
    for (const environment of [{}, { FUNCTIONS_EMULATOR: 'true' }]) {
      expect(buildCallableOptions(environment)).toMatchObject({
        minInstances: 0,
        maxInstances: 1,
        enforceAppCheck: false,
      });
    }
  });

  it('keeps every endpoint in the local region without a parameter', async () => {
    const { params, endpoints } = await discover('demo-karine-test', true, {});
    expect(params).toEqual([]);
    expect(Object.keys(endpoints)).toEqual(['us-central1']);
    const local = endpoints['us-central1'] ?? {};
    expectEndpoints(local);
    for (const endpoint of Object.values(local)) {
      expect(endpoint).toMatchObject({ minInstances: 0, maxInstances: 1 });
    }
  });

  it('puts every endpoint in the dev region given by the parameter', async () => {
    const { params, endpoints } = await discover('karine-dev', false, {
      KARINE_FUNCTIONS_REGION: 'europe-west3',
      KARINE_MOBILE_APP_CHECK: 'false',
    });
    expect(params).toMatchObject([
      { name: 'KARINE_FUNCTIONS_REGION', default: 'us-central1' },
      { name: 'KARINE_MOBILE_APP_CHECK', default: false, type: 'boolean' },
    ]);
    expect(Object.keys(endpoints)).toEqual(['europe-west3']);
    const dev = endpoints['europe-west3'] ?? {};
    expectEndpoints(dev);
    for (const endpoint of Object.values(dev)) {
      expect(endpoint).toMatchObject({ minInstances: 0, maxInstances: 1 });
    }
  });
});

describe('scheduled workers (CLOUD2-TC-005)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('run once a minute, one at a time, without a retry', async () => {
    const { endpoints } = await discover('karine-dev', false, {
      KARINE_FUNCTIONS_REGION: 'europe-west3',
      KARINE_MOBILE_APP_CHECK: 'false',
    });
    for (const name of WORKERS) {
      expect(endpoints['europe-west3']?.[name]).toMatchObject({
        minInstances: 0,
        maxInstances: 1,
        concurrency: 1,
        timeoutSeconds: 90,
        scheduleTrigger: {
          schedule: '* * * * *',
          timeZone: 'Etc/UTC',
          retryConfig: { retryCount: 0 },
        },
      });
    }
  });

  it('refuse every runtime but the dev project before any access', async () => {
    vi.resetModules();
    vi.stubEnv('FUNCTIONS_EMULATOR', 'true');
    vi.stubEnv('KARINE_ENV', undefined);
    const functions = (await import('../../src/index.js')) as unknown as Record<
      string,
      { run: (event: object) => Promise<void> }
    >;
    for (const name of WORKERS) {
      await expect(functions[name]?.run({})).rejects.toThrow('KARINE_ENV does not match');
    }
  });
});

describe('App Check (CLOUD2-TC-009)', () => {
  let server: Server | undefined;

  afterEach(() => {
    server?.close();
    vi.unstubAllEnvs();
  });

  /** The deployed entry point behind HTTP, with the handler of the real SDK. */
  async function serve(appCheck: string | undefined, isEmulator = false) {
    vi.resetModules();
    const environment = {
      FUNCTIONS_EMULATOR: isEmulator ? 'true' : undefined,
      KARINE_ENV: 'dev',
      KARINE_FUNCTIONS_REGION: 'europe-west3',
      KARINE_MOBILE_APP_CHECK: appCheck,
      FIREBASE_CONFIG: '{"projectId":"karine-dev"}',
      GCLOUD_PROJECT: undefined,
    };
    for (const [name, value] of Object.entries(environment)) {
      vi.stubEnv(name, value);
    }
    const functions = (await import('../../src/index.js')) as unknown as Record<
      string,
      (request: unknown, response: unknown) => void
    >;
    const express = pinned<{
      (): {
        use: (handler: unknown) => void;
        post: (path: string, handler: (request: Named, response: unknown) => void) => void;
        listen: (port: number, host: string, done: () => void) => Server;
      };
      json: () => unknown;
    }>('express');
    interface Named {
      readonly params: { readonly name: string };
    }
    const app = express();
    app.use(express.json());
    app.post('/:name', (request, response) => {
      functions[request.params.name]?.(request, response);
    });
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server?.address() as AddressInfo;
    return async (name: string, headers: Record<string, string> = {}) => {
      const response = await fetch(`http://127.0.0.1:${String(port)}/${name}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: '{"data":{}}',
      });
      const { error } = (await response.json()) as {
        error: { status: string; details?: { appCode: string } };
      };
      return { status: response.status, error };
    };
  }

  const isAdmin = (name: string) => name.startsWith('admin');

  it('stops a mobile call without a valid token, and no admin call', async () => {
    const call = await serve('true');
    expect(ENDPOINTS.filter(isAdmin)).toHaveLength(10);
    for (const name of ENDPOINTS) {
      for (const headers of [{}, { 'x-firebase-appcheck': 'invalid' }]) {
        const { status, error } = await call(name, headers);
        expect(status).toBe(401);
        // The platform answers without details; our own guard has a code.
        expect(error.details?.appCode, name).toBe(isAdmin(name) ? 'AUTH_REQUIRED' : undefined);
      }
    }
  });

  it('leaves every call to its own guard while it is off', async () => {
    const call = await serve('false');
    for (const name of ENDPOINTS) {
      expect((await call(name)).error.details?.appCode, name).toBe('AUTH_REQUIRED');
    }
  });

  it('closes every call when the setting is missing or mistyped', async () => {
    for (const value of [undefined, '', 'TRUE', '1']) {
      const call = await serve(value);
      for (const name of ['getHomeOverview', 'adminGetMobileConfig']) {
        expect((await call(name)).error.details?.appCode).toBe('INTERNAL_ERROR');
      }
      server?.close();
    }
  });

  it('is never enforced in the emulator', () => {
    const options = buildMobileCallableOptions({
      FUNCTIONS_EMULATOR: 'true',
      KARINE_MOBILE_APP_CHECK: 'true',
    });
    expect(options.enforceAppCheck).toBe(false);
  });
});
