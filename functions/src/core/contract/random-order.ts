/** Returns an integer from 0 up to, but not including, `limit`. */
export type RandomInt = (limit: number) => number;

/** Fisher–Yates on a copy. */
export function shuffled<T>(items: readonly T[], randomInt: RandomInt): readonly T[] {
  const result = [...items];
  for (let last = result.length - 1; last > 0; last -= 1) {
    const other = randomInt(last + 1);
    const [left, right] = [result[last] as T, result[other] as T];
    result[last] = right;
    result[other] = left;
  }
  return result;
}
