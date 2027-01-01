import { describe, expect, it } from 'vitest';

import { assertLocalEnvironment } from '../../src/core/auth/local-environment.js';
import {
  assertAppProject,
  requireDevRuntimeProject,
  requireRuntimeProject,
  RuntimeEnvironmentError,
} from '../../src/core/auth/runtime-environment.js';
import type { CallableDependencies } from '../../src/core/contract/callable-boundary.js';
import { runCallable } from '../../src/core/contract/callable-boundary.js';

type Environment = Record<string, string | undefined>;

const LOCAL: Environment = {
  GCLOUD_PROJECT: 'demo-karine-test',
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
  FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
};
const DEV: Environment = {
  KARINE_ENV: 'dev',
  KARINE_FUNCTIONS_REGION: 'europe-west3',
  KARINE_MOBILE_APP_CHECK: 'false',
  FIREBASE_CONFIG: '{"projectId":"karine-dev"}',
};

describe('runtime environment (CLOUD-TC-005)', () => {
  it('accepts the local emulators and the dev project', () => {
    expect(requireRuntimeProject(LOCAL)).toBe('demo-karine-test');
    expect(
      requireRuntimeProject({
        ...LOCAL,
        FUNCTIONS_EMULATOR: 'true',
        FIREBASE_CONFIG: '{"projectId":"demo-karine-test"}',
      }),
    ).toBe('demo-karine-test');
    expect(requireRuntimeProject(DEV)).toBe('karine-dev');
    expect(
      requireRuntimeProject({
        ...DEV,
        GCLOUD_PROJECT: 'karine-dev',
        GCP_PROJECT: 'karine-dev',
        GOOGLE_CLOUD_PROJECT: 'karine-dev',
        FIRESTORE_EMULATOR_HOST: '',
      }),
    ).toBe('karine-dev');
  });

  it.each<[string, Environment]>([
    ['nothing', {}],
    ['another local project', { ...LOCAL, GCLOUD_PROJECT: 'karine-dev' }],
    ['no Auth emulator', { ...LOCAL, FIREBASE_AUTH_EMULATOR_HOST: undefined }],
    ['another Firestore host', { ...LOCAL, FIRESTORE_EMULATOR_HOST: 'localhost:8080' }],
    ['local with the dev region', { ...LOCAL, KARINE_FUNCTIONS_REGION: 'europe-west3' }],
    ['local with the dev config', { ...LOCAL, FIREBASE_CONFIG: DEV.FIREBASE_CONFIG }],
    ['local marked as dev', { ...LOCAL, KARINE_ENV: 'dev' }],
    ['everything mixed', { ...LOCAL, ...DEV }],
    ['dev without its mark', { ...DEV, KARINE_ENV: undefined }],
    ['an empty mark', { ...DEV, KARINE_ENV: '' }],
    ['prod', { ...DEV, KARINE_ENV: 'prod' }],
    ['the local mark', { ...LOCAL, KARINE_ENV: 'local' }],
    ['no region', { ...DEV, KARINE_FUNCTIONS_REGION: undefined }],
    ['the local region', { ...DEV, KARINE_FUNCTIONS_REGION: 'us-central1' }],
    ['no config', { ...DEV, FIREBASE_CONFIG: undefined }],
    ['an empty config', { ...DEV, FIREBASE_CONFIG: '' }],
    ['a broken config', { ...DEV, FIREBASE_CONFIG: '{karine-dev' }],
    ['a null config', { ...DEV, FIREBASE_CONFIG: 'null' }],
    ['a text config', { ...DEV, FIREBASE_CONFIG: '"karine-dev"' }],
    ['a config without a project', { ...DEV, FIREBASE_CONFIG: '{}' }],
    ['a prod config', { ...DEV, FIREBASE_CONFIG: '{"projectId":"karine-prod"}' }],
    ['another GCLOUD_PROJECT', { ...DEV, GCLOUD_PROJECT: 'karine-prod' }],
    ['another GCP_PROJECT', { ...DEV, GCP_PROJECT: 'demo-karine-test' }],
    ['another GOOGLE_CLOUD_PROJECT', { ...DEV, GOOGLE_CLOUD_PROJECT: 'other' }],
    ['dev in the Functions emulator', { ...DEV, FUNCTIONS_EMULATOR: 'true' }],
    ['dev on the Auth emulator', { ...DEV, FIREBASE_AUTH_EMULATOR_HOST: 'x' }],
    ['dev on the Firestore emulator', { ...DEV, FIRESTORE_EMULATOR_HOST: 'x' }],
    ['dev on the Storage emulator', { ...DEV, FIREBASE_STORAGE_EMULATOR_HOST: 'x' }],
    ['dev on a Storage host', { ...DEV, STORAGE_EMULATOR_HOST: 'x' }],
    ['dev on the Database emulator', { ...DEV, FIREBASE_DATABASE_EMULATOR_HOST: 'x' }],
    ['dev without the App Check setting', { ...DEV, KARINE_MOBILE_APP_CHECK: undefined }],
    ['an empty App Check setting', { ...DEV, KARINE_MOBILE_APP_CHECK: '' }],
    ['a mistyped App Check setting', { ...DEV, KARINE_MOBILE_APP_CHECK: 'True' }],
    ['local with the App Check setting', { ...LOCAL, KARINE_MOBILE_APP_CHECK: 'false' }],
  ])('refuses %s', (_name, environment) => {
    expect(() => requireRuntimeProject(environment)).toThrow('does not match');
  });

  it('gives the scheduled workers the dev project only (CLOUD2-TC-005)', () => {
    expect(requireDevRuntimeProject({ ...DEV, KARINE_MOBILE_APP_CHECK: 'true' })).toBe(
      'karine-dev',
    );
    for (const environment of [LOCAL, { ...LOCAL, FUNCTIONS_EMULATOR: 'true' }, {}]) {
      expect(() => requireDevRuntimeProject(environment)).toThrow('KARINE_ENV');
    }
    expect(() => requireDevRuntimeProject({ ...DEV, FUNCTIONS_EMULATOR: 'true' })).toThrow(
      'FUNCTIONS_EMULATOR',
    );
  });

  it('refuses an Admin SDK app of another project', () => {
    assertAppProject('karine-dev', 'karine-dev');
    for (const projectId of [undefined, 'karine-prod', 'demo-karine-test']) {
      expect(() => {
        assertAppProject(projectId, 'karine-dev');
      }).toThrow(RuntimeEnvironmentError);
    }
  });

  it('keeps the dev environment away from the local scripts (CLOUD-TC-004)', () => {
    expect(() => {
      assertLocalEnvironment({ ...DEV, GCLOUD_PROJECT: 'karine-dev' });
    }).toThrow('GCLOUD_PROJECT');
  });

  it('stops before identity and data, whatever the request claims', async () => {
    const reached: string[] = [];
    const dependencies: CallableDependencies = {
      assertEnvironment: () => {
        requireRuntimeProject({ ...DEV, FIREBASE_CONFIG: '{"projectId":"karine-prod"}' });
      },
      verifyIdentity: () => {
        reached.push('identity');
        return Promise.reject(new Error('unreachable'));
      },
      now: () => new Date(0),
      log: () => undefined,
    };
    const claims = { ...DEV, projectId: 'karine-dev', client: { platform: 'WEB' } };
    await expect(
      runCallable('probe', { auth: { rawToken: 'token' }, data: claims }, dependencies, () => {
        reached.push('data');
        return Promise.resolve(null);
      }),
    ).rejects.toMatchObject({ message: 'INTERNAL_ERROR' });
    expect(reached).toEqual([]);
  });
});
