import type { CallableRequest } from 'firebase-functions/v2/https';
import { onCall } from 'firebase-functions/v2/https';

import type { CallableDependencies } from '../../../core/contract/callable-boundary.js';
import { runCallable } from '../../../core/contract/callable-boundary.js';
import { mobileCallableOptions } from '../../../core/contract/callable-options.js';
import type { AchievementStore } from '../application/achievement-store.js';
import { getAchievementOverview } from '../application/get-achievement-overview.js';
import { parseGetAchievementOverview } from './achievement-requests.js';

/** Built on first use, after the environment check has passed. */
export interface AchievementCallableDependencies extends CallableDependencies {
  readonly achievementStore: () => AchievementStore;
}

/** Awarding has no callable: only trusted transactions award. */
export function buildAchievementCallables(dependencies: AchievementCallableDependencies) {
  return {
    getAchievementOverview: onCall(mobileCallableOptions, (request: CallableRequest<unknown>) => {
      // One server time decides the streak and is the reported time.
      const now = dependencies.now();
      return runCallable(
        'getAchievementOverview',
        request,
        { ...dependencies, now: () => now },
        (identity, data) =>
          getAchievementOverview(dependencies.achievementStore(), identity, now, () =>
            parseGetAchievementOverview(data),
          ),
      );
    }),
  };
}
