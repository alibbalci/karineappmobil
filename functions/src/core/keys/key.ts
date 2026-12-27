import { createHash } from 'node:crypto';

/** A surrogate that is not part of a pair has no UTF-8 encoding. */
export function isWellFormed(value: string): boolean {
  return !/\p{Surrogate}/u.test(value);
}

export function sha256Hex(value: string): string {
  if (!isWellFormed(value)) {
    throw new TypeError('ill-formed Unicode');
  }
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/** Deterministic document ID of PDD-04 14.2 and PDD-10 4.4.1. */
export function key(namespace: string, ...parts: readonly (string | number)[]): string {
  const encoded = [namespace, ...parts].map((part) => {
    if (typeof part === 'number' && !Number.isSafeInteger(part)) {
      throw new TypeError('key parts must be strings or safe integers');
    }
    const text = String(part);
    return `${String(Buffer.byteLength(text, 'utf8'))}:${text}`;
  });
  return sha256Hex(encoded.join(''));
}
