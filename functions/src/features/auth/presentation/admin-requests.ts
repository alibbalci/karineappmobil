import { parseAdminEnvelope } from '../../../core/contract/admin-contract.js';
import { hasExactKeys } from '../../../core/contract/callable-contract.js';
import { AppError } from '../../../core/errors/app-error.js';

/** The payload is empty: the administrator comes only from the verified token. */
export function parseAdminGetMobileConfig(data: unknown): void {
  const { payload } = parseAdminEnvelope(data, 'read');
  if (!hasExactKeys(payload, [])) {
    throw new AppError('INVALID_INPUT');
  }
}
