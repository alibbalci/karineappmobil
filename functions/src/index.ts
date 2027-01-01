import { randomInt, randomUUID } from 'node:crypto';

import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';

import type { ReadAccountHealth } from './core/auth/account-health.js';
import {
  readAuthRecords,
  readOwnEmail,
  verifyIdentity,
} from './core/auth/admin-identity-verifier.js';
import {
  assertAppProject,
  requireDevRuntimeProject,
  requireRuntimeProject,
} from './core/auth/runtime-environment.js';
import type { Suspension } from './core/auth/suspension.js';
import type { CallableDependencies } from './core/contract/callable-boundary.js';
import { createMaintenanceStore } from './core/contract/maintenance-lease.js';
import type { MaintenanceDependencies } from './core/contract/maintenance-worker.js';
import { awardAchievements } from './features/achievements/application/award-achievements.js';
import { createFirestoreAchievementStore } from './features/achievements/data/firestore-achievement-store.js';
import { buildAchievementCallables } from './features/achievements/presentation/achievement-callables.js';
import {
  createFirestoreAccountStore,
  readAccountHealth,
  readReadyAccount,
} from './features/auth/data/firestore-account-store.js';
import { createFirestoreAdminStore } from './features/auth/data/firestore-admin-store.js';
import { buildAdminCallables } from './features/auth/presentation/admin-callables.js';
import { buildAdminWorker } from './features/auth/presentation/admin-worker-dev.js';
import { buildAuthCallables } from './features/auth/presentation/auth-callables.js';
import { cancelSuspendedDuels } from './features/duel/application/cancel-suspended-duels.js';
import { resolveDuelTarget } from './features/duel/application/resolve-duel-target.js';
import { createFirestoreDuelStore } from './features/duel/data/firestore-duel-store.js';
import { buildDuelCallables } from './features/duel/presentation/duel-callables.js';
import { createFirestoreHomeStore } from './features/home/data/firestore-home-store.js';
import { buildHomeCallables } from './features/home/presentation/home-callables.js';
import { enrollInternally } from './features/league/application/enroll-member.js';
import { resolveLeagueTarget } from './features/league/application/resolve-league-target.js';
import { createFirestoreLeagueStore } from './features/league/data/firestore-league-store.js';
import { buildLeagueCallables } from './features/league/presentation/league-callables.js';
import { buildLeagueWorker } from './features/league/presentation/league-worker-dev.js';
import { createFirestoreNotificationStore } from './features/notifications/data/firestore-notification-store.js';
import { buildNotificationCallables } from './features/notifications/presentation/notification-callables.js';
import { cancelSuspendedPractice } from './features/practice/application/cancel-suspended-practice.js';
import { createFirestorePracticeStore } from './features/practice/data/firestore-practice-store.js';
import { buildPracticeCallables } from './features/practice/presentation/practice-callables.js';
import { createFirestoreProfileStore } from './features/profile/data/firestore-profile-store.js';
import { buildProfileCallables } from './features/profile/presentation/profile-callables.js';

/** The default app, only for the trusted project; credentials come from the runtime. */
const adminApp = () => {
  const projectId = requireRuntimeProject(process.env);
  const app = getApps().find(({ name }) => name === '[DEFAULT]') ?? initializeApp();
  assertAppProject(app.options.projectId, projectId);
  return app;
};
const now = () => new Date();

const callableDependencies: CallableDependencies = {
  assertEnvironment: () => {
    requireRuntimeProject(process.env);
  },
  verifyIdentity: (rawToken) => verifyIdentity(getAuth(adminApp()), rawToken),
  now,
  log: (entry) => {
    logger.info('callable', entry);
  },
};

const accountChecks = {
  readReadyAccount,
  readAccountHealth: (...target: Parameters<ReadAccountHealth>) =>
    readAccountHealth(getAuth(adminApp()), ...target),
};

