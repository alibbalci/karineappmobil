import { AppError } from '../../../core/errors/app-error.js';
import type { AdminContext, ParseAdmin } from './admin-request.js';
import { runAdminMutation } from './admin-request.js';
import type { AdminMobileConfigData } from './get-admin-mobile-config.js';
import { configValuesOf, requireConfig, toConfigData } from './get-admin-mobile-config.js';

export type MobileConfigInput = {
  readonly expectedConfigVersion: number;
  readonly androidMinBuild: number;
  readonly iosMinBuild: number;
  readonly maintenanceEnabled: boolean;
  readonly maintenanceMessage: string | null;
};

/** Every accepted change is one new version, also with the same values. */
export function updateAdminMobileConfig(
  context: AdminContext,
  parse: ParseAdmin<MobileConfigInput>,
): Promise<AdminMobileConfigData> {
  return runAdminMutation(
    context,
    'adminUpdateMobileConfig',
    parse,
    async ({ reader, input, now }) => {
      const current = requireConfig(await reader.mobileConfig());
      const { expectedConfigVersion, ...values } = input;
      if (current.configVersion !== expectedConfigVersion) {
        throw new AppError('OPERATION_CONFLICT');
      }
      const next = configValuesOf({ ...values, configVersion: expectedConfigVersion + 1 });
      return {
        resource: { type: 'APP_CONFIG', id: 'mobile', meta: next },
        audit: {
          actionCode: 'UPDATE_APP_CONFIG',
          targetId: 'mobile',
          changes: { previous: configValuesOf(current), next },
        },
        writes: [
          { kind: 'update', path: 'app_config/mobile', fields: { ...next, updatedAt: now } },
        ],
        result: { ...next, updatedAt: now.toISOString() },
      };
    },
    // The version that this request made, not the one that counts now.
    (_reader, { meta, at }) => toConfigData(requireConfig({ ...meta, updatedAt: at })),
  );
}
