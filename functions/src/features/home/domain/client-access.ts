import type { CallableEnvelope } from '../../../core/contract/callable-contract.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { StoredFields } from './stored-record.js';
import { isInstant, isInteger, isText } from './stored-record.js';

/**
 * Applies `app_config/mobile` to this request (PDD-04 10.4). An unusable
 * configuration refuses, and UPDATE_REQUIRED wins over MAINTENANCE.
 */
export function assertClientAccess(
  config: StoredFields | null,
  client: CallableEnvelope['client'],
): void {
  if (config === null || !isValidConfig(config)) {
    throw new AppError('TEMPORARILY_UNAVAILABLE');
  }
  const minBuild = client.platform === 'IOS' ? config['iosMinBuild'] : config['androidMinBuild'];
  if (client.buildNumber < Number(minBuild)) {
    throw new AppError('UPDATE_REQUIRED');
  }
  if (config['maintenanceEnabled'] === true) {
    throw new AppError('MAINTENANCE');
  }
}

function isValidConfig(config: StoredFields): boolean {
  const { androidMinBuild, iosMinBuild, maintenanceEnabled, maintenanceMessage } = config;
  return (
    [androidMinBuild, iosMinBuild, config['configVersion']].every(
      (value) => isInteger(value) && value > 0,
    ) &&
    typeof maintenanceEnabled === 'boolean' &&
    (maintenanceMessage === null || isText(maintenanceMessage)) &&
    isInstant(config['updatedAt'])
  );
}
