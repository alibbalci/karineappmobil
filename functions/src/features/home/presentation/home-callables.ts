import type { CallableRequest } from 'firebase-functions/v2/https';
import { onCall } from 'firebase-functions/v2/https';

import type { CallableDependencies } from '../../../core/contract/callable-boundary.js';
import { runCallable } from '../../../core/contract/callable-boundary.js';
import { mobileCallableOptions } from '../../../core/contract/callable-options.js';
import { getHomeOverview } from '../application/get-home-overview.js';
import type { HomeStore } from '../application/home-store.js';
import { parseGetHomeOverview } from './home-requests.js';

/** Built on first use, after the environment check has passed. */
export interface HomeCallableDependencies extends CallableDependencies {
  readonly homeStore: () => HomeStore;
}

export function buildHomeCallables(dependencies: HomeCallableDependencies) {
  return {
    getHomeOverview: onCall(mobileCallableOptions, (request: CallableRequest<unknown>) => {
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
