import { AppError } from '../errors/app-error.js';
import { key } from '../keys/key.js';
import type { JsonObject } from '../keys/payload-hash.js';
import { payloadHash } from '../keys/payload-hash.js';
import { CONTRACT_VERSION } from './callable-contract.js';
import type { StoredFields } from './stored-record.js';
import { inconsistent, isFields, isText, requireThat, requireValue } from './stored-record.js';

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
  operation: RequestedOperation,
  stored: StoredFields | null,
): string | null {
  if (stored === null) {
    return null;
  }
  assertSameOperation(operation, stored);
  if (stored['status'] !== 'SUCCEEDED') {
    throw inconsistent();
  }
  return requireValue(stored['resourceId'], isText);
}

function assertSameOperation({ uid, identity }: RequestedOperation, stored: StoredFields): void {
  if (Object.entries(identity).some(([name, value]) => stored[name] !== value)) {
    throw new AppError('OPERATION_ID_REUSED');
  }
  requireThat(stored['actorUserId'] === uid);
}

/** How far an operation got that needs several transactions. */
export interface OperationProgress {
  readonly isDone: boolean;
  readonly meta: StoredFields;
}

/** The progress of an operation that was accepted before, or null. */
export function storedProgress(
  operation: RequestedOperation,
  stored: StoredFields | null,
): OperationProgress | null {
  if (stored === null) {
    return null;
  }
  assertSameOperation(operation, stored);
  const { status } = stored;
  requireThat(status === 'PENDING' || status === 'SUCCEEDED');
  return {
    isDone: status === 'SUCCEEDED',
    meta: requireValue(stored['resultMeta'], isFields),
  };
}

/**
 * One more step of such an operation: PENDING until its last one. The first
 * step creates the record, a later one only moves it on.
 */
export function progressedOperation(
  operation: RequestedOperation,
  isFirstStep: boolean,
  { isDone, meta }: { readonly isDone: boolean; readonly meta: ResultMeta },
  at: unknown,
): DocumentWrite {
  const change = {
    status: isDone ? 'SUCCEEDED' : 'PENDING',
    resultMeta: meta,
    updatedAt: at,
    completedAt: isDone ? at : null,
  };
  if (!isFirstStep) {
    return { kind: 'update', path: operation.path, fields: change };
  }
  const resource = { type: 'NOTIFICATION', id: null, meta } as const;
  const { path, fields } = succeededOperation(operation, resource, at);
  return { kind: 'create', path, fields: { ...fields, ...change } };
}

/** The finished record; `at` is stored as it is. */
export function succeededOperation(
  { path, uid, operationId, identity }: RequestedOperation,
  resource: {
    readonly type:
      | 'PRACTICE_SESSION'
      | 'DUEL'
      | 'RANKED_REQUEST'
      | 'LEAGUE_MEMBERSHIP'
      | 'PROFILE'
      | 'NOTIFICATION';
    /** Null when the operation is about many records. */
    readonly id: string | null;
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
