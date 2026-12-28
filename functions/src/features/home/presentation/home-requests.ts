import type { CallableEnvelope } from '../../../core/contract/callable-contract.js';
import { hasExactKeys, parseEnvelope } from '../../../core/contract/callable-contract.js';
import { AppError } from '../../../core/errors/app-error.js';

/** The payload is empty: the user comes only from the verified token. */
export function parseGetHomeOverview(data: unknown): CallableEnvelope {
  const envelope = parseEnvelope(data, 'read');
  if (!hasExactKeys(envelope.payload, [])) {
    throw new AppError('INVALID_INPUT');
  }
  return envelope;
}
