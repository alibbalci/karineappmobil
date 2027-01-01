import { createRequire } from 'node:module';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildCallableOptions } from '../../src/core/contract/callable-options.js';

interface Endpoint {
  readonly region: string;
  readonly minInstances: number;
  readonly maxInstances: number;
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

/** Discovers the real entry point and resolves it with the pinned CLI. */
async function discover(projectId: string, emulator: boolean, userEnvs: object) {
  vi.resetModules();
  vi.stubEnv('FUNCTIONS_EMULATOR', emulator ? 'true' : undefined);
  const callables = (await import('../../src/index.js')) as Record<string, { __endpoint: object }>;
  const region = buildCallableOptions(process.env).region;
  const { stackToWire } = pinned<PinnedTools>(`${functionsRoot}runtime/manifest.js`);
  const wire = stackToWire({
    specVersion: 'v1alpha1',
    requiredAPIs: [],
    extensions: {},
    params:
      typeof region === 'string' ? [] : [(region as unknown as { toSpec(): object }).toSpec()],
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
    expect(Object.keys(local).sort()).toEqual(ENDPOINTS);
    for (const endpoint of Object.values(local)) {
      expect(endpoint).toMatchObject({ minInstances: 0, maxInstances: 1 });
    }
  });

  it('puts every endpoint in the dev region given by the parameter', async () => {
    const { params, endpoints } = await discover('karine-dev', false, {
      KARINE_FUNCTIONS_REGION: 'europe-west3',
    });
    expect(params).toMatchObject([{ name: 'KARINE_FUNCTIONS_REGION', default: 'us-central1' }]);
    expect(Object.keys(endpoints)).toEqual(['europe-west3']);
    const dev = endpoints['europe-west3'] ?? {};
    expect(Object.keys(dev).sort()).toEqual(ENDPOINTS);
    for (const endpoint of Object.values(dev)) {
      expect(endpoint).toMatchObject({ minInstances: 0, maxInstances: 1 });
    }
  });
});
