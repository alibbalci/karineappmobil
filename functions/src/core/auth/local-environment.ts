export const LOCAL_PROJECT_ID = 'demo-karine-test';
export const LOCAL_AUTH_HOST = '127.0.0.1:9099';
export const LOCAL_FIRESTORE_HOST = '127.0.0.1:8080';

export class EnvironmentError extends Error {
  constructor(variable: string) {
    super(`${variable} does not match the local emulator environment`);
    this.name = 'EnvironmentError';
  }
}

/**
 * Fails closed unless the Admin SDK targets the local demo project and
 * emulators. A cloud environment needs its own approved task (PDD-06 10.4).
 */
export function assertLocalEnvironment(environment: Readonly<Record<string, string | undefined>>) {
  const expected: Readonly<Record<string, string>> = {
    GCLOUD_PROJECT: LOCAL_PROJECT_ID,
    FIREBASE_AUTH_EMULATOR_HOST: LOCAL_AUTH_HOST,
    FIRESTORE_EMULATOR_HOST: LOCAL_FIRESTORE_HOST,
  };
  for (const [name, value] of Object.entries(expected)) {
    if (environment[name] !== value) {
      throw new EnvironmentError(name);
    }
  }
}
