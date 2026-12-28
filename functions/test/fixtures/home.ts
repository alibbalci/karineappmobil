import { key } from '../../src/core/keys/key.js';

/** Monday 12:00 in Istanbul (PDD-HOME-001 7). */
export const HOME_T0 = new Date('2026-12-21T09:00:00.000Z');
export const SEASON_ID = '2026-12-21';

export type Fields = Record<string, unknown>;
export type Documents = Record<string, Fields>;

export const FRIEND = 'uid-friend';

export const appConfig = <T>(at: T, overrides: Fields = {}): Fields => ({
  androidMinBuild: 1,
  iosMinBuild: 1,
  maintenanceEnabled: false,
  maintenanceMessage: null,
  configVersion: 1,
  updatedAt: at,
  ...overrides,
});

export const topicIdOf = (courseId: string, slug = 'genel') => key('topic', courseId, slug);
export const questionIdOf = (courseId: string, number: number) =>
  key('question', `fixture-${courseId}-${String(number)}`);
export const versionIdOf = (courseId: string, number: number) =>
  key('question-version', questionIdOf(courseId, number), 'v1');

export function courseDocuments<T>(
  courseId: string,
  displayOrder: number,
  at: T,
  isActive = true,
): Documents {
  const common = { displayOrder, isActive, createdAt: at, updatedAt: at };
  return {
    [`courses/${courseId}`]: { name: `Ders ${courseId}`, slug: courseId, ...common },
    [`topics/${topicIdOf(courseId)}`]: { courseId, name: 'Genel', slug: 'genel', ...common },
  };
}

/** A published question with its version and solution. */
export function questionDocuments<T>(
  courseId: string,
  number: number,
  at: T,
  topicId = topicIdOf(courseId),
): Documents {
  const questionId = questionIdOf(courseId, number);
  const versionId = versionIdOf(courseId, number);
  return {
    [`questions/${questionId}`]: {
      courseId,
      topicId,
      currentVersionId: versionId,
      sourceQuestionId: `fixture-${courseId}-${String(number)}`,
      status: 'PUBLISHED',
      createdAt: at,
      updatedAt: at,
    },
    [`question_versions/${versionId}`]: {
      questionId,
      courseId,
      topicId,
      versionNumber: 1,
      stem: `Yerel test sorusu ${String(number)}`,
      options: ['A', 'B', 'C', 'D', 'E'].map((option) => ({ key: option, text: option })),
      sourceVersionId: 'v1',
      publishedAt: at,
      withdrawnAt: null,
      withdrawalReasonCode: null,
    },
    [`question_solutions/${versionId}`]: {
      questionId,
      correctOptionKey: 'A',
      explanation: 'Yerel test açıklaması',
      sources: [{ name: 'Yerel test kaynağı', version: '1' }],
      publishedAt: at,
    },
  };
}

export const progressPath = (uid: string, courseId: string, number: number) =>
  `users/${uid}/question_progress/${questionIdOf(courseId, number)}`;

export const progress = <T>(practiceAnsweredCount: number, at: T, duelAnsweredCount = 0) => ({
  practiceAnsweredCount,
  duelAnsweredCount,
  lastPracticeAnsweredAt: practiceAnsweredCount > 0 ? at : null,
  lastDuelAnsweredAt: duelAnsweredCount > 0 ? at : null,
  hasCorrectPractice: false,
  hasCorrectDuel: false,
  updatedAt: at,
});

/** An active session over the first `count` questions of the course. */
export function practiceSession<T>(
  uid: string,
  courseId: string,
  count: number,
  at: T,
  overrides: Fields = {},
): Fields {
  const numbers = Array.from({ length: count }, (_, index) => index + 1);
  return {
    userId: uid,
    courseId,
    topicId: null,
    requestedCount: count <= 5 ? 5 : 10,
    questionRefs: numbers.map((number) => ({
      questionId: questionIdOf(courseId, number),
      versionId: versionIdOf(courseId, number),
    })),
    questionVersionIds: numbers.map((number) => versionIdOf(courseId, number)),
    actualCount: count,
    excludedQuestionIndexes: [],
    currentIndex: 0,
    status: 'ACTIVE',
    cancellationReason: null,
    correctCount: 0,
    wrongCount: 0,
    blankCount: 0,
    createdAt: at,
    updatedAt: at,
    finishedAt: null,
    ...overrides,
  };
}

/** A pending friendly invitation that `FRIEND` sent to `uid`. */
export function invitation<T>(uid: string, expiresAt: T, at: T, overrides: Fields = {}): Fields {
  return {
    type: 'FRIENDLY',
    courseId: 'anayasa-hukuku',
    participantIds: [FRIEND, uid],
    deletedParticipantCount: 0,
    initiatorId: FRIEND,
    questionRefs: [],
    questionVersionIds: [],
    status: 'PENDING_ACCEPTANCE',
    invitationExpiresAt: expiresAt,
    acceptedAt: null,
    completionDeadlineAt: null,
    resolutionType: null,
    winnerId: null,
    cancellationReason: null,
    createdAt: at,
    updatedAt: at,
    resolvedAt: null,
    ...overrides,
  };
}

export function notification<T>(uid: string, expiresAt: T, at: T, readAt: T | null = null): Fields {
  return {
    userId: uid,
    eventId: 'fixture',
    type: 'ANNOUNCEMENT',
    title: 'Yerel test bildirimi',
    body: 'Yerel test bildirimi',
    targetType: 'ANNOUNCEMENT',
    targetId: null,
    readAt,
    createdAt: at,
    expiresAt,
  };
}

export function season<T>(startsAt: T, endsAt: T, status = 'OPEN'): Fields {
  return {
    startsAt,
    endsAt,
    timeZone: 'Europe/Istanbul',
    status,
    createdAt: startsAt,
    closedAt: null,
  };
}

export interface Standing<T> {
  readonly uid: string;
  readonly lp: number;
  readonly wins?: number;
  readonly correctCount?: number;
  readonly lpReachedAt: T;
}

export const membershipIdOf = (uid: string, seasonId = SEASON_ID) =>
  key('league-membership', seasonId, uid);
export const groupIdOf = (tier: string, seasonId = SEASON_ID) =>
  key('league-group', seasonId, tier, 1);

/** One league group with all its memberships. */
export function groupDocuments<T>(
  tier: string,
  standings: readonly Standing<T>[],
  at: T,
  seasonId = SEASON_ID,
): Documents {
  const groupId = groupIdOf(tier, seasonId);
  const memberships = standings.map(({ uid, lp, wins = 0, correctCount = 0, lpReachedAt }) => [
    `league_memberships/${membershipIdOf(uid, seasonId)}`,
    {
      seasonId,
      groupId,
      userId: uid,
      leagueTier: tier,
      lp,
      wins,
      draws: 0,
      losses: 0,
      correctCount,
      lpReachedAt,
      joinedAt: at,
      updatedAt: at,
      finalRank: null,
      transition: null,
      nextTier: null,
      finalizedAt: null,
    },
  ]);
  return {
    [`league_groups/${groupId}`]: {
      seasonId,
      leagueTier: tier,
      groupNumber: 1,
      capacity: 8,
      memberCount: standings.length,
      status: 'OPEN',
      createdAt: at,
      closedAt: null,
    },
    ...(Object.fromEntries(memberships) as Documents),
  };
}
