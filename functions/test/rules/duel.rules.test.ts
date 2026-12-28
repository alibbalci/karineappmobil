import type { RulesTestContext, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, it } from 'vitest';

import { LOCAL_PROJECT_ID } from '../../src/core/auth/local-environment.js';
import { key } from '../../src/core/keys/key.js';
import { answerIdOf } from '../../src/features/duel/domain/duel-record.js';
import { operationUuid, T0, T0_SEC } from '../fixtures/accounts.js';
import { accountDocuments, duelUuid, storedDuel } from '../fixtures/duel.js';
import type { Documents } from '../fixtures/home.js';
import { notification } from '../fixtures/home.js';

const REPOSITORY = new URL('../../../', `file://${__dirname}/`);
const [SENDER, RECIPIENT] = ['uid-A', 'uid-B'];
const DUEL = duelUuid(1);

/** Everything the duel callables write, for the two players. */
const DUEL_DOCUMENTS: Documents = {
  ...accountDocuments(SENDER, 1, T0),
  ...storedDuel(DUEL, [SENDER, RECIPIENT], T0, T0),
  [`duel_answers/${answerIdOf(DUEL, SENDER, 0)}`]: { duelId: DUEL, userId: SENDER },
  [`notifications/${key('notification', RECIPIENT, 'event')}`]: notification(RECIPIENT, T0, T0),
  [`api_operations/${key('api-operation', SENDER, operationUuid(1))}`]: { actorUserId: SENDER },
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
      Object.entries(DUEL_DOCUMENTS).map(([path, fields]) => database.doc(path).set(fields)),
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
  ['the sender', signedIn(SENDER)],
  ['the recipient', signedIn(RECIPIENT)],
  ['a third account', signedIn('uid-C')],
  ['a guest', () => environment.unauthenticatedContext()],
])('%s', (_name, contextOf) => {
  it('cannot read, list or write duel data directly', async () => {
    const database = contextOf().firestore();
    for (const path of Object.keys(DUEL_DOCUMENTS)) {
      const document = database.doc(path);
      await assertFails(document.get());
      await assertFails(document.parent.limit(1).get());
      await assertFails(document.set({ status: 'RESOLVED', winnerId: RECIPIENT }));
      await assertFails(document.update({ activeFriendlyDuelIds: [] }));
      await assertFails(document.delete());
      await assertFails(document.parent.add({ userId: SENDER }));
    }
  });

  it('cannot list duel data with an owner filter either', async () => {
    const database = contextOf().firestore();
    await assertFails(
      database.collection('duels').where('participantIds', 'array-contains', SENDER).get(),
    );
    for (const collection of ['duel_participants', 'duel_answers', 'notifications']) {
      for (const uid of [SENDER, RECIPIENT]) {
        await assertFails(database.collection(collection).where('userId', '==', uid).get());
      }
    }
  });
});
