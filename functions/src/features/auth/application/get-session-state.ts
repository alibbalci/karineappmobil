import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { SessionState } from '../domain/account-state.js';
import { resolveAccountState } from '../domain/account-state.js';
import type { AccountStore } from './account-store.js';

export interface SessionStateData {
  readonly state: SessionState;
  readonly profileComplete: boolean;
  readonly emailVerified: boolean;
}

export async function getSessionState(
  store: AccountStore,
  identity: VerifiedIdentity,
): Promise<SessionStateData> {
  const records = await store.readRecords(identity.uid);
  return {
    state: resolveAccountState(identity, records, store.isTimestamp),
    profileComplete: records.user !== null,
    emailVerified: identity.emailVerified,
  };
}
