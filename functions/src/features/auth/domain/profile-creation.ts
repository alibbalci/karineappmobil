import type { ProfileInput } from './profile-input.js';

/** The operation record fields that decide a replay (PDD-11 5.2). */
export interface OperationIdentity {
  readonly functionName: string;
  readonly contractVersion: number;
  readonly payloadHash: string;
}

export type ProfileStatus = 'CREATED' | 'ALREADY_CREATED';

/** Initial documents of PDD-04 3.1-3.3 and 8.1, all with one timestamp. */
export function initialDocuments<TTimestamp>(uid: string, input: ProfileInput, at: TTimestamp) {
  const duelCounters = { wins: 0, draws: 0, losses: 0, forfeitWins: 0, forfeitLosses: 0 };
  return {
    user: {
      firstName: input.firstName,
      lastName: input.lastName,
      username: input.username,
      role: 'USER',
      membershipPlan: 'FREE',
      status: 'ACTIVE',
      createdAt: at,
      updatedAt: at,
      activePracticeSessionId: null,
      activeRankedDuelId: null,
      activeFriendlyDuelIds: [],
      deletionRequestedAt: null,
      deletionOperationId: null,
      minAuthTimeSec: 0,
      accountStatusOperationId: null,
      avatarUpload: null,
      avatarUploadRate: null,
      abuseWindows: {},
    },
    publicProfile: {
      username: input.username,
      avatarPath: null,
      leagueTier: 'SULH',
      title: 'STAJYER',
      updatedAt: at,
    },
    reservation: { uid, createdAt: at },
    statistics: {
      practice: {
        correctCount: 0,
        wrongCount: 0,
        blankCount: 0,
        completedSessionCount: 0,
        abandonedSessionCount: 0,
      },
      friendly: { ...duelCounters },
      ranked: { ...duelCounters },
      distinctCorrectCount: 0,
      currentStreak: 0,
      lastActivityDayKey: null,
      updatedAt: at,
    },
  };
}

/** The finished `api_operations` record; it holds no personal payload. */
export function succeededOperation<TTimestamp>(
  uid: string,
  operationId: string,
  identity: OperationIdentity,
  profileStatus: ProfileStatus,
  at: TTimestamp,
) {
  return {
    actorUserId: uid,
    operationId,
    functionName: identity.functionName,
    contractVersion: identity.contractVersion,
    payloadHash: identity.payloadHash,
    status: 'SUCCEEDED',
    resourceType: 'PROFILE',
    resourceId: uid,
    resultMeta: { profileStatus },
    errorCode: null,
    createdAt: at,
    updatedAt: at,
    completedAt: at,
  };
}

export function isSameOperation(
  stored: Readonly<Record<string, unknown>>,
  requested: OperationIdentity,
): boolean {
  return (
    stored['functionName'] === requested.functionName &&
    stored['contractVersion'] === requested.contractVersion &&
    stored['payloadHash'] === requested.payloadHash
  );
}

export function isSameProfile(
  user: Readonly<Record<string, unknown>>,
  input: ProfileInput,
): boolean {
  return (
    user['firstName'] === input.firstName &&
    user['lastName'] === input.lastName &&
    user['username'] === input.username
  );
}
