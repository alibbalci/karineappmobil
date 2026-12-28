import { hasExactKeys, parseEnvelope } from '../../../core/contract/callable-contract.js';
import type { ParsedRequest } from '../../../core/contract/payload-parser.js';
import { parserOf } from '../../../core/contract/payload-parser.js';
import { normalizeName } from '../../../core/contract/person-name.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { NameInput } from '../application/update-my-profile.js';

const INVALID_FORMAT = 'INVALID_FORMAT';

/** The payload is empty: the user comes only from the verified token. */
export const parseGetMyProfileOverview = parserOf<object>('read', {});

/** The names follow the rules of the registration (PDD-11 4.4). */
export function parseUpdateMyProfile(data: unknown): ParsedRequest<NameInput> {
  const { client, operationId, payload } = parseEnvelope(data, 'mutation');
  if (!hasExactKeys(payload, ['firstName', 'lastName'])) {
    throw new AppError('INVALID_INPUT');
  }
  const firstName = normalizeName(payload['firstName']);
  const lastName = normalizeName(payload['lastName']);
  if (firstName === null || lastName === null) {
    throw new AppError('INVALID_INPUT', {
      ...(firstName === null && { firstName: INVALID_FORMAT }),
      ...(lastName === null && { lastName: INVALID_FORMAT }),
    });
  }
  return { client, operationId, input: { firstName, lastName } };
}
