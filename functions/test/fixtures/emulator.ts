import { assertLocalEnvironment, LOCAL_PROJECT_ID } from '../../src/core/auth/local-environment.js';

const AUTH_API = `http://127.0.0.1:9099/emulator/v1/projects/${LOCAL_PROJECT_ID}`;
const FIRESTORE_API = `http://127.0.0.1:8080/emulator/v1/projects/${LOCAL_PROJECT_ID}`;

interface OobCode {
  readonly email: string;
  readonly requestType: string;
  readonly oobCode: string;
}

/** Deletes test data; the guard keeps it away from every other project. */
export async function resetEmulators(): Promise<void> {
  assertLocalEnvironment(process.env);
  await Promise.all(
    [`${AUTH_API}/accounts`, `${FIRESTORE_API}/databases/(default)/documents`].map(async (url) => {
      const response = await fetch(url, { method: 'DELETE' });
      if (!response.ok) {
        throw new Error(`emulator reset failed with ${String(response.status)}`);
      }
    }),
  );
}

/** Reads the newest link code the Auth emulator would have mailed. */
export async function latestOobCode(email: string, requestType: string): Promise<string> {
  assertLocalEnvironment(process.env);
  const response = await fetch(`${AUTH_API}/oobCodes`);
  const { oobCodes } = (await response.json()) as { readonly oobCodes: readonly OobCode[] };
  const match = oobCodes.findLast(
    (code) => code.email === email && code.requestType === requestType,
  );
  if (match === undefined) {
    throw new Error('no emulator code was issued');
  }
  return match.oobCode;
}
