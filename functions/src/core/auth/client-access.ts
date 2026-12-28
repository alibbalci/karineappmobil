import type { CallableEnvelope } from '../contract/callable-contract.js';
import type { Instant, StoredFields } from '../contract/stored-record.js';
import { isInstant, isInteger, isText } from '../contract/stored-record.js';
import { AppError } from '../errors/app-error.js';

/**
 * What maintenance does to a request (PDD-11 11.6). New work always stops;
 * reading, finishing or giving up the caller's own work stays possible. The
 * endpoint decides, never a request field.
 */
export type MaintenanceMode = 'BLOCK_NEW' | 'ALLOW_EXISTING';

/** The usable `app_config/mobile` fields (PDD-04 10.4). */
export interface MobileConfig {
  readonly androidMinBuild: number;
  readonly iosMinBuild: number;
  readonly maintenanceEnabled: boolean;
  readonly maintenanceMessage: string | null;
  readonly configVersion: number;
  readonly updatedAt: Instant;
}

/**
 * Applies `app_config/mobile` to this request (PDD-04 10.4). An unusable
 * configuration refuses, and UPDATE_REQUIRED wins over MAINTENANCE.
 */
export function assertClientAccess(
  config: StoredFields | null,
  client: CallableEnvelope['client'],
  mode: MaintenanceMode = 'BLOCK_NEW',
): void {
  if (config === null || !isValidConfig(config)) {
    throw new AppError('TEMPORARILY_UNAVAILABLE');
  }
  const minBuild = client.platform === 'IOS' ? config['iosMinBuild'] : config['androidMinBuild'];
  if (client.buildNumber < Number(minBuild)) {
    throw new AppError('UPDATE_REQUIRED');
  }
  if (mode === 'BLOCK_NEW' && isUnderMaintenance(config)) {
    throw new AppError('MAINTENANCE');
  }
}

/** Only meaningful for a configuration that passed `assertClientAccess`. */
export const isUnderMaintenance = (config: StoredFields | null): boolean =>
  config?.['maintenanceEnabled'] === true;

/** Whether internal work may start something new for the users. */
export const acceptsNewWork = (config: StoredFields | null): boolean =>
  config !== null && isValidConfig(config) && !isUnderMaintenance(config);

export function isValidConfig(config: StoredFields): config is StoredFields & MobileConfig {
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