const authCallables = buildAuthCallables({
  ...callableDependencies,
  accountStore: () => createFirestoreAccountStore(getFirestore(adminApp()), now),
});

const adminCallables = buildAdminCallables({
  ...callableDependencies,
  adminStore: () => createFirestoreAdminStore(getFirestore(adminApp())),
  readAuthRecords: (uids) => readAuthRecords(getAuth(adminApp()), uids),
  newAnnouncementId: () => randomUUID(),
});

const homeCallables = buildHomeCallables({
  ...callableDependencies,
  homeStore: () => createFirestoreHomeStore(getFirestore(adminApp()), readReadyAccount),
});

const practiceCallables = buildPracticeCallables({
  ...callableDependencies,
  practiceStore: () => createFirestorePracticeStore(getFirestore(adminApp()), readReadyAccount),
  randomInt: (limit) => randomInt(limit),
  newSessionId: () => randomUUID(),
  awardAchievements,
  reportEvent: (eventCode) => {
    logger.warn('integrity', { eventCode });
  },
});

const duelCallables = buildDuelCallables({
  ...callableDependencies,
  duelStore: () => createFirestoreDuelStore(getFirestore(adminApp()), accountChecks),
  randomInt: (limit) => randomInt(limit),
  newDuelId: () => randomUUID(),
  awardAchievements,
  reportEvent: (eventCode) => {
    logger.warn('integrity', { eventCode });
  },
});

const leagueCallables = buildLeagueCallables({
  ...callableDependencies,
  leagueStore: () => createFirestoreLeagueStore(getFirestore(adminApp()), accountChecks),
});

const profileCallables = buildProfileCallables({
  ...callableDependencies,
  profileStore: () => createFirestoreProfileStore(getFirestore(adminApp()), readReadyAccount),
  readOwnEmail: (uid) => readOwnEmail(getAuth(adminApp()), uid),
});

const achievementCallables = buildAchievementCallables({
  ...callableDependencies,
  achievementStore: () =>
    createFirestoreAchievementStore(getFirestore(adminApp()), readReadyAccount),
});

const notificationCallables = buildNotificationCallables({
  ...callableDependencies,
  notificationStore: () =>
    createFirestoreNotificationStore(getFirestore(adminApp()), readReadyAccount),
  resolveDuelTarget,
  resolveLeagueTarget,
});

const maintenanceDependencies: MaintenanceDependencies = {
  assertEnvironment: () => {
    requireDevRuntimeProject(process.env);
  },
  clock: now,
  newLeaseId: () => randomUUID(),
  maintenanceStore: (worker) => createMaintenanceStore(getFirestore(adminApp()), worker),
  log: (entry, isWarning) => {
    logger[isWarning ? 'warn' : 'info']('maintenance', entry);
  },
};

/** Scheduled, dev only: weeks, overdue duels, verdicts, reminders and the queue. */
export const runLeagueMaintenance = buildLeagueWorker({
  ...maintenanceDependencies,
  leagueServices: () => {
    const database = getFirestore(adminApp());
    const league = {
      store: createFirestoreLeagueStore(database, accountChecks),
      clock: now,
      awardAchievements,
    };
    const duels = {
      store: createFirestoreDuelStore(database, accountChecks),
      clock: now,
      awardAchievements,
      enrollMember: (uid: string) => enrollInternally(league, uid),
      randomInt: (limit: number) => randomInt(limit),
      newDuelId: () => randomUUID(),
      reportEvent: (eventCode: string) => {
        logger.warn('integrity', { eventCode });
      },
    };
    return { league, duels };
  },
});

