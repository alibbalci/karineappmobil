import type { MobileConfig } from '../../../core/auth/client-access.js';
import { isValidConfig } from '../../../core/auth/client-access.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import { toIsoTime } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { AdminStore } from './admin-store.js';

export type AdminMobileConfigData = Omit<MobileConfig, 'updatedAt'> & {
  readonly updatedAt: string;
};

/**
 * Gives the configuration to an administrator, also during maintenance and
 * whatever the minimum builds are: the admin web is where both get corrected.
 * `parse` runs after the guard, so others learn nothing about the request.
 */
export function getAdminMobileConfig(
  store: AdminStore,
  identity: VerifiedIdentity,
  parse: () => void,
): Promise<AdminMobileConfigData> {
  return store.read(async (reader) => {
    await reader.readyAdmin(identity);
    parse();
    const config = await reader.mobileConfig();
    if (config === null || !isValidConfig(config)) {
      throw new AppError('TEMPORARILY_UNAVAILABLE');
    }
    return {
      androidMinBuild: config.androidMinBuild,
      iosMinBuild: config.iosMinBuild,
      maintenanceEnabled: config.maintenanceEnabled,
      maintenanceMessage: config.maintenanceMessage,
      configVersion: config.configVersion,
      updatedAt: toIsoTime(config.updatedAt),
    };
  });
}
