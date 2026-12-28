import { inconsistent } from './stored-record.js';

/** From the first to the highest title, with the different correct answers it needs. */
const TITLES = [
  { code: 'STAJYER', threshold: 0 },
  { code: 'AVUKAT', threshold: 100 },
  { code: 'KIDEMLI_AVUKAT', threshold: 500 },
  { code: 'HAKIM', threshold: 1000 },
] as const;

export type TitleCode = (typeof TITLES)[number]['code'];

/** `titleProgress` of PDD-11 4.3 and 9.7. */
export interface TitleProgressData {
  readonly distinctCorrectCount: number;
  readonly currentTitle: TitleCode;
  readonly nextTitle: TitleCode | null;
  readonly nextThreshold: number | null;
  readonly remainingDistinctCorrect: number | null;
}

function rankOf(title: unknown): number {
  const rank = TITLES.findIndex(({ code }) => code === title);
  if (rank < 0) {
    throw inconsistent();
  }
  return rank;
}

/** The title that `count` reaches when it is above `current`; titles never fall. */
export function higherTitle(current: unknown, count: number): TitleCode | null {
  const higher = TITLES.slice(rankOf(current) + 1).filter(({ threshold }) => count >= threshold);
  return higher.at(-1)?.code ?? null;
}

/** Progress after the earned title, which stays when the count goes down. */
export function titleProgress(current: unknown, distinctCorrectCount: number): TitleProgressData {
  const rank = rankOf(current);
  const next = TITLES[rank + 1];
  return {
    distinctCorrectCount,
    currentTitle: TITLES[rank]?.code ?? 'STAJYER',
    nextTitle: next?.code ?? null,
    nextThreshold: next?.threshold ?? null,
    remainingDistinctCorrect:
      next === undefined ? null : Math.max(0, next.threshold - distinctCorrectCount),
  };
}
