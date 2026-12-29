import { AppError } from '../errors/app-error.js';
import { key } from '../keys/key.js';
import type { JsonObject } from '../keys/payload-hash.js';
import { payloadHash } from '../keys/payload-hash.js';
import { CONTRACT_VERSION } from './callable-contract.js';
import type { Instant, StoredFields } from './stored-record.js';
import {
  inconsistent,
  isFields,
  isInstant,
  isText,
  requireThat,
  requireValue,
} from './stored-record.js';

export type DocumentWrite =
  | {
      readonly kind: 'create' | 'update';
      readonly path: string;
      readonly fields: StoredFields;
    }
  | { readonly kind: 'delete'; readonly path: string };

/** Small safe values that describe what the operation did. */
export type ResultMeta = Readonly<Record<string, number | string | boolean | null>>;

/** One logical mutation of one user (PDD-04 10.8). */
export interface RequestedOperation {
  /** The document ID in `api_operations`. */
  readonly recordId: string;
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
  const recordId = key('api-operation', uid, operationId);
  return {
    recordId,
    path: `api_operations/${recordId}`,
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

/** What is known about an operation that was accepted before. */
export interface AcceptedOperation {
  /** False while internal work that belongs to it goes on. */
  readonly isDone: boolean;
  readonly resourceId: string;
  readonly meta: StoredFields;
  /** The moment of the first acceptance. */
  readonly at: Instant;
}

/** Like `replayedResource`, with all that rebuilds the first answer. */
export function acceptedOperation(
  operation: RequestedOperation,
  stored: StoredFields | null,
): AcceptedOperation | null {
  const progress = storedProgress(operation, stored);
  return stored === null || progress === null
    ? null
    : {
        ...progress,
        resourceId: requireValue(stored['resourceId'], isText),
        at: requireValue(stored['createdAt'], isInstant),
      };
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
  return newOperation(operation, resource, isDone, at);
}

export interface OperationResource {
  readonly type:
    | 'PRACTICE_SESSION'
    | 'DUEL'
    | 'RANKED_REQUEST'
    | 'LEAGUE_MEMBERSHIP'
    | 'PROFILE'
    | 'NOTIFICATION'
    | 'USER'
    | 'APP_CONFIG'
    | 'ANNOUNCEMENT';
  /** Null when the operation is about many records. */
  readonly id: string | null;
  /** Fixed safe values only; never an answer or its key. */
  readonly meta: ResultMeta;
}

/** The finished record; `at` is stored as it is. */
export const succeededOperation = (
  operation: RequestedOperation,
  resource: OperationResource,
  at: unknown,
): DocumentWrite => newOperation(operation, resource, true, at);

/** An accepted operation whose internal work a worker still has to finish. */
export const pendingOperation = (
  operation: RequestedOperation,
  resource: OperationResource,
  at: unknown,
): DocumentWrite => newOperation(operation, resource, false, at);

function newOperation(
  { path, uid, operationId, identity }: RequestedOperation,
  resource: OperationResource,
  isDone: boolean,
  at: unknown,
): DocumentWrite {
  return {
    kind: 'create',
    path,
    fields: {
      actorUserId: uid,
      operationId,
      ...identity,
      status: isDone ? 'SUCCEEDED' : 'PENDING',
      resourceType: resource.type,
      resourceId: resource.id,
      resultMeta: resource.meta,
      errorCode: null,
      createdAt: at,
      updatedAt: at,
      completedAt: isDone ? at : null,
    },
  };
}
