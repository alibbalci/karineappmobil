import { sha256Hex } from './key.js';

export type JsonValue =
  string | number | boolean | null | readonly JsonValue[] | { readonly [name: string]: JsonValue };

export type JsonObject = Readonly<Record<string, JsonValue>>;

/** Hash of the normalized request payload (PDD-10 4.4.2). */
export function payloadHash(
  functionName: string,
  contractVersion: number,
  payload: JsonObject,
): string {
  return sha256Hex(canonicalJson({ contractVersion, functionName, payload }));
}

/** Takes `unknown` because untyped callers could pass non-JSON values. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number') {
    const isUnsafeInteger = Number.isInteger(value) && !Number.isSafeInteger(value);
    if (!Number.isFinite(value) || isUnsafeInteger) {
      throw new TypeError('unsupported number');
    }
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${Array.from(value, canonicalJson).join(',')}]`;
  }
  if (typeof value === 'object' && isPlainPrototype(value)) {
    // The default sort compares UTF-16 code units, as the contract requires.
    const names = Object.keys(value).sort();
    const entries = new Map<string, unknown>(Object.entries(value));
    const members = names.map(
      (name) => `${JSON.stringify(name)}:${canonicalJson(entries.get(name))}`,
    );
    return `{${members.join(',')}}`;
  }
  throw new TypeError('unsupported value');
}

function isPlainPrototype(value: object): boolean {
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
