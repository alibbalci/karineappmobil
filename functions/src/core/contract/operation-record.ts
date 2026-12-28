import { AppError } from '../errors/app-error.js';
import { key } from '../keys/key.js';
import type { JsonObject } from '../keys/payload-hash.js';
import { payloadHash } from '../keys/payload-hash.js';
import { CONTRACT_VERSION } from './callable-contract.js';
import type { StoredFields } from './stored-record.js';
import { inconsistent, isText, requireValue } from './stored-record.js';

export interface DocumentWrite {
  readonly kind: 'create' | 'update';
  readonly path: string;
  readonly fields: StoredFields;
}

/** Small safe values that describe what the operation did. */
export type ResultMeta = Readonly<Record<string, number | string>>;

/** One logical mutation of one user (PDD-04 10.8). */
export interface RequestedOperation {
  readonly path: string;
  readonly uid: string;
  readonly operationId: string;
  readonly identity: {
    readonly functionName: string;
    readonly contractVersion: number;
    readonly payloadHash: string;
  };
}

export function requestedOperation(
  uid: string,
  operationId: string | null,
  functionName: string,
  payload: JsonObject,
): RequestedOperation {
  if (operationId === null) {
    throw new AppError('INVALID_INPUT');
  }
  return {
    path: `api_operations/${key('api-operation', uid, operationId)}`,
    uid,
    operationId,
    identity: {
      functionName,
      contractVersion: CONTRACT_VERSION,
      payloadHash: payloadHash(functionName, CONTRACT_VERSION, payload),
    },
  };
}

/** The resource of an operation that succeeded before, or null for a new one. */
export function replayedResource(
  { uid, identity }: RequestedOperation,
  stored: StoredFields | null,
): string | null {
  if (stored === null) {
    return null;
  }
  if (Object.entries(identity).some(([name, value]) => stored[name] !== value)) {
    throw new AppError('OPERATION_ID_REUSED');
  }
  if (stored['status'] !== 'SUCCEEDED' || stored['actorUserId'] !== uid) {
    throw inconsistent();
  }
  return requireValue(stored['resourceId'], isText);
}

/** The finished record; `at` is stored as it is. */
export function succeededOperation(
  { path, uid, operationId, identity }: RequestedOperation,
  resource: {
    readonly type: 'PRACTICE_SESSION' | 'DUEL' | 'RANKED_REQUEST' | 'LEAGUE_MEMBERSHIP' | 'PROFILE';
    readonly id: string;
    /** Fixed safe values only; never an answer or its key. */
    readonly meta: ResultMeta;
  },
  at: unknown,
): DocumentWrite {
  return {
    kind: 'create',
    path,
    fields: {
      actorUserId: uid,
      operationId,
      ...identity,
      status: 'SUCCEEDED',
      resourceType: resource.type,
      resourceId: resource.id,
      resultMeta: resource.meta,
      errorCode: null,
      createdAt: at,
      updatedAt: at,
      completedAt: at,
    },
  };
}
