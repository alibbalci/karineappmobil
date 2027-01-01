import {
  DEV_PROJECT_ID,
  EMULATOR_VARIABLES,
  PROJECT_VARIABLES,
  requireConfigProject,
  RuntimeEnvironmentError,
} from './runtime-environment.js';

const CLI_EMULATOR_VARIABLES = [...EMULATOR_VARIABLES, 'FIREBASE_EMULATOR_HUB'];
const CLI_PROJECT_VARIABLES = [
  ...PROJECT_VARIABLES,
  'GOOGLE_CLOUD_QUOTA_PROJECT',
  'CLOUDSDK_CORE_PROJECT',
];

/** The command line does not name the dev project, or repeats an option. */
export class DevCliArgumentError extends Error {
  constructor() {
    super(`exactly one "--project ${DEV_PROJECT_ID}" is required`);
    this.name = 'DevCliArgumentError';
  }
}

/**
 * The guard of the commands that an owner runs against the dev project. It is
 * separate from the one of the deployed runtime, and gives the arguments that
 * are left. Key files are refused; the credentials are the owner's own login.
 */
export function requireDevCli(
  environment: Readonly<Record<string, string | undefined>>,
  args: readonly string[],
): readonly string[] {
  if (environment['KARINE_ENV'] !== 'dev') {
    throw new RuntimeEnvironmentError('KARINE_ENV');
  }
  for (const name of [...CLI_EMULATOR_VARIABLES, 'GOOGLE_APPLICATION_CREDENTIALS']) {
    if (environment[name] !== undefined) {
      throw new RuntimeEnvironmentError(name);
    }
  }
  for (const name of CLI_PROJECT_VARIABLES) {
    if (environment[name] !== undefined && environment[name] !== DEV_PROJECT_ID) {
      throw new RuntimeEnvironmentError(name);
    }
  }
  if (environment['FIREBASE_CONFIG'] !== undefined) {
    requireConfigProject(environment['FIREBASE_CONFIG'], DEV_PROJECT_ID);
  }
  const index = args.indexOf('--project');
  const rest = args.filter((_, position) => position !== index && position !== index + 1);
  if (index < 0 || args[index + 1] !== DEV_PROJECT_ID || rest.includes('--project')) {
    throw new DevCliArgumentError();
  }
  return rest;
}
