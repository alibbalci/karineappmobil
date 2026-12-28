import { describe, expect, it } from 'vitest';

import { AppError } from '../../src/core/errors/app-error.js';
import { normalizeName } from '../../src/core/contract/person-name.js';
import { isUsername } from '../../src/features/auth/domain/profile-input.js';
import {
  parseCreateUserProfile,
  parseGetSessionState,
} from '../../src/features/auth/presentation/auth-requests.js';
import { operationUuid, profileInput } from '../fixtures/accounts.js';

function envelope(overrides: Readonly<Record<string, unknown>> = {}) {
  return {
    contractVersion: 1,
    operationId: operationUuid(1),
    client: { platform: 'ANDROID', buildNumber: 1 },
    payload: profileInput(1),
    ...overrides,
  };
}

function refusalOf(run: () => unknown): AppError {
  try {
    run();
  } catch (error) {
    if (error instanceof AppError) {
      return error;
    }
    throw error;
  }
  throw new Error('expected a refusal');
}

describe('names (SEC-AUTH-TC-003)', () => {
  it('counts 2 to 50 code points after trimming', () => {
    expect(normalizeName('A')).toBeNull();
    expect(normalizeName('Al')).toBe('Al');
    expect(normalizeName('ş'.repeat(50))).toBe('ş'.repeat(50));
    expect(normalizeName('ş'.repeat(51))).toBeNull();
    expect(normalizeName('😀')).toBeNull();
    expect(normalizeName('😀'.repeat(50))).toBe('😀'.repeat(50));
  });

  it('trims Unicode white space only at the ends', () => {
    expect(normalizeName('\u00a0\u3000 Ada Su \u2003')).toBe('Ada Su');
    expect(normalizeName(' \u3000 A \u00a0')).toBeNull();
    expect(normalizeName('\ufeffA')).toBe('\ufeffA');
  });

  it('refuses control and line characters in the raw value', () => {
    for (const raw of ['Ada\n', '\tAda', 'A\u0000da', 'Ada\u0085', 'Ada\u2028', '\u2029Ada']) {
      expect(normalizeName(raw)).toBeNull();
    }
  });

  it('refuses other types and broken Unicode', () => {
    for (const raw of [undefined, null, 12, ['Ada'], 'Ada\ud800']) {
      expect(normalizeName(raw)).toBeNull();
    }
  });
});

describe('username (SEC-AUTH-TC-004)', () => {
  it('accepts only the full ASCII pattern', () => {
    for (const username of ['ali_07', 'abc', '___', 'a'.repeat(20)]) {
      expect(isUsername(username)).toBe(true);
    }
    for (const username of [
      ...['Ali', 'aliç', 'ali_07\n', ' ali_07', 'ali 07', 'ali-07'],
      ...['ab', 'a'.repeat(21), '', 7, null],
    ]) {
      expect(isUsername(username)).toBe(false);
    }
  });
});

describe('createUserProfile request (API-AUTH-TC-006)', () => {
  it('returns normalized input', () => {
    const payload = { firstName: ' Ada ', lastName: 'Test\u00a0', username: 'karine_test_001' };
    expect(parseCreateUserProfile(envelope({ payload }))).toEqual({
      operationId: operationUuid(1),
      input: profileInput(1),
    });
    const ios = envelope({ client: { platform: 'IOS', buildNumber: 7 } });
    expect(parseCreateUserProfile(ios).input).toEqual(profileInput(1));
  });

  it('names every invalid field without echoing it', () => {
    const payload = { firstName: 'A', lastName: 5, username: 'Ali' };
    const refusal = refusalOf(() => parseCreateUserProfile(envelope({ payload })));
    expect(refusal.toDetails(operationUuid(1))).toEqual({
      appCode: 'INVALID_INPUT',
      operationId: operationUuid(1),
      fieldErrors: {
        firstName: 'INVALID_FORMAT',
        lastName: 'INVALID_FORMAT',
        username: 'INVALID_FORMAT',
      },
      retryAfterSeconds: null,
    });
  });

  it.each([
    'password',
    'passwordConfirmation',
    'email',
    'role',
    'uid',
    'membershipPlan',
    'emailVerified',
    'createdAt',
    '__proto__x',
  ])('refuses the extra payload field %s', (field) => {
    const payload = { ...profileInput(1), [field]: 'x' };
    const refusal = refusalOf(() => parseCreateUserProfile(envelope({ payload })));
    expect(refusal.code).toBe('INVALID_INPUT');
    expect(refusal.fieldErrors).toEqual({});
  });

  it('refuses a missing payload field', () => {
    const payload = { firstName: 'Ada', lastName: 'Test' };
    expect(refusalOf(() => parseCreateUserProfile(envelope({ payload }))).code).toBe(
      'INVALID_INPUT',
    );
  });

  it.each([
    ['no object', null],
    ['an array', []],
    ['a missing version', { payload: {} }],
    ['a text version', envelope({ contractVersion: '1' })],
    ['a fractional version', envelope({ contractVersion: 1.5 })],
    ['an extra envelope field', envelope({ uid: 'x' })],
    ['a WEB client', envelope({ client: { platform: 'WEB', buildNumber: 1 } })],
    ['build zero', envelope({ client: { platform: 'IOS', buildNumber: 0 } })],
    ['a fractional build', envelope({ client: { platform: 'IOS', buildNumber: 1.5 } })],
    ['a text build', envelope({ client: { platform: 'IOS', buildNumber: '1' } })],
    ['an extra client field', envelope({ client: { platform: 'IOS', buildNumber: 1, uid: 'x' } })],
    ['a null client', envelope({ client: null })],
    ['a list payload', envelope({ payload: [] })],
    ['a class instance payload', envelope({ payload: new Date(0) })],
    ['a null operation', envelope({ operationId: null })],
    ['a UUID v1', envelope({ operationId: '00000000-0000-1000-8000-000000000001' })],
    ['an uppercase UUID', envelope({ operationId: 'AAAAAAAA-0000-4000-8000-000000000001' })],
  ])('refuses %s', (_, data) => {
    expect(refusalOf(() => parseCreateUserProfile(data)).code).toBe('INVALID_INPUT');
  });

  it('reports another contract version separately', () => {
    const future = { contractVersion: 2, anything: true };
    expect(refusalOf(() => parseCreateUserProfile(future)).code).toBe('INVALID_CONTRACT_VERSION');
  });
});

describe('getSessionState request (API-AUTH-TC-007)', () => {
  it('accepts only a null operation and an empty payload', () => {
    parseGetSessionState(envelope({ operationId: null, payload: {} }));
    for (const data of [
      envelope({ payload: {} }),
      envelope({ operationId: null, payload: { uid: 'x' } }),
    ]) {
      expect(
        refusalOf(() => {
          parseGetSessionState(data);
        }).code,
      ).toBe('INVALID_INPUT');
    }
  });
});
