import type { HttpsError } from 'firebase-functions/v2/https';
import { describe, expect, it } from 'vitest';

import { assertLocalEnvironment } from '../../src/core/auth/local-environment.js';
import { toIdentityError } from '../../src/core/auth/verified-identity.js';
import type {
  CallableDependencies,
  OperationLog,
} from '../../src/core/contract/callable-boundary.js';
import { runCallable } from '../../src/core/contract/callable-boundary.js';
import { AppError, toAppError } from '../../src/core/errors/app-error.js';
import { key } from '../../src/core/keys/key.js';
import { canonicalJson, payloadHash } from '../../src/core/keys/payload-hash.js';
import { operationUuid, T0 } from '../fixtures/accounts.js';

describe('key (PDD-10 4.4.1)', () => {
  it('matches the published vectors', () => {
    expect(key('practice-answer', 'session-1', 0)).toBe(
      '052a2ddc9af7d8b5f5044cc2ab6ab125422312b5690cc000b3432f4728f9290c',
    );
    expect(key('example', 'Türkçe', 0)).toBe(
      '9434221d0294827436be9bd07b1cc1d68ce43f848f0480c4068a99a34d8490c7',
    );
  });

  it('keeps part boundaries apart and folds negative zero', () => {
    expect(key('a', 'bc')).not.toBe(key('ab', 'c'));
    expect(key('a', -0)).toBe(key('a', 0));
  });

  it('refuses unsafe numbers and broken Unicode', () => {
    for (const part of [1.5, NaN, Number.MAX_SAFE_INTEGER + 1, '\udc00']) {
      expect(() => key('a', part)).toThrow(TypeError);
    }
  });
});

describe('payload hash (PDD-10 4.4.2)', () => {
  const hash = '052886a5a4fc48a7167cc5e09a9191c5e0ae20d3013c42692c378385f787ea2f';

  it('matches the published vectors in any key order', () => {
    expect(
      payloadHash('startPracticeSession', 1, {
        courseId: 'course-test-a',
        requestedCount: 5,
        topicId: null,
      }),
    ).toBe(hash);
    expect(
      payloadHash('startPracticeSession', 1, {
        topicId: null,
        requestedCount: 5,
        courseId: 'course-test-a',
      }),
    ).toBe(hash);
    expect(
      payloadHash('startPracticeSession', 1, {
        courseId: 'course-test-a',
        requestedCount: 10,
        topicId: null,
      }),
    ).toBe('88af51808488d6751a0101411dc72c0c6917c713e06559fb7ed6c5bcbdc81731');
  });

  it('keeps list order and nesting', () => {
    expect(canonicalJson({ b: [2, 1, { d: true, c: 'ş' }], a: null })).toBe(
      '{"a":null,"b":[2,1,{"c":"ş","d":true}]}',
    );
  });

  it('refuses everything that is not plain JSON', () => {
    const sparse: unknown[] = [];
    sparse.length = 1;
    for (const value of [undefined, NaN, Infinity, 2 ** 53, 1n, new Date(0), new Map(), sparse]) {
      expect(() => canonicalJson({ value })).toThrow(TypeError);
    }
    expect(() => payloadHash('f', 1, { a: '\ud800' })).not.toThrow();
  });
});

describe('local environment guard', () => {
  const local = {
    GCLOUD_PROJECT: 'demo-karine-test',
    FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
    FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
  };

  it('accepts only the demo project on both emulators', () => {
    assertLocalEnvironment(local);
    for (const name of Object.keys(local)) {
      expect(() => {
        assertLocalEnvironment({ ...local, [name]: undefined });
      }).toThrow(name);
      expect(() => {
        assertLocalEnvironment({ ...local, [name]: 'other' });
      }).toThrow(name);
    }
  });
});

describe('error mapping (API-AUTH-TC-009)', () => {
  const withCode = (code: unknown) => Object.assign(new Error('private detail'), { code });

  it('separates an invalid session from an unreachable provider', () => {
    expect(toIdentityError(withCode('auth/id-token-revoked')).code).toBe('SESSION_INVALID');
    expect(toIdentityError(withCode('auth/user-disabled')).code).toBe('SESSION_INVALID');
    expect(toIdentityError(withCode('auth/user-not-found')).code).toBe('SESSION_INVALID');
    expect(toIdentityError(withCode('app/network-error')).code).toBe('TEMPORARILY_UNAVAILABLE');
    expect(toIdentityError('text').code).toBe('TEMPORARILY_UNAVAILABLE');
    expect(toIdentityError(new AppError('AUTH_REQUIRED')).code).toBe('AUTH_REQUIRED');
  });

  it('separates a transient store failure from a defect', () => {
    expect(toAppError(withCode(14)).code).toBe('TEMPORARILY_UNAVAILABLE');
    expect(toAppError(withCode(3)).code).toBe('INTERNAL_ERROR');
    expect(toAppError(null).code).toBe('INTERNAL_ERROR');
  });
});

describe('callable boundary', () => {
  const identity = { uid: 'uid-a', emailVerified: true, authTimeSec: 1 };
  const call = { auth: { rawToken: 'raw-token' }, data: { operationId: operationUuid(1) } };

  function dependencies(overrides: Partial<CallableDependencies> = {}) {
    const logs: OperationLog[] = [];
    const value: CallableDependencies = {
      assertEnvironment: () => undefined,
      verifyIdentity: () => Promise.resolve(identity),
      now: () => T0,
      log: (entry) => logs.push(entry),
      ...overrides,
    };
    return { value, logs };
  }

  async function failureOf(result: Promise<unknown>): Promise<HttpsError> {
    return result.then(
      () => {
        throw new Error('expected a failure');
      },
      (error: unknown) => error as HttpsError,
    );
  }

  it('wraps a result in the success envelope', async () => {
    const { value, logs } = dependencies();
    const response = await runCallable('f', call, value, ({ uid }) => Promise.resolve({ uid }));
    expect(response).toEqual({
      contractVersion: 1,
      operationId: operationUuid(1),
      serverTime: '2026-01-15T09:00:00.000Z',
      data: { uid: 'uid-a' },
    });
    expect(logs).toEqual([
      { functionName: 'f', outcome: 'success', errorCode: null, operationId: operationUuid(1) },
    ]);
  });

  it('refuses a call without a token before doing any work', async () => {
    const { value } = dependencies();
    const failure = await failureOf(
      runCallable('f', { data: { uid: 'uid-a' } }, value, () => {
        throw new Error('must not run');
      }),
    );
    expect(failure.code).toBe('unauthenticated');
    expect(failure.details).toEqual({
      appCode: 'AUTH_REQUIRED',
      operationId: null,
      fieldErrors: {},
      retryAfterSeconds: null,
    });
  });

  it('hides unexpected errors from the client and the log', async () => {
    const { value, logs } = dependencies();
    const failure = await failureOf(
      runCallable('f', call, value, () => Promise.reject(new Error('ada@example.test'))),
    );
    expect(failure.code).toBe('internal');
    expect(JSON.stringify([failure.message, failure.details, logs])).not.toContain('ada@');
    expect(logs[0]?.errorCode).toBe('INTERNAL_ERROR');
  });

  it('stops outside the local environment before identity work', async () => {
    const { value } = dependencies({
      assertEnvironment: () => {
        assertLocalEnvironment({});
      },
      verifyIdentity: () => Promise.reject(new AppError('SESSION_INVALID')),
    });
    const failure = await failureOf(runCallable('f', call, value, () => Promise.resolve(1)));
    expect(failure.code).toBe('internal');
  });
});
