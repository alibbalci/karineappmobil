import { AppError } from '../../../core/errors/app-error.js';

const NEVER_ALLOWED = /[\p{Cc}\p{Cs}]/u;
const MAX_ID_LENGTH = 128;

const invalid = () => new AppError('INVALID_INPUT');

/**
 * Plain text of an administrator: trimmed, one to `max` code points. It is
 * never interpreted; whoever shows it has to escape it.
 */
export function plainText(value: unknown, max: number, lineBreaks: 'KEEP' | 'REFUSE'): string {
  const text = optionalText(value, max, lineBreaks);
  if (text === null) {
    throw invalid();
  }
  return text;
}

/** Like `plainText`, but nothing visible at all becomes null. */
export function optionalText(
  value: unknown,
  max: number,
  lineBreaks: 'KEEP' | 'REFUSE',
): string | null {
  if (value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    throw invalid();
  }
  // Web forms send CRLF; both forms are the same request.
  const text = (lineBreaks === 'KEEP' ? value.replaceAll('\r\n', '\n') : value).trim();
  const checked = lineBreaks === 'KEEP' ? text.replaceAll('\n', ' ') : text;
  if (NEVER_ALLOWED.test(checked) || Array.from(text).length > max) {
    throw invalid();
  }
  return text === '' ? null : text;
}

/** One document ID that can never lead to another path. */
export const isDocumentId = (value: unknown): value is string =>
  typeof value === 'string' &&
  value !== '' &&
  value.length <= MAX_ID_LENGTH &&
  !value.includes('/') &&
  !NEVER_ALLOWED.test(value) &&
  value !== '.' &&
  value !== '..' &&
  !/^__.*__$/.test(value);
