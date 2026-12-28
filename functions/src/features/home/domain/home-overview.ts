export const LEAGUE_TIERS = ['SULH', 'ASLIYE', 'ISTINAF', 'YARGITAY', 'GENEL_KURUL'] as const;

export type LeagueTier = (typeof LEAGUE_TIERS)[number];
export type PromotionZone = 'IN_ZONE' | 'OUT_OF_ZONE' | 'NOT_APPLICABLE';

/** The `data` object of `getHomeOverview` (PDD-11 4.2), field by field. */
export interface HomeOverviewData {
  readonly firstName: string;
  readonly unreadNotificationCount: number;
  readonly activePractice: ActivePracticeData | null;
  readonly courses: readonly CourseData[];
  readonly leagueCard: LeagueCardData;
}

export interface ActivePracticeData {
  readonly sessionId: string;
  readonly courseId: string;
  readonly topicId: string | null;
  readonly actualCount: number;
  readonly excludedCount: number;
  readonly evaluatedCount: number;
  readonly answeredCount: number;
  readonly currentIndex: number;
}

export interface CourseData {
  readonly courseId: string;
  readonly name: string;
  readonly displayOrder: number;
  readonly eligibleQuestionCount: number;
  readonly distinctAnsweredCount: number;
  readonly progressPercent: number;
}

export interface LeagueStanding {
  readonly state: 'READY' | 'PENDING_MEMBERSHIP';
  readonly leagueTier: LeagueTier | null;
  readonly seasonId: string | null;
  readonly lp: number | null;
  readonly rank: number | null;
  readonly groupSize: number | null;
  readonly promotionZone: PromotionZone | null;
}

export interface LeagueCardData extends LeagueStanding {
  readonly incomingInviteCount: number;
}
