import { assertLocalEnvironment, LOCAL_PROJECT_ID } from './local-environment.js';

export const DEV_PROJECT_ID = 'karine-dev';
export const DEV_FUNCTIONS_REGION = 'europe-west3';

type Environment = Readonly<Record<string, string | undefined>>;

/** Any of these would mix emulators with the online project. */
const EMULATOR_VARIABLES = [
  'FUNCTIONS_EMULATOR',
  'FIREBASE_AUTH_EMULATOR_HOST',
  'FIRESTORE_EMULATOR_HOST',
  'FIREBASE_STORAGE_EMULATOR_HOST',
  'STORAGE_EMULATOR_HOST',
  'FIREBASE_DATABASE_EMULATOR_HOST',
] as const;

const PROJECT_VARIABLES = ['GCLOUD_PROJECT', 'GCP_PROJECT', 'GOOGLE_CLOUD_PROJECT'] as const;

/** Names the variable only; its value never reaches a log. */
export class RuntimeEnvironmentError extends Error {
  constructor(variable: string) {
    super(`${variable} does not match an approved environment`);
    this.name = 'RuntimeEnvironmentError';
  }
}

/**
 * Returns the trusted project of the callable runtime, or fails closed
 * (PDD-CLOUD-001 3). Only process variables count, never request data. The
 * local scripts keep using assertLocalEnvironment and cannot reach the cloud.
 */
export function requireRuntimeProject(environment: Environment): string {
  if (environment.KARINE_ENV === undefined) {
    return requireLocalProject(environment);
  }
  if (environment.KARINE_ENV !== 'dev') {
    throw new RuntimeEnvironmentError('KARINE_ENV');
  }
  return requireDevProject(environment);
}

/** An Admin SDK app that already exists must belong to the same project. */
export function assertAppProject(appProjectId: string | undefined, projectId: string): void {
  if (appProjectId !== projectId) {
    throw new RuntimeEnvironmentError('Firebase app project');
  }
}

function requireLocalProject(environment: Environment): string {
  assertLocalEnvironment(environment);
  if (environment.KARINE_FUNCTIONS_REGION !== undefined) {
    throw new RuntimeEnvironmentError('KARINE_FUNCTIONS_REGION');
  }
  if (environment.FIREBASE_CONFIG !== undefined) {
    requireConfigProject(environment.FIREBASE_CONFIG, LOCAL_PROJECT_ID);
  }
  return LOCAL_PROJECT_ID;
}

function requireDevProject(environment: Environment): string {
  for (const name of EMULATOR_VARIABLES) {
    if (environment[name]) {
      throw new RuntimeEnvironmentError(name);
    }
  }
  requireConfigProject(environment.FIREBASE_CONFIG, DEV_PROJECT_ID);
  for (const name of PROJECT_VARIABLES) {
    if (environment[name] !== undefined && environment[name] !== DEV_PROJECT_ID) {
      throw new RuntimeEnvironmentError(name);
    }
  }
  if (environment.KARINE_FUNCTIONS_REGION !== DEV_FUNCTIONS_REGION) {
    throw new RuntimeEnvironmentError('KARINE_FUNCTIONS_REGION');
  }
  return DEV_PROJECT_ID;
}

function requireConfigProject(config: string | undefined, projectId: string): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(config ?? '');
  } catch {
    throw new RuntimeEnvironmentError('FIREBASE_CONFIG');
  }
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('projectId' in parsed) ||
    parsed.projectId !== projectId
  ) {
    throw new RuntimeEnvironmentError('FIREBASE_CONFIG');
  }
}
