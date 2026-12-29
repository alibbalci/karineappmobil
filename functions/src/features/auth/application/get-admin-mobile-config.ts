import type { MobileConfig } from '../../../core/auth/client-access.js';
import { isValidConfig } from '../../../core/auth/client-access.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { StoredFields } from '../../../core/contract/stored-record.js';
import { toIsoTime } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { AdminReader } from './admin-store.js';

/** The part of the store that this read needs. */
export interface ConfigStore {
  read<TResult>(
    work: (reader: Pick<AdminReader, 'readyAdmin' | 'mobileConfig'>) => Promise<TResult>,
  ): Promise<TResult>;
}

export type AdminMobileConfigData = Omit<MobileConfig, 'updatedAt'> & {
  readonly updatedAt: string;
};

/**
 * Gives the configuration to an administrator, also during maintenance and
 * whatever the minimum builds are: the admin web is where both get corrected.
 * `parse` runs after the guard, so others learn nothing about the request.
 */
export function getAdminMobileConfig(
  store: ConfigStore,
  identity: VerifiedIdentity,
  parse: () => void,
): Promise<AdminMobileConfigData> {
  return store.read(async (reader) => {
    await reader.readyAdmin(identity);
    parse();
    return toConfigData(requireConfig(await reader.mobileConfig()));
  });
}

/** An unusable configuration is never replaced by assumed values. */
export function requireConfig(config: StoredFields | null): MobileConfig {
  if (config === null || !isValidConfig(config)) {
    throw new AppError('TEMPORARILY_UNAVAILABLE');
  }
  return config;
}

export const toConfigData = ({ updatedAt, ...values }: MobileConfig): AdminMobileConfigData => ({
  ...configValuesOf(values),
  updatedAt: toIsoTime(updatedAt),
});

export type ConfigValues = Omit<MobileConfig, 'updatedAt'>;

/** Exactly the known values; the stored document may have more fields. */
export const configValuesOf = (config: ConfigValues) => ({
  androidMinBuild: config.androidMinBuild,
  iosMinBuild: config.iosMinBuild,
  maintenanceEnabled: config.maintenanceEnabled,
  maintenanceMessage: config.maintenanceMessage,
  configVersion: config.configVersion,
});
