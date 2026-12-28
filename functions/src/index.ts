import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';

import { verifyIdentity } from './core/auth/admin-identity-verifier.js';
import { assertLocalEnvironment } from './core/auth/local-environment.js';
import { createFirestoreAccountStore } from './features/auth/data/firestore-account-store.js';
import { buildAuthCallables } from './features/auth/presentation/auth-callables.js';

const adminApp = () => getApps()[0] ?? initializeApp();
const now = () => new Date();

const authCallables = buildAuthCallables({
  assertEnvironment: () => {
    assertLocalEnvironment(process.env);
  },
  verifyIdentity: (rawToken) => verifyIdentity(getAuth(adminApp()), rawToken),
  accountStore: () => createFirestoreAccountStore(getFirestore(adminApp()), now),
  now,
  log: (entry) => {
    logger.info('callable', entry);
  },
});

export const createUserProfile = authCallables.createUserProfile;
export const getSessionState = authCallables.getSessionState;
