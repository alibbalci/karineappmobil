import type { RulesTestContext, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, it } from 'vitest';

import { LOCAL_PROJECT_ID } from '../../src/core/auth/local-environment.js';
import { key } from '../../src/core/keys/key.js';
import { operationUuid, T0, T0_SEC } from '../fixtures/accounts.js';
import { duelUuid, storedDuel } from '../fixtures/duel.js';
import type { Documents } from '../fixtures/home.js';
import { scoredWeek } from '../fixtures/league.js';

const REPOSITORY = new URL('../../../', `file://${__dirname}/`);
const [OWNER, RIVAL] = ['uid-A', 'uid-B'];
const DUEL = duelUuid(1);

/** The season, group, memberships, points, queue and duel of two members. */
const LEAGUE_DOCUMENTS: Documents = {
  ...scoredWeek(
    'SULH',
    [
      { uid: OWNER, wins: 1 },
      { uid: RIVAL, wins: 0, losses: 1 },
    ],
    { seasonId: '2026-01-12', startsAt: T0, endsAt: T0 },
    T0,
  ),
  ...storedDuel(DUEL, [OWNER, RIVAL], T0, T0, { type: 'RANKED', initiatorId: null }),
  [`match_queue/${OWNER}`]: { requestId: operationUuid(1), status: 'WAITING' },
  [`match_queue/${RIVAL}`]: { requestId: operationUuid(2), status: 'WAITING' },
  [`api_operations/${key('api-operation', OWNER, operationUuid(1))}`]: { actorUserId: OWNER },
};

let environment: RulesTestEnvironment;

beforeAll(async () => {
  environment = await initializeTestEnvironment({
    projectId: LOCAL_PROJECT_ID,
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: await readFile(new URL('firestore.rules', REPOSITORY), 'utf8'),
    },
  });
  await environment.clearFirestore();
  await environment.withSecurityRulesDisabled(async (context) => {
    const database = context.firestore();
    await Promise.all(
      Object.entries(LEAGUE_DOCUMENTS).map(([path, fields]) => database.doc(path).set(fields)),
    );
  });
});

afterAll(async () => {
  await environment.clearFirestore();
  await environment.cleanup();
});

const signedIn = (uid: string) => (): RulesTestContext =>
  environment.authenticatedContext(uid, { email_verified: true, auth_time: T0_SEC });

describe.each([
  ['a member', signedIn(OWNER)],
  ['the rival', signedIn(RIVAL)],
  ['a third account', signedIn('uid-C')],
  ['a guest', () => environment.unauthenticatedContext()],
])('%s', (_name, contextOf) => {
  it('cannot read, list or write league data directly', async () => {
    const database = contextOf().firestore();
    for (const path of Object.keys(LEAGUE_DOCUMENTS)) {
      const document = database.doc(path);
      await assertFails(document.get());
      await assertFails(document.parent.limit(1).get());
      await assertFails(document.set({ status: 'MATCHED', lp: 99 }));
      await assertFails(document.update({ lp: 99 }));
      await assertFails(document.delete());
      await assertFails(document.parent.add({ userId: OWNER }));
    }
  });

  it('cannot list league data with an owner filter either', async () => {
    const database = contextOf().firestore();
    for (const uid of [OWNER, RIVAL]) {
      for (const collection of ['league_memberships', 'league_point_events']) {
        await assertFails(database.collection(collection).where('userId', '==', uid).get());
      }
    }
    await assertFails(database.collection('match_queue').where('status', '==', 'WAITING').get());
  });
});
