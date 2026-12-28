import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';

import { verifyIdentity } from './core/auth/admin-identity-verifier.js';
import { assertLocalEnvironment } from './core/auth/local-environment.js';
import type { CallableDependencies } from './core/contract/callable-boundary.js';
import {
  createFirestoreAccountStore,
  readReadyAccount,
} from './features/auth/data/firestore-account-store.js';
import { buildAuthCallables } from './features/auth/presentation/auth-callables.js';
import { createFirestoreHomeStore } from './features/home/data/firestore-home-store.js';
import { buildHomeCallables } from './features/home/presentation/home-callables.js';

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

const authCallables = buildAuthCallables({
  ...callableDependencies,
  accountStore: () => createFirestoreAccountStore(getFirestore(adminApp()), now),
});

const homeCallables = buildHomeCallables({
  ...callableDependencies,
  homeStore: () => createFirestoreHomeStore(getFirestore(adminApp()), readReadyAccount),
});

export const createUserProfile = authCallables.createUserProfile;
export const getSessionState = authCallables.getSessionState;
export const getHomeOverview = homeCallables.getHomeOverview;
