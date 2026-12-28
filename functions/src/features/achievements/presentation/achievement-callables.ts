import type { CallableRequest } from 'firebase-functions/v2/https';
import { onCall } from 'firebase-functions/v2/https';

import type { CallableDependencies } from '../../../core/contract/callable-boundary.js';
import { runCallable } from '../../../core/contract/callable-boundary.js';
import type { AchievementStore } from '../application/achievement-store.js';
import { getAchievementOverview } from '../application/get-achievement-overview.js';
import { parseGetAchievementOverview } from './achievement-requests.js';

/** Built on first use, after the environment check has passed. */
export interface AchievementCallableDependencies extends CallableDependencies {
  readonly achievementStore: () => AchievementStore;
}

/** Awarding has no callable: only trusted transactions award. */
export function buildAchievementCallables(dependencies: AchievementCallableDependencies) {
  // App Check enforcement stays off until its own dev gate (PDD-06 10.1).
  const options = { region: 'us-central1', enforceAppCheck: false };
  return {
    getAchievementOverview: onCall(options, (request: CallableRequest<unknown>) => {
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
