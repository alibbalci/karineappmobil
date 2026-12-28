import type { CallableRequest } from 'firebase-functions/v2/https';
import { onCall } from 'firebase-functions/v2/https';

import type { CallableDependencies } from '../../../core/contract/callable-boundary.js';
import { runCallable } from '../../../core/contract/callable-boundary.js';
import {
  abandonPracticeSession,
  advancePracticeQuestion,
} from '../application/move-practice-session.js';
import type { PracticeContext, PracticeRequest } from '../application/practice-request.js';
import type { PracticeStore } from '../application/practice-store.js';
import { getPracticeCatalog } from '../application/question-catalog.js';
import {
  getPracticeHistory,
  getPracticeReview,
  getPracticeSession,
} from '../application/read-practice.js';
import { startPracticeSession } from '../application/start-practice-session.js';
import { submitPracticeAnswer } from '../application/submit-practice-answer.js';
import {
  parseAbandonPracticeSession,
  parseAdvancePracticeQuestion,
  parseGetPracticeCatalog,
  parseGetPracticeHistory,
  parseGetPracticeReview,
  parseGetPracticeSession,
  parseStartPracticeSession,
  parseSubmitPracticeAnswer,
} from './practice-requests.js';

export interface PracticeCallableDependencies
  extends
    CallableDependencies,
    Pick<PracticeContext, 'randomInt' | 'newSessionId' | 'awardAchievements' | 'reportEvent'> {
  /** Built on first use, after the environment check has passed. */
  readonly practiceStore: () => PracticeStore;
}

export function buildPracticeCallables(dependencies: PracticeCallableDependencies) {
  // App Check enforcement stays off until its own dev gate (PDD-06 10.1).
  const options = { region: 'us-central1', enforceAppCheck: false };
  const { randomInt, newSessionId, awardAchievements, reportEvent } = dependencies;

  const callable = <TInput, TData>(
    functionName: string,
    parse: (data: unknown) => PracticeRequest<TInput>,
    useCase: (context: PracticeContext, parse: () => PracticeRequest<TInput>) => Promise<TData>,
  ) =>
    onCall(options, (request: CallableRequest<unknown>) => {
      // One server time is stored, decides the day and is the reported time.
      const now = dependencies.now();
      return runCallable(
        functionName,
        request,
        { ...dependencies, now: () => now },
        (identity, data) => {
          const store = dependencies.practiceStore();
          const context = {
            store,
            identity,
            now,
            randomInt,
            newSessionId,
            awardAchievements,
            reportEvent,
          };
          return useCase(context, () => parse(data));
        },
      );
    });

  return {
    getPracticeCatalog: callable('getPracticeCatalog', parseGetPracticeCatalog, getPracticeCatalog),
    startPracticeSession: callable(
      'startPracticeSession',
      parseStartPracticeSession,
      startPracticeSession,
    ),
    getPracticeSession: callable('getPracticeSession', parseGetPracticeSession, getPracticeSession),
    submitPracticeAnswer: callable(
      'submitPracticeAnswer',
      parseSubmitPracticeAnswer,
      submitPracticeAnswer,
    ),
    advancePracticeQuestion: callable(
      'advancePracticeQuestion',
      parseAdvancePracticeQuestion,
      advancePracticeQuestion,
    ),
    abandonPracticeSession: callable(
      'abandonPracticeSession',
      parseAbandonPracticeSession,
      abandonPracticeSession,
    ),
    getPracticeHistory: callable('getPracticeHistory', parseGetPracticeHistory, getPracticeHistory),
    getPracticeReview: callable('getPracticeReview', parseGetPracticeReview, getPracticeReview),
  };
}
