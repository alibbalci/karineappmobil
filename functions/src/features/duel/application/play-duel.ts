import type { DuelBoard } from '../domain/duel-board.js';
import type { DuelLockData, DuelStateData } from '../domain/duel-data.js';
import { toLockData } from '../domain/duel-data.js';
import type { AnswerRequest } from '../domain/duel-moves.js';
import { lockAnswer, openQuestion, requirePlayable } from '../domain/duel-moves.js';
import { moveDuel } from './commit-duel.js';
import type { DuelInput } from './duel-invitations.js';
import { refusedEffect } from './duel-invitations.js';
import type { DuelContext, DuelEffect, DuelRequest, DuelScope } from './duel-request.js';
import { runMutation } from './duel-request.js';
import { describeState, readBoard, readOwnDuel, viewerOf } from './load-duel.js';

export type OpenInput = { readonly duelId: string; readonly expectedQuestionIndex: number };
export type SubmitInput = {
  readonly [Name in keyof AnswerRequest]: AnswerRequest[Name];
} & { readonly duelId: string };

export function openDuelQuestion(
  context: DuelContext,
  parse: () => DuelRequest<OpenInput>,
): Promise<DuelStateData> {
  return runMutation(
    context,
    { functionName: 'openDuelQuestion', maintenanceOf: () => 'ALLOW_EXISTING' },
    parse,
    (scope) =>
      changeState(context, scope, (board, now) => {
        const { uid, isMaintenance, input } = scope;
        requirePlayable(board.duel, uid, isMaintenance);
        return openQuestion(board, uid, input.expectedQuestionIndex, now);
      }),
    (scope, duelId) => readState(context, scope, duelId),
  );
}

/** Stores what time has decided; it never opens a question. */
export function syncDuelState(
  context: DuelContext,
  parse: () => DuelRequest<DuelInput>,
): Promise<DuelStateData> {
  return runMutation(
    context,
    { functionName: 'syncDuelState', maintenanceOf: () => 'ALLOW_EXISTING' },
    parse,
    (scope) => changeState(context, scope, (board) => board),
    (scope, duelId) => readState(context, scope, duelId),
  );
}

export function submitDuelAnswer(
  context: DuelContext,
  parse: () => DuelRequest<SubmitInput>,
): Promise<DuelLockData> {
  return runMutation(
    context,
    { functionName: 'submitDuelAnswer', maintenanceOf: () => 'ALLOW_EXISTING' },
    parse,
    async (scope) => {
      const { uid, isMaintenance, input } = scope;
      const { duelId, questionIndex } = input;
      const { board, refusal, writes } = await moveDuel(context, scope, duelId, (current, now) =>
        lockAnswer(current, uid, input, isMaintenance, now),
      );
      if (refusal !== null) {
        return refusedEffect(duelId, writes, refusal);
      }
      const data = toLockData(board, uid, questionIndex);
      return {
        resourceId: duelId,
        isAccepted: true,
        resultMeta: { questionIndex },
        writes,
        respond: () => data,
      };
    },
    async (scope, duelId) => {
      const board = await readBoard(scope.reader, await readOwnDuel(scope, duelId));
      return toLockData(board, scope.uid, scope.input.questionIndex);
    },
  );
}

async function changeState(
  context: DuelContext,
  scope: DuelScope<DuelInput>,
  move: (board: DuelBoard, now: Date) => DuelBoard,
): Promise<DuelEffect<DuelStateData>> {
  const { duelId } = scope.input;
  const { board, refusal, now, writes } = await moveDuel(context, scope, duelId, move);
  if (refusal !== null) {
    return refusedEffect(duelId, writes, refusal);
  }
  const state = await describeState(scope.reader, board, await viewerOf(scope, now));
  return {
    resourceId: duelId,
    isAccepted: true,
    resultMeta: {},
    writes,
    respond: () => state,
  };
}

/** The current state for a read or a repeated request; it changes nothing. */
export async function readState(
  { clock }: DuelContext,
  scope: DuelScope<unknown>,
  duelId: string,
): Promise<DuelStateData> {
  const board = await readBoard(scope.reader, await readOwnDuel(scope, duelId));
  return describeState(scope.reader, board, await viewerOf(scope, clock()));
}
