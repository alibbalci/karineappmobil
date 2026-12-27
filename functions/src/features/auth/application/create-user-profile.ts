import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import { CONTRACT_VERSION } from '../../../core/contract/callable-contract.js';
import { AppError } from '../../../core/errors/app-error.js';
import { key } from '../../../core/keys/key.js';
import { payloadHash } from '../../../core/keys/payload-hash.js';
import { requireOpenAccount, resolveAccountState } from '../domain/account-state.js';
import type { ProfileStatus } from '../domain/profile-creation.js';
import {
  initialDocuments,
  isSameOperation,
  isSameProfile,
  succeededOperation,
} from '../domain/profile-creation.js';
import type { ProfileInput } from '../domain/profile-input.js';
import type { AccountStore, CreationSnapshot, CreationWrites } from './account-store.js';

export const CREATE_USER_PROFILE = 'createUserProfile';

export interface ProfileCreationData {
  readonly profileStatus: ProfileStatus;
  readonly nextState: 'EMAIL_VERIFICATION_REQUIRED' | 'READY';
}

/** Refuses a blocked account before its request is examined further. */
export async function assertProfileWorkAllowed(
  store: AccountStore,
  identity: VerifiedIdentity,
): Promise<void> {
  const records = await store.readRecords(identity.uid);
  requireOpenAccount(resolveAccountState(identity, records, store.isTimestamp));
}

export async function createUserProfile(
  store: AccountStore,
  identity: VerifiedIdentity,
  operationId: string,
  input: ProfileInput,
): Promise<ProfileCreationData> {
  const { uid } = identity;
  const requested = {
    functionName: CREATE_USER_PROFILE,
    contractVersion: CONTRACT_VERSION,
    payloadHash: payloadHash(CREATE_USER_PROFILE, CONTRACT_VERSION, { ...input }),
  };
  const decide = (
    snapshot: CreationSnapshot,
  ): { readonly writes: CreationWrites; readonly result: ProfileStatus } => {
    const { records, requestedReservation, operation, at } = snapshot;
    // The account is judged again with the data of this transaction.
    const state = requireOpenAccount(resolveAccountState(identity, records, store.isTimestamp));

    if (operation !== null) {
      if (!isSameOperation(operation, requested)) {
        throw new AppError('OPERATION_ID_REUSED');
      }
      if (records.user === null) {
        throw new AppError('INTERNAL_ERROR');
      }
      return { writes: { documents: null, operation: null }, result: 'ALREADY_CREATED' };
    }
    if (records.user !== null) {
      if (!isSameProfile(records.user, input)) {
        throw new AppError('PROFILE_ALREADY_CREATED');
      }
      return {
        writes: {
          documents: null,
          operation: succeededOperation(uid, operationId, requested, 'ALREADY_CREATED', at),
        },
        result: 'ALREADY_CREATED',
      };
    }
    if (state !== 'PROFILE_REQUIRED') {
      throw new AppError('INTERNAL_ERROR');
    }
    if (requestedReservation !== null) {
      // A reservation of this UID without a profile is a broken relation.
      throw new AppError(requestedReservation['uid'] === uid ? 'INTERNAL_ERROR' : 'USERNAME_TAKEN');
    }
    return {
      writes: {
        documents: initialDocuments(uid, input, at),
        operation: succeededOperation(uid, operationId, requested, 'CREATED', at),
      },
      result: 'CREATED',
    };
  };

  const profileStatus = await store.runCreation(
    { uid, username: input.username, operationKey: key('api-operation', uid, operationId) },
    decide,
  );
  return {
    profileStatus,
    nextState: identity.emailVerified ? 'READY' : 'EMAIL_VERIFICATION_REQUIRED',
  };
}
