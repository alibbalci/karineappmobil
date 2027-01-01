import type { Expression } from 'firebase-functions/params';
import { defineBoolean, defineString } from 'firebase-functions/params';

export const LOCAL_FUNCTIONS_REGION = 'us-central1';

export interface CallableOptions {
  readonly region: string | Expression<string>;
  readonly minInstances: number;
  readonly maxInstances: number;
  readonly enforceAppCheck: boolean | Expression<boolean>;
}

type Environment = Readonly<Record<string, string | undefined>>;

/**
 * The emulator gets the plain local region. The pinned CLI would otherwise ask
 * for the parameter on every start, despite its default, and store the answer
 * in `functions/.env.local`. A deployment resolves the parameter from
 * `functions/.env.karine-dev`.
 */
const regionOf = (environment: Environment) =>
  environment.FUNCTIONS_EMULATOR === 'true'
    ? LOCAL_FUNCTIONS_REGION
    : defineString('KARINE_FUNCTIONS_REGION', { default: LOCAL_FUNCTIONS_REGION });

/** Never enforces App Check: the administration site has no attested client. */
export function buildCallableOptions(environment: Environment): CallableOptions {
  return {
    region: regionOf(environment),
    minInstances: 0,
    // For each callable, not for the whole project.
    maxInstances: 1,
    enforceAppCheck: false,
  };
}

/**
 * The callables of the mobile app. Whether they need App Check is one switch
 * for all of them, read by the SDK when a request arrives (PDD-06 10.1).
 */
export function buildMobileCallableOptions(environment: Environment): CallableOptions {
  return {
    ...buildCallableOptions(environment),
    enforceAppCheck:
      environment.FUNCTIONS_EMULATOR === 'true'
        ? false
        : defineBoolean('KARINE_MOBILE_APP_CHECK', { default: false }),
  };
}

/** One bounded round each minute; a failed one waits for the next minute. */
export function buildMaintenanceOptions(environment: Environment) {
  return {
    schedule: '* * * * *',
    timeZone: 'Etc/UTC',
    region: regionOf(environment),
    minInstances: 0,
    maxInstances: 1,
    concurrency: 1,
    timeoutSeconds: 90,
    retryCount: 0,
  };
}

export const adminCallableOptions = buildCallableOptions(process.env);
export const mobileCallableOptions = buildMobileCallableOptions(process.env);
export const maintenanceOptions = buildMaintenanceOptions(process.env);
