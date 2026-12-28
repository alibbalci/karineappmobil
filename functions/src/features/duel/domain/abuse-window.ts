import type { StoredFields } from '../../../core/contract/stored-record.js';
import { isCount, isFields, requireValue } from '../../../core/contract/stored-record.js';
import { RateLimitedError } from '../../../core/errors/app-error.js';

/** Fixed UTC windows of PDD-06 10.2. */
const LIMITS = {
  opponentLookup: { windowSeconds: 60, limit: 20 },
  duelInvite: { windowSeconds: 3600, limit: 10 },
} as const;

/** The stored `abuseWindows` with one more use, or RATE_LIMITED. */
export function countUse(
  abuseWindows: unknown,
  name: keyof typeof LIMITS,
  now: Date,
): StoredFields {
  const windows = requireValue(abuseWindows, isFields);
  const { windowSeconds, limit } = LIMITS[name];
  const nowSeconds = Math.floor(now.getTime() / 1000);
  const windowStartSec = Math.floor(nowSeconds / windowSeconds) * windowSeconds;
  const stored = windows[name];
  const current = stored === undefined ? null : requireValue(stored, isFields);
  const count =
    current?.['windowStartSec'] === windowStartSec ? requireValue(current['count'], isCount) : 0;
  if (count >= limit) {
    throw new RateLimitedError(Math.max(1, windowStartSec + windowSeconds - nowSeconds));
  }
  return { ...windows, [name]: { windowStartSec, count: count + 1 } };
}
