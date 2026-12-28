import { expect } from 'vitest';

import { awardAchievements } from '../../src/features/achievements/application/award-achievements.js';
import {
  readAccountHealth,
  readReadyAccount,
} from '../../src/features/auth/data/firestore-account-store.js';
import type { SettleServices } from '../../src/features/duel/application/settle-overdue-duels.js';
import { createFirestoreDuelStore } from '../../src/features/duel/data/firestore-duel-store.js';
import type { DuelStateData } from '../../src/features/duel/domain/duel-data.js';
import type { ClosingServices } from '../../src/features/league/application/enroll-member.js';
import { enrollInternally } from '../../src/features/league/application/enroll-member.js';
import { createFirestoreLeagueStore } from '../../src/features/league/data/firestore-league-store.js';
import { operationUuid } from './accounts.js';
import type { TestClient } from './client.js';
import { adminAuth, database, request } from './client.js';
import type { Documents, Fields } from './home.js';

let operations = 0;
export const nextOperation = () => operationUuid(7000 + ++operations);

export const dataOf = <T>(response: unknown): T => {
  expect(response).toHaveProperty('data');
  return (response as { data: T }).data;
};

export const ensure = (client: TestClient, operation = nextOperation()) =>
  client.call('ensureLeagueMembership', request(operation, {}));
export const overview = (client: TestClient) => client.call('getLeagueOverview', request(null, {}));
export const leagueHistory = (client: TestClient, cursor: string | null = null) =>
  client.call('getLeagueHistory', request(null, { cursor }));
export const join = (client: TestClient, courseId: string, operation = nextOperation()) =>
  client.call('joinRankedQueue', request(operation, { courseId }));
export const queueStatus = (client: TestClient) =>
  client.call('getRankedQueueStatus', request(null, {}));
export const leave = (client: TestClient, requestId: unknown) =>
  client.call('cancelRankedQueue', request(nextOperation(), { requestId }));
export const home = (client: TestClient) => client.call('getHomeOverview', request(null, {}));

export const openQuestion = (client: TestClient, duelId: string, expectedQuestionIndex: number) =>
  client.call('openDuelQuestion', request(nextOperation(), { duelId, expectedQuestionIndex }));
export const submitAnswer = (
  client: TestClient,
  { duelId, currentIndex, currentQuestion }: DuelStateData,
  selectedOptionKey: string,
) =>
  client.call(
    'submitDuelAnswer',
    request(nextOperation(), {
      duelId,
      questionIndex: currentIndex,
      questionId: currentQuestion?.questionId,
      versionId: currentQuestion?.versionId,
      selectedOptionKey,
    }),
  );

export async function solve(client: TestClient, duelId: string, choices: string): Promise<void> {
  for (const [index, choice] of [...choices].entries()) {
    const opened = dataOf<DuelStateData>(await openQuestion(client, duelId, index));
    dataOf(await submitAnswer(client, opened, choice));
  }
}

export async function store(documents: Documents): Promise<void> {
  const batch = database.batch();
  for (const [path, fields] of Object.entries(documents)) {
    batch.set(database.doc(path), fields);
  }
  await batch.commit();
}

export const read = async (path: string): Promise<Fields | undefined> =>
  (await database.doc(path).get()).data();
export const count = async (collection: string): Promise<number> =>
  (await database.collection(collection).count().get()).data().count;

const accounts = {
  readReadyAccount,
  readAccountHealth: (...[db, transaction, uid]: Parameters<SettleHealth>) =>
    readAccountHealth(adminAuth, db, transaction, uid),
};
type SettleHealth = Parameters<typeof createFirestoreDuelStore>[1]['readAccountHealth'];

/** The internal services over the emulator, at a time the test chooses. */
export function servicesAt(clock: () => Date): {
  readonly league: ClosingServices;
  readonly duel: SettleServices;
} {
  const store = createFirestoreLeagueStore(database, accounts);
  const league = { store, clock, awardAchievements };
  return {
    league,
    duel: {
      store: createFirestoreDuelStore(database, accounts),
      clock,
      awardAchievements,
      enrollMember: (uid) => enrollInternally(league, uid),
    },
  };
}
