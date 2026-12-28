import { randomInt, randomUUID } from 'node:crypto';

import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';

import type { ReadAccountHealth } from './core/auth/account-health.js';
import { verifyIdentity } from './core/auth/admin-identity-verifier.js';
import { assertLocalEnvironment } from './core/auth/local-environment.js';
import type { CallableDependencies } from './core/contract/callable-boundary.js';
import {
  createFirestoreAccountStore,
  readAccountHealth,
  readReadyAccount,
} from './features/auth/data/firestore-account-store.js';
import { buildAuthCallables } from './features/auth/presentation/auth-callables.js';
import { createFirestoreDuelStore } from './features/duel/data/firestore-duel-store.js';
import { buildDuelCallables } from './features/duel/presentation/duel-callables.js';
import { createFirestoreHomeStore } from './features/home/data/firestore-home-store.js';
import { buildHomeCallables } from './features/home/presentation/home-callables.js';
import { createFirestoreLeagueStore } from './features/league/data/firestore-league-store.js';
import { buildLeagueCallables } from './features/league/presentation/league-callables.js';
import { createFirestorePracticeStore } from './features/practice/data/firestore-practice-store.js';
import { buildPracticeCallables } from './features/practice/presentation/practice-callables.js';

const adminApp = () => getApps()[0] ?? initializeApp();
const now = () => new Date();

const callableDependencies: CallableDependencies = {
  assertEnvironment: () => {
    assertLocalEnvironment(process.env);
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

const homeCallables = buildHomeCallables({
  ...callableDependencies,
  homeStore: () => createFirestoreHomeStore(getFirestore(adminApp()), readReadyAccount),
});

const practiceCallables = buildPracticeCallables({
  ...callableDependencies,
  practiceStore: () => createFirestorePracticeStore(getFirestore(adminApp()), readReadyAccount),
  randomInt: (limit) => randomInt(limit),
  newSessionId: () => randomUUID(),
  reportEvent: (eventCode) => {
    logger.warn('integrity', { eventCode });
  },
});

const duelCallables = buildDuelCallables({
  ...callableDependencies,
  duelStore: () => createFirestoreDuelStore(getFirestore(adminApp()), accountChecks),
  randomInt: (limit) => randomInt(limit),
  newDuelId: () => randomUUID(),
  reportEvent: (eventCode) => {
    logger.warn('integrity', { eventCode });
  },
});

const leagueCallables = buildLeagueCallables({
  ...callableDependencies,
  leagueStore: () => createFirestoreLeagueStore(getFirestore(adminApp()), accountChecks),
});

export const createUserProfile = authCallables.createUserProfile;
export const getSessionState = authCallables.getSessionState;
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
