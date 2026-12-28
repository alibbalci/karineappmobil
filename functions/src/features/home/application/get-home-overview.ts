import { assertClientAccess } from '../../../core/auth/client-access.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { CallableEnvelope } from '../../../core/contract/callable-contract.js';
import { membershipIdOf, openMembershipOf } from '../../../core/contract/league-records.js';
import { countUnread } from '../../../core/contract/notification-record.js';
import { requireActivePractice } from '../../../core/contract/practice-session-record.js';
import type { StoredRecord } from '../../../core/contract/stored-record.js';
import {
  activeInDisplayOrder,
  isText,
  requireValue,
} from '../../../core/contract/stored-record.js';
import { seasonWeekAt } from '../../../core/keys/season-week.js';
import { assertWithdrawalsReconciled, toActivePracticeData } from '../domain/active-practice.js';
import {
  courseProgress,
  eligibleQuestionIds,
  questionsInActiveTopics,
} from '../domain/course-progress.js';
import type {
  ActivePracticeData,
  CourseData,
  HomeOverviewData,
  LeagueStanding,
} from '../domain/home-overview.js';
import { pendingStanding, readyStanding } from '../domain/league-standing.js';
import { countIncomingInvites } from '../domain/own-counters.js';
import type { HomeReader, HomeStore } from './home-store.js';

/**
 * Builds the caller's own overview from one snapshot. The order follows
 * PDD-11 11.6: account, request contract, app version, data.
 */
export function getHomeOverview(
  store: HomeStore,
  identity: VerifiedIdentity,
  now: Date,
  parseRequest: () => CallableEnvelope,
): Promise<HomeOverviewData> {
  const { uid } = identity;
  return store.readSnapshot(async (reader) => {
    const { user, publicProfile } = await reader.readyAccount(identity);
    const { client } = parseRequest();
    // Only reads, so the caller still finds running work in maintenance.
    assertClientAccess(await reader.appConfig(), client, 'ALLOW_EXISTING');

    const [notifications, duels, activePractice, courses, standing] = await Promise.all([
      reader.unreadNotifications(uid, now),
      reader.pendingDuels(uid),
      readActivePractice(reader, uid, user['activePracticeSessionId']),
      readCourses(reader, uid),
      readStanding(reader, uid, publicProfile['leagueTier'], now),
    ]);
    return {
      firstName: requireValue(user['firstName'], isText),
      unreadNotificationCount: countUnread(uid, notifications, now),
      activePractice,
      courses,
      leagueCard: { ...standing, incomingInviteCount: countIncomingInvites(uid, duels, now) },
    };
  });
}

async function readActivePractice(
  reader: HomeReader,
  uid: string,
  pointer: unknown,
): Promise<ActivePracticeData | null> {
  if (pointer === null) {
    return null;
  }
  const sessionId = requireValue(pointer, isText);
  const session = requireActivePractice(uid, sessionId, await reader.practiceSession(sessionId));
  const versionIds = session.questionRefs.map(({ versionId }) => versionId);
  assertWithdrawalsReconciled(session, await reader.questionVersions(versionIds));
  return toActivePracticeData(session);
}

async function readCourses(reader: HomeReader, uid: string): Promise<readonly CourseData[]> {
  const courses = activeInDisplayOrder(await reader.activeCourses());
  return Promise.all(courses.map((course) => readCourse(reader, uid, course)));
}

async function readCourse(
  reader: HomeReader,
  uid: string,
  course: StoredRecord,
): Promise<CourseData> {
  const [topics, published] = await Promise.all([
    reader.activeTopics(course.id),
    reader.publishedQuestions(course.id),
  ]);
  const questions = questionsInActiveTopics(course.id, topics, published);
  const versionIds = questions.map(({ versionId }) => versionId);
  const [versions, solutions] = await Promise.all([
    reader.questionVersions(versionIds),
    reader.solutionLinks(versionIds),
  ]);
  const eligibleIds = eligibleQuestionIds(questions, versions, solutions);
  return courseProgress(course, eligibleIds, await reader.questionProgress(uid, eligibleIds));
}

async function readStanding(
  reader: HomeReader,
  uid: string,
  knownTier: unknown,
  now: Date,
): Promise<LeagueStanding> {
  const week = seasonWeekAt(now);
  const [season, ownMembership] = await Promise.all([
    reader.leagueSeason(week.seasonId),
    reader.leagueMembership(membershipIdOf(week.seasonId, uid)),
  ]);
  const membership = openMembershipOf(week, uid, season, ownMembership);
  if (membership === null) {
    return pendingStanding(knownTier, week, season);
  }
  const [group, members] = await Promise.all([
    reader.leagueGroup(membership.groupId),
    reader.leagueGroupMembers(membership.groupId),
  ]);
  return readyStanding(membership, group, members);
}
