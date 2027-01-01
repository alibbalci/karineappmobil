import type { CallableRequest } from 'firebase-functions/v2/https';
import { onCall } from 'firebase-functions/v2/https';

import type { CallableDependencies } from '../../../core/contract/callable-boundary.js';
import { runCallable } from '../../../core/contract/callable-boundary.js';
import { mobileCallableOptions } from '../../../core/contract/callable-options.js';
import type { ParsedRequest } from '../../../core/contract/payload-parser.js';
import type { ProfileContext } from '../application/get-my-profile-overview.js';
import { getMyProfileOverview } from '../application/get-my-profile-overview.js';
import type { ProfileStore } from '../application/profile-store.js';
import { updateMyProfile } from '../application/update-my-profile.js';
import { parseGetMyProfileOverview, parseUpdateMyProfile } from './profile-requests.js';

export interface ProfileCallableDependencies
  extends CallableDependencies, Pick<ProfileContext, 'readOwnEmail'> {
  /** Built on first use, after the environment check has passed. */
  readonly profileStore: () => ProfileStore;
}

export function buildProfileCallables(dependencies: ProfileCallableDependencies) {
  const { readOwnEmail } = dependencies;

  const callable = <TInput, TData>(
    functionName: string,
    parse: (data: unknown) => ParsedRequest<TInput>,
    useCase: (context: ProfileContext, parse: () => ParsedRequest<TInput>) => Promise<TData>,
  ) =>
    onCall(mobileCallableOptions, (request: CallableRequest<unknown>) => {
      // One server time is stored, decides the streak and is the reported time.
      const now = dependencies.now();
      return runCallable(
        functionName,
        request,
        { ...dependencies, now: () => now },
        (identity, data) =>
          useCase({ store: dependencies.profileStore(), identity, now, readOwnEmail }, () =>
            parse(data),
          ),
      );
    });

  return {
    getMyProfileOverview: callable(
      'getMyProfileOverview',
      parseGetMyProfileOverview,
      getMyProfileOverview,
    ),
    updateMyProfile: callable('updateMyProfile', parseUpdateMyProfile, updateMyProfile),
  };
}
