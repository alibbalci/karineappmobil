import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type { Instant } from '../../../core/contract/stored-record.js';
import type { PracticeSessionData } from '../domain/practice-data.js';
import { toSessionData } from '../domain/practice-data.js';
import type { PracticeSession } from '../domain/practice-session.js';
import { abandon, advance } from '../domain/practice-session.js';
import { projectFinishedSession } from '../domain/practice-statistics.js';
import { readOwnSession, sessionPath } from './own-session.js';
import type {
  PracticeContext,
  PracticeEffect,
  PracticeRequest,
  PracticeScope,
} from './practice-request.js';
import { runMutation } from './practice-request.js';

export type AdvanceInput = {
  readonly sessionId: string;
  readonly fromQuestionIndex: number;
};

export type AbandonInput = {
  readonly sessionId: string;
};

export function advancePracticeQuestion(
  context: PracticeContext,
  parse: () => PracticeRequest<AdvanceInput>,
): Promise<PracticeSessionData> {
  return runMutation(
    context,
    { functionName: 'advancePracticeQuestion', maintenance: 'ALLOW_EXISTING' },
    parse,
    (scope, at) =>
      move(context, scope, at, (session) => advance(session, scope.input.fromQuestionIndex, at)),
    replay,
  );
}

export function abandonPracticeSession(
  context: PracticeContext,
  parse: () => PracticeRequest<AbandonInput>,
): Promise<PracticeSessionData> {
  return runMutation(
    context,
    { functionName: 'abandonPracticeSession', maintenance: 'ALLOW_EXISTING' },
    parse,
    (scope, at) => move(context, scope, at, (session) => abandon(session, at)),
    replay,
  );
}

const replay = async (
  scope: PracticeScope<unknown>,
  sessionId: string,
): Promise<PracticeSessionData> => toSessionData(await readOwnSession(scope, sessionId));

async function move(
  context: PracticeContext,
  scope: PracticeScope<{ readonly sessionId: string }>,
  at: Instant,
  transition: (session: PracticeSession) => PracticeSession,
): Promise<PracticeEffect<PracticeSessionData>> {
  const { sessionId } = scope.input;
  const next = transition(await readOwnSession(scope, sessionId));
  const { status, currentIndex, finishedAt } = next.record;
  return {
    sessionId,
    resultMeta: { questionIndex: currentIndex },
    writes: [
      {
        kind: 'update',
        path: sessionPath(sessionId),
        fields: { status, currentIndex, finishedAt, updatedAt: at },
      },
      ...(status === 'COMPLETED' || status === 'ABANDONED'
        ? await finishWrites(context, scope, status, at)
        : []),
    ],
    result: toSessionData(next),
  };
}

/** Pointer, counter and award follow the terminal state exactly once. */
async function finishWrites(
  { now, awardAchievements }: PracticeContext,
  { reader, uid, input: { sessionId } }: PracticeScope<{ readonly sessionId: string }>,
  status: 'COMPLETED' | 'ABANDONED',
  at: Instant,
): Promise<readonly DocumentWrite[]> {
  const path = `user_statistics/${uid}`;
  const events =
    status === 'COMPLETED'
      ? [{ metric: 'COMPLETED_PRACTICE', value: 1, sourceEventId: sessionId } as const]
      : [];
  return [
    {
      kind: 'update',
      path: `users/${uid}`,
      fields: { activePracticeSessionId: null, updatedAt: at },
    },
    {
      kind: 'update',
      path,
      fields: projectFinishedSession(await reader.document(path), status, at),
    },
    ...(await awardAchievements(reader, uid, events, now)),
  ];
}
