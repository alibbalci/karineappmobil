import { signInWithEmailAndPassword } from 'firebase/auth';

import { createLocalAdminProvisionStore } from '../../src/features/auth/data/local-admin-provision-store.js';
import type { ProvisionedAdmin } from '../../src/features/auth/application/provision-local-admin.js';
import { provisionLocalAdmin } from '../../src/features/auth/application/provision-local-admin.js';
import { PASSWORD } from './accounts.js';
import { adminAuth, database, TestClient } from './client.js';

export const adminEmailOf = (index: number) => `admin_${String(index)}@example.test`;
export const adminNameOf = (index: number) => `karine_admin_${String(index)}`;

export const adminArguments = (
  index: number,
  { email = adminEmailOf(index), username = adminNameOf(index), verified = true } = {},
): string[] => [
  ...['--admin', '--email', email, '--username', username],
  ...['--first-name', 'Ada', '--last-name', 'Yönetici'],
  ...(verified ? ['--verified-fixture'] : []),
];

export const adminRequest = (payload: unknown = {}) => ({
  contractVersion: 1,
  operationId: null,
  client: { platform: 'WEB', buildNumber: null },
  payload,
});

/** Runs the real provisioning service against the emulators. */
export const provision = (args: readonly string[]): Promise<ProvisionedAdmin> =>
  provisionLocalAdmin({
    environment: process.env,
    args,
    readPassword: () => Promise.resolve(PASSWORD),
    openStore: () => createLocalAdminProvisionStore(adminAuth, database),
  });

export async function signIn(email: string): Promise<TestClient> {
  const client = new TestClient();
  await signInWithEmailAndPassword(client.auth, email, PASSWORD);
  return client;
}

export async function adminClient(index: number, verified = true): Promise<TestClient> {
  await provision(adminArguments(index, { verified }));
  return signIn(adminEmailOf(index));
}

export const mobileConfig = (client: TestClient, data: unknown = adminRequest()) =>
  client.call('adminGetMobileConfig', data);
