import { hasExactKeys, isUuidV4, parseEnvelope } from '../../../core/contract/callable-contract.js';
import { normalizeName } from '../../../core/contract/person-name.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { ProfileInput } from '../domain/profile-input.js';
import { isUsername } from '../domain/profile-input.js';

const INVALID_FORMAT = 'INVALID_FORMAT';

export interface CreateUserProfileRequest {
  readonly operationId: string;
  readonly input: ProfileInput;
}

export function parseCreateUserProfile(data: unknown): CreateUserProfileRequest {
  const { operationId, payload } = parseEnvelope(data, 'mutation');
  if (!isUuidV4(operationId) || !hasExactKeys(payload, ['firstName', 'lastName', 'username'])) {
    throw new AppError('INVALID_INPUT');
  }
  const firstName = normalizeName(payload['firstName']);
  const lastName = normalizeName(payload['lastName']);
  const username = isUsername(payload['username']) ? payload['username'] : null;
  if (firstName === null || lastName === null || username === null) {
    throw new AppError('INVALID_INPUT', {
      ...(firstName === null && { firstName: INVALID_FORMAT }),
      ...(lastName === null && { lastName: INVALID_FORMAT }),
      ...(username === null && { username: INVALID_FORMAT }),
    });
  }
  return { operationId, input: { firstName, lastName, username } };
}

export function parseGetSessionState(data: unknown): void {
  const { payload } = parseEnvelope(data, 'read');
  if (!hasExactKeys(payload, [])) {
    throw new AppError('INVALID_INPUT');
  }
}
