import type { CallableRequest } from 'firebase-functions/v2/https';
import { onCall } from 'firebase-functions/v2/https';

import type { CallableDependencies } from '../../../core/contract/callable-boundary.js';
import { runCallable } from '../../../core/contract/callable-boundary.js';
import type { ParsedRequest } from '../../../core/contract/payload-parser.js';
import type { LeagueStore } from '../application/league-store.js';
import type { LeagueContext } from '../application/league-use-cases.js';
import {
  ensureLeagueMembership,
  getLeagueHistory,
  getLeagueOverview,
} from '../application/league-use-cases.js';
import {
  parseEnsureLeagueMembership,
  parseGetLeagueHistory,
  parseGetLeagueOverview,
} from './league-requests.js';

export interface LeagueCallableDependencies extends CallableDependencies {
  /** Built on first use, after the environment check has passed. */
  readonly leagueStore: () => LeagueStore;
}

export function buildLeagueCallables(dependencies: LeagueCallableDependencies) {
  // App Check enforcement stays off until its own dev gate (PDD-06 10.1).
  const options = { region: 'us-central1', enforceAppCheck: false };
  const { now: clock } = dependencies;

  const callable = <TInput, TData>(
    functionName: string,
    parse: (data: unknown) => ParsedRequest<TInput>,
    useCase: (context: LeagueContext, parse: () => ParsedRequest<TInput>) => Promise<TData>,
  ) =>
    onCall(options, (request: CallableRequest<unknown>) =>
      runCallable(functionName, request, dependencies, (identity, data) =>
        useCase({ store: dependencies.leagueStore(), identity, clock }, () => parse(data)),
      ),
    );

  return {
    ensureLeagueMembership: callable(
      'ensureLeagueMembership',
      parseEnsureLeagueMembership,
      ensureLeagueMembership,
    ),
    getLeagueOverview: callable('getLeagueOverview', parseGetLeagueOverview, getLeagueOverview),
    getLeagueHistory: callable('getLeagueHistory', parseGetLeagueHistory, getLeagueHistory),
  };
}
