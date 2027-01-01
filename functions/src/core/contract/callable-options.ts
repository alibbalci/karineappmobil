import type { Expression } from 'firebase-functions/params';
import { defineString } from 'firebase-functions/params';

export const LOCAL_FUNCTIONS_REGION = 'us-central1';

export interface CallableOptions {
  readonly region: string | Expression<string>;
  readonly minInstances: number;
  readonly maxInstances: number;
  readonly enforceAppCheck: boolean;
}

/**
 * The emulator gets the plain local region. The pinned CLI would otherwise ask
 * for the parameter on every start, despite its default, and store the answer
 * in `functions/.env.local`. A deployment resolves the parameter from
 * `functions/.env.karine-dev`.
 */
export function buildCallableOptions(
  environment: Readonly<Record<string, string | undefined>>,
): CallableOptions {
  return {
    region:
      environment.FUNCTIONS_EMULATOR === 'true'
        ? LOCAL_FUNCTIONS_REGION
        : defineString('KARINE_FUNCTIONS_REGION', { default: LOCAL_FUNCTIONS_REGION }),
    minInstances: 0,
    // For each callable, not for the whole project.
    maxInstances: 1,
    // Enforcement stays off until its own dev gate (PDD-06 10.1).
    enforceAppCheck: false,
  };
}

/** The one options object of every callable. */
export const callableOptions = buildCallableOptions(process.env);
