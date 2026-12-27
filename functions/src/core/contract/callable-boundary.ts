import { HttpsError } from 'firebase-functions/v2/https';

import type { VerifiedIdentity } from '../auth/verified-identity.js';
import { AppError, toAppError, TRANSPORT_CODES } from '../errors/app-error.js';
import type { CallableResponse } from './callable-contract.js';
import { CONTRACT_VERSION, readOperationId } from './callable-contract.js';

/** The part of an SDK callable request that the boundary reads. */
export interface IncomingCall {
  readonly auth?: { readonly rawToken: string } | undefined;
  readonly data: unknown;
}

/** PDD-06 10.5: the only fields an operational log line may carry. */
export interface OperationLog {
  readonly functionName: string;
  readonly outcome: 'success' | 'failure';
  readonly errorCode: string | null;
  readonly operationId: string | null;
}

export interface CallableDependencies {
  readonly assertEnvironment: () => void;
  readonly verifyIdentity: (rawToken: string) => Promise<VerifiedIdentity>;
  readonly now: () => Date;
  readonly log: (entry: OperationLog) => void;
}

/**
 * Runs one callable: environment, identity, then `execute`. The result gets
 * the success envelope; every failure becomes a safe HttpsError.
 */
export async function runCallable<TData>(
  functionName: string,
  call: IncomingCall,
  dependencies: CallableDependencies,
  execute: (identity: VerifiedIdentity, data: unknown) => Promise<TData>,
): Promise<CallableResponse<TData>> {
  const operationId = readOperationId(call.data);
  try {
    dependencies.assertEnvironment();
    // Only the token of the Authorization header counts, never the payload.
    if (call.auth === undefined) {
      throw new AppError('AUTH_REQUIRED');
    }
    const identity = await dependencies.verifyIdentity(call.auth.rawToken);
    const data = await execute(identity, call.data);
    dependencies.log({ functionName, outcome: 'success', errorCode: null, operationId });
    return {
      contractVersion: CONTRACT_VERSION,
      operationId,
      serverTime: dependencies.now().toISOString(),
      data,
    };
  } catch (error) {
    const appError = toAppError(error);
    dependencies.log({ functionName, outcome: 'failure', errorCode: appError.code, operationId });
    throw new HttpsError(
      TRANSPORT_CODES[appError.code],
      appError.code,
      appError.toDetails(operationId),
    );
  }
}
