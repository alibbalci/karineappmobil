import type { CallableRequest } from 'firebase-functions/v2/https';
import { onCall } from 'firebase-functions/v2/https';

import type { CallableDependencies } from '../../../core/contract/callable-boundary.js';
import { runCallable } from '../../../core/contract/callable-boundary.js';
import {
  cancelDuelInvitation,
  createDuelInvitation,
  findDuelOpponent,
  respondToDuelInvitation,
} from '../application/duel-invitations.js';
import type { DuelContext, DuelRequest } from '../application/duel-request.js';
import type { DuelStore } from '../application/duel-store.js';
import { openDuelQuestion, submitDuelAnswer, syncDuelState } from '../application/play-duel.js';
import {
  getDuelHistory,
  getDuelLobby,
  getDuelResult,
  getDuelReview,
  getDuelState,
} from '../application/read-duel.js';
import {
  cancelRankedQueue,
  getRankedQueueStatus,
  joinRankedQueue,
} from '../application/ranked-requests.js';
import {
  parseCancelDuelInvitation,
  parseCancelRankedQueue,
  parseCreateDuelInvitation,
  parseFindDuelOpponent,
  parseGetDuelHistory,
  parseGetDuelLobby,
  parseGetDuelResult,
  parseGetDuelReview,
  parseGetDuelState,
  parseGetRankedQueueStatus,
  parseJoinRankedQueue,
  parseOpenDuelQuestion,
  parseRespondToDuelInvitation,
  parseSubmitDuelAnswer,
  parseSyncDuelState,
} from './duel-requests.js';

export interface DuelCallableDependencies
  extends
    CallableDependencies,
    Pick<DuelContext, 'randomInt' | 'newDuelId' | 'awardAchievements' | 'reportEvent'> {
  /** Built on first use, after the environment check has passed. */
  readonly duelStore: () => DuelStore;
}

export function buildDuelCallables(dependencies: DuelCallableDependencies) {
  // App Check enforcement stays off until its own dev gate (PDD-06 10.1).
  const options = { region: 'us-central1', enforceAppCheck: false };
  const { now: clock, randomInt, newDuelId, awardAchievements, reportEvent } = dependencies;

  const callable = <TInput, TData>(
    functionName: string,
    parse: (data: unknown) => DuelRequest<TInput>,
    useCase: (context: DuelContext, parse: () => DuelRequest<TInput>) => Promise<TData>,
  ) =>
    onCall(options, (request: CallableRequest<unknown>) =>
      runCallable(functionName, request, dependencies, (identity, data) => {
        const store = dependencies.duelStore();
        const context = {
          store,
          identity,
          clock,
          randomInt,
          newDuelId,
          awardAchievements,
          reportEvent,
        };
        return useCase(context, () => parse(data));
      }),
    );

  return {
    getDuelLobby: callable('getDuelLobby', parseGetDuelLobby, getDuelLobby),
    findDuelOpponent: callable('findDuelOpponent', parseFindDuelOpponent, findDuelOpponent),
    createDuelInvitation: callable(
      'createDuelInvitation',
      parseCreateDuelInvitation,
      createDuelInvitation,
    ),
    respondToDuelInvitation: callable(
      'respondToDuelInvitation',
      parseRespondToDuelInvitation,
      respondToDuelInvitation,
    ),
    cancelDuelInvitation: callable(
      'cancelDuelInvitation',
      parseCancelDuelInvitation,
      cancelDuelInvitation,
    ),
    getDuelState: callable('getDuelState', parseGetDuelState, getDuelState),
    openDuelQuestion: callable('openDuelQuestion', parseOpenDuelQuestion, openDuelQuestion),
    submitDuelAnswer: callable('submitDuelAnswer', parseSubmitDuelAnswer, submitDuelAnswer),
    syncDuelState: callable('syncDuelState', parseSyncDuelState, syncDuelState),
    getDuelResult: callable('getDuelResult', parseGetDuelResult, getDuelResult),
    getDuelHistory: callable('getDuelHistory', parseGetDuelHistory, getDuelHistory),
    getDuelReview: callable('getDuelReview', parseGetDuelReview, getDuelReview),
    joinRankedQueue: callable('joinRankedQueue', parseJoinRankedQueue, joinRankedQueue),
    getRankedQueueStatus: callable(
      'getRankedQueueStatus',
      parseGetRankedQueueStatus,
      getRankedQueueStatus,
    ),
    cancelRankedQueue: callable('cancelRankedQueue', parseCancelRankedQueue, cancelRankedQueue),
  };
}
