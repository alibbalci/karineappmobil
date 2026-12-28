import type { CallableRequest } from 'firebase-functions/v2/https';
import { onCall } from 'firebase-functions/v2/https';

import type { CallableDependencies } from '../../../core/contract/callable-boundary.js';
import { runCallable } from '../../../core/contract/callable-boundary.js';
import type { AdminStore } from '../application/admin-store.js';
import { getAdminMobileConfig } from '../application/get-admin-mobile-config.js';
import { parseAdminGetMobileConfig } from './admin-requests.js';

/** Built on first use, after the environment check has passed. */
export interface AdminCallableDependencies extends CallableDependencies {
  readonly adminStore: () => AdminStore;
}

export function buildAdminCallables(dependencies: AdminCallableDependencies) {
  // App Check enforcement stays off until its own dev gate (PDD-06 10.1).
  const options = { region: 'us-central1', enforceAppCheck: false };
  return {
    adminGetMobileConfig: onCall(options, (request: CallableRequest<unknown>) =>
      runCallable('adminGetMobileConfig', request, dependencies, (identity, data) =>
        getAdminMobileConfig(dependencies.adminStore(), identity, () => {
          parseAdminGetMobileConfig(data);
        }),
      ),
    ),
  };
}
