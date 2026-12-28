import { AppError } from '../errors/app-error.js';
import type { OperationKind } from './callable-contract.js';
import { parseCommonEnvelope } from './callable-contract.js';

export interface AdminEnvelope {
  readonly operationId: string | null;
  readonly payload: Readonly<Record<string, unknown>>;
}

/**
 * Validates the envelope of the admin web. Its client is exactly
 * `{platform: 'WEB', buildNumber: null}`, which proves nothing about the
 * caller: only the admin guard gives access.
 */
export function parseAdminEnvelope(data: unknown, kind: OperationKind): AdminEnvelope {
  const { operationId, client, payload } = parseCommonEnvelope(data, kind);
  if (client['platform'] !== 'WEB' || client['buildNumber'] !== null) {
    throw new AppError('INVALID_INPUT');
  }
  return { operationId, payload };
}
