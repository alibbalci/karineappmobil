import { isUuidV4 } from '../../../core/contract/callable-contract.js';
import { isCourseId, isHashId, orNull, parserOf } from '../../../core/contract/payload-parser.js';
import type { OptionKey } from '../../../core/contract/question-content.js';
import { isOptionKey } from '../../../core/contract/question-content.js';
import { isCount } from '../../../core/contract/stored-record.js';
import type {
  DuelInput,
  InvitationInput,
  OpponentInput,
  ResponseInput,
} from '../application/duel-invitations.js';
import type { OpenInput, SubmitInput } from '../application/play-duel.js';
import type { CancelQueueInput, JoinInput } from '../application/ranked-requests.js';
import { QUESTION_COUNT } from '../domain/duel-record.js';

/** The stored form of PDD-06 4; a search never normalizes what it gets. */
const USERNAME = /^[a-z0-9_]{3,20}$/;
/** An Auth UID that is safe as one path segment. */
const USER_ID = /^[A-Za-z0-9_-]{1,128}$/;

const isUsername = (value: unknown): value is string =>
  typeof value === 'string' && USERNAME.test(value);
const isUserId = (value: unknown): value is string =>
  typeof value === 'string' && USER_ID.test(value);
const isQuestionIndex = (value: unknown): value is number =>
  isCount(value) && value < QUESTION_COUNT;
const isDecision = (value: unknown): value is ResponseInput['decision'] =>
  value === 'ACCEPT' || value === 'REJECT';

const duelOnly = { duelId: isUuidV4 };

export const parseGetDuelLobby = parserOf<{ readonly incomingCursor: string | null }>('read', {
  incomingCursor: orNull(isUuidV4),
});
export const parseFindDuelOpponent = parserOf<OpponentInput>('read', { username: isUsername });
export const parseCreateDuelInvitation = parserOf<InvitationInput>('mutation', {
  opponentUserId: isUserId,
  opponentUsername: isUsername,
  courseId: isCourseId,
});
export const parseRespondToDuelInvitation = parserOf<ResponseInput>('mutation', {
  ...duelOnly,
  decision: isDecision,
});
export const parseCancelDuelInvitation = parserOf<DuelInput>('mutation', duelOnly);
export const parseGetDuelState = parserOf<DuelInput>('read', duelOnly);
export const parseOpenDuelQuestion = parserOf<OpenInput>('mutation', {
  ...duelOnly,
  expectedQuestionIndex: isQuestionIndex,
});
export const parseSubmitDuelAnswer = parserOf<SubmitInput>('mutation', {
  ...duelOnly,
  questionIndex: isQuestionIndex,
  questionId: isHashId,
  versionId: isHashId,
  selectedOptionKey: (value): value is OptionKey => isOptionKey(value),
});
export const parseSyncDuelState = parserOf<DuelInput>('mutation', duelOnly);
export const parseGetDuelResult = parserOf<DuelInput>('read', duelOnly);
export const parseGetDuelHistory = parserOf<{ readonly cursor: string | null }>('read', {
  cursor: orNull(isUuidV4),
});
export const parseGetDuelReview = parserOf<DuelInput>('read', duelOnly);
export const parseJoinRankedQueue = parserOf<JoinInput>('mutation', { courseId: isCourseId });
export const parseGetRankedQueueStatus = parserOf<Readonly<Record<string, never>>>('read', {});
export const parseCancelRankedQueue = parserOf<CancelQueueInput>('mutation', {
  requestId: isUuidV4,
});
