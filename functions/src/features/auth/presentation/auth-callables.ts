import type { CallableDependencies } from '../../../core/contract/callable-boundary.js';
import { runCallable } from '../../../core/contract/callable-boundary.js';
import type { CallableRequest } from 'firebase-functions/v2/https';
import { onCall } from 'firebase-functions/v2/https';
import type { AccountStore } from '../application/account-store.js';
import {
  assertProfileWorkAllowed,
  CREATE_USER_PROFILE,
  createUserProfile,
} from '../application/create-user-profile.js';
import { getSessionState } from '../application/get-session-state.js';
import { parseCreateUserProfile, parseGetSessionState } from './auth-requests.js';

/** Built on first use, after the environment check has passed. */
export interface AuthCallableDependencies extends CallableDependencies {
  readonly accountStore: () => AccountStore;
}

export function buildAuthCallables(dependencies: AuthCallableDependencies) {
  // App Check enforcement stays off until its own dev gate (PDD-06 10.1).
  const options = { region: 'us-central1', enforceAppCheck: false };
  return {
    createUserProfile: onCall(options, (request: CallableRequest<unknown>) =>
      runCallable(CREATE_USER_PROFILE, request, dependencies, async (identity, data) => {
        const store = dependencies.accountStore();
        await assertProfileWorkAllowed(store, identity);
        const { operationId, input } = parseCreateUserProfile(data);
        return createUserProfile(store, identity, operationId, input);
      }),
    ),
    getSessionState: onCall(options, (request: CallableRequest<unknown>) =>
      runCallable('getSessionState', request, dependencies, (identity, data) => {
        parseGetSessionState(data);
        return getSessionState(dependencies.accountStore(), identity);
      }),
    ),
  };
}