/** Scheduled, dev only: accepted suspensions and published announcements. */
export const runAdminMaintenance = buildAdminWorker({
  ...maintenanceDependencies,
  adminServices: () => {
    const [auth, database] = [getAuth(adminApp()), getFirestore(adminApp())];
    const practice = {
      store: createFirestorePracticeStore(database, readReadyAccount),
      clock: now,
    };
    const duels = {
      store: createFirestoreDuelStore(database, accountChecks),
      clock: now,
      awardAchievements,
    };
    return {
      store: createFirestoreAdminStore(database),
      clock: now,
      readAuthRecords: (uids: readonly string[]) => readAuthRecords(auth, uids),
      steps: [
        (suspension: Suspension) => cancelSuspendedPractice(practice, suspension),
        (suspension: Suspension, isInTime: () => boolean) =>
          cancelSuspendedDuels(duels, suspension, isInTime),
      ],
    };
  },
});

export const createUserProfile = authCallables.createUserProfile;
export const getSessionState = authCallables.getSessionState;
export const adminGetUsers = adminCallables.adminGetUsers;
export const adminGetUser = adminCallables.adminGetUser;
export const adminSetUserStatus = adminCallables.adminSetUserStatus;
export const adminGetMobileConfig = adminCallables.adminGetMobileConfig;
export const adminUpdateMobileConfig = adminCallables.adminUpdateMobileConfig;
export const adminGetAnnouncements = adminCallables.adminGetAnnouncements;
export const adminCreateAnnouncement = adminCallables.adminCreateAnnouncement;
export const adminPublishAnnouncement = adminCallables.adminPublishAnnouncement;
export const adminCancelAnnouncement = adminCallables.adminCancelAnnouncement;
export const adminGetAuditLogs = adminCallables.adminGetAuditLogs;
export const getHomeOverview = homeCallables.getHomeOverview;
export const getPracticeCatalog = practiceCallables.getPracticeCatalog;
export const startPracticeSession = practiceCallables.startPracticeSession;
export const getPracticeSession = practiceCallables.getPracticeSession;
export const submitPracticeAnswer = practiceCallables.submitPracticeAnswer;
export const advancePracticeQuestion = practiceCallables.advancePracticeQuestion;
export const abandonPracticeSession = practiceCallables.abandonPracticeSession;
export const getPracticeHistory = practiceCallables.getPracticeHistory;
export const getPracticeReview = practiceCallables.getPracticeReview;
export const getDuelLobby = duelCallables.getDuelLobby;
export const findDuelOpponent = duelCallables.findDuelOpponent;
export const createDuelInvitation = duelCallables.createDuelInvitation;
export const respondToDuelInvitation = duelCallables.respondToDuelInvitation;
export const cancelDuelInvitation = duelCallables.cancelDuelInvitation;
export const getDuelState = duelCallables.getDuelState;
export const openDuelQuestion = duelCallables.openDuelQuestion;
export const submitDuelAnswer = duelCallables.submitDuelAnswer;
export const syncDuelState = duelCallables.syncDuelState;
export const getDuelResult = duelCallables.getDuelResult;
export const getDuelHistory = duelCallables.getDuelHistory;
export const getDuelReview = duelCallables.getDuelReview;
export const joinRankedQueue = duelCallables.joinRankedQueue;
export const getRankedQueueStatus = duelCallables.getRankedQueueStatus;
export const cancelRankedQueue = duelCallables.cancelRankedQueue;
export const ensureLeagueMembership = leagueCallables.ensureLeagueMembership;
export const getLeagueOverview = leagueCallables.getLeagueOverview;
export const getLeagueHistory = leagueCallables.getLeagueHistory;
export const getMyProfileOverview = profileCallables.getMyProfileOverview;
export const updateMyProfile = profileCallables.updateMyProfile;
export const getAchievementOverview = achievementCallables.getAchievementOverview;
export const getNotifications = notificationCallables.getNotifications;
export const getNotificationUnreadCount = notificationCallables.getNotificationUnreadCount;
export const markNotificationRead = notificationCallables.markNotificationRead;
export const markAllNotificationsRead = notificationCallables.markAllNotificationsRead;
export const getNotificationTarget = notificationCallables.getNotificationTarget;
