import { AppError } from '../errors/app-error.js';
import type { CallableEnvelope, OperationKind } from './callable-contract.js';
import { hasExactKeys, parseEnvelope } from './callable-contract.js';

/** The ID formats of PDD-04 14.3; anything else never reaches a path. */
const COURSE_ID = /^[a-z0-9-]{1,100}$/;
const HASH_ID = /^[0-9a-f]{64}$/;

export const isCourseId = (value: unknown): value is string =>
  typeof value === 'string' && COURSE_ID.test(value);
export const isHashId = (value: unknown): value is string =>
  typeof value === 'string' && HASH_ID.test(value);
export const orNull =
  <T>(check: (value: unknown) => value is T) =>
  (value: unknown): value is T | null =>
    value === null || check(value);

export interface ParsedRequest<TInput> {
  readonly client: CallableEnvelope['client'];
  readonly operationId: string | null;
  readonly input: TInput;
}

type Checks<TInput> = {
  readonly [Name in keyof TInput]: (value: unknown) => value is TInput[Name];
};

/** Accepts exactly the named fields, each with a valid value. */
export function parserOf<TInput>(kind: OperationKind, checks: Checks<TInput>) {
  const entries = Object.entries<(value: unknown) => boolean>(checks);
  const names = entries.map(([name]) => name);
  return (data: unknown): ParsedRequest<TInput> => {
    const { client, operationId, payload } = parseEnvelope(data, kind);
    if (!hasExactKeys(payload, names) || !entries.every(([name, check]) => check(payload[name]))) {
      throw new AppError('INVALID_INPUT');
    }
    return { client, operationId, input: { ...payload } as TInput };
  };
}
