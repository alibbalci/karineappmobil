import type { CallableRequest } from 'firebase-functions/v2/https';
import { onCall } from 'firebase-functions/v2/https';

import type { CallableDependencies } from '../../../core/contract/callable-boundary.js';
import { runCallable } from '../../../core/contract/callable-boundary.js';
import { getHomeOverview } from '../application/get-home-overview.js';
import type { HomeStore } from '../application/home-store.js';
import { parseGetHomeOverview } from './home-requests.js';

/** Built on first use, after the environment check has passed. */
export interface HomeCallableDependencies extends CallableDependencies {
  readonly homeStore: () => HomeStore;
}

export function buildHomeCallables(dependencies: HomeCallableDependencies) {
  // App Check enforcement stays off until its own dev gate (PDD-06 10.1).
  const options = { region: 'us-central1', enforceAppCheck: false };
  return {
    getHomeOverview: onCall(options, (request: CallableRequest<unknown>) => {
      // One server time decides every expiry and is the reported time.
      const now = dependencies.now();
      return runCallable(
        'getHomeOverview',
        request,
        { ...dependencies, now: () => now },
        (identity, data) =>
          getHomeOverview(dependencies.homeStore(), identity, now, () =>
            parseGetHomeOverview(data),
          ),
      );
    }),
  };
}
