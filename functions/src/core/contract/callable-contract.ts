import { AppError } from '../errors/app-error.js';

export const CONTRACT_VERSION = 1;

/** The normal mobile callables accept no WEB client. */
export type MobilePlatform = 'ANDROID' | 'IOS';

export interface CallableEnvelope {
  readonly operationId: string | null;
  readonly client: { readonly platform: MobilePlatform; readonly buildNumber: number };
  readonly payload: Readonly<Record<string, unknown>>;
}

export interface CallableResponse<TData> {
  readonly contractVersion: typeof CONTRACT_VERSION;
  readonly operationId: string | null;
  readonly serverTime: string;
  readonly data: TData;
}

export type OperationKind = 'mutation' | 'read';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function isUuidV4(value: unknown): value is string {
  return typeof value === 'string' && UUID_V4.test(value);
}

export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** True when `value` owns exactly `names`: nothing missing, nothing extra. */
export function hasExactKeys(
  value: Readonly<Record<string, unknown>>,
  names: readonly string[],
): boolean {
  const own = Object.keys(value);
  return own.length === names.length && names.every((name) => Object.hasOwn(value, name));
}

/** The request's operation ID for error details, when it is a valid one. */
export function readOperationId(data: unknown): string | null {
  return isRecord(data) && Object.hasOwn(data, 'operationId') && isUuidV4(data['operationId'])
    ? data['operationId']
    : null;
}

interface CommonEnvelope {
  readonly operationId: string | null;
  readonly client: Readonly<Record<string, unknown>>;
  readonly payload: Readonly<Record<string, unknown>>;
}

/** What every envelope shares; the caller still has to judge the client values. */
export function parseCommonEnvelope(data: unknown, kind: OperationKind): CommonEnvelope {
  if (!isRecord(data) || !Object.hasOwn(data, 'contractVersion')) {
    throw new AppError('INVALID_INPUT');
  }
  const { contractVersion, operationId, client, payload } = data;
  if (typeof contractVersion !== 'number' || !Number.isInteger(contractVersion)) {
    throw new AppError('INVALID_INPUT');
  }
  // A newer contract may have other fields, so the version is checked first.
  if (contractVersion !== CONTRACT_VERSION) {
    throw new AppError('INVALID_CONTRACT_VERSION');
  }
  if (
    !hasExactKeys(data, ['contractVersion', 'operationId', 'client', 'payload']) ||
    !isRecord(client) ||
    !hasExactKeys(client, ['platform', 'buildNumber']) ||
    !isRecord(payload)
  ) {
    throw new AppError('INVALID_INPUT');
  }
  if (kind === 'mutation' ? !isUuidV4(operationId) : operationId !== null) {
    throw new AppError('INVALID_INPUT');
  }
  return { operationId: isUuidV4(operationId) ? operationId : null, client, payload };
}

/** Validates the PDD-11 2.2 envelope; payload fields stay unchecked. */
export function parseEnvelope(data: unknown, kind: OperationKind): CallableEnvelope {
  const { operationId, client, payload } = parseCommonEnvelope(data, kind);
  const { platform, buildNumber } = client;
  if (
    (platform !== 'ANDROID' && platform !== 'IOS') ||
    typeof buildNumber !== 'number' ||
    !Number.isSafeInteger(buildNumber) ||
    buildNumber < 1
  ) {
    throw new AppError('INVALID_INPUT');
  }
  return { operationId, client: { platform, buildNumber }, payload };
}
