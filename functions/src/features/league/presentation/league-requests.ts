import { isHashId, orNull, parserOf } from '../../../core/contract/payload-parser.js';

type NoInput = Readonly<Record<string, never>>;

export const parseEnsureLeagueMembership = parserOf<NoInput>('mutation', {});
export const parseGetLeagueOverview = parserOf<NoInput>('read', {});
export const parseGetLeagueHistory = parserOf<{ readonly cursor: string | null }>('read', {
  cursor: orNull(isHashId),
});
