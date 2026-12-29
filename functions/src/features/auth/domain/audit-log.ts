import { hasExactKeys, isUuidV4 } from '../../../core/contract/callable-contract.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type { StoredFields } from '../../../core/contract/stored-record.js';
import {
  isFields,
  isInstant,
  isInteger,
  isText,
  requireThat,
  requireValue,
  toIsoTime,
} from '../../../core/contract/stored-record.js';
import { key } from '../../../core/keys/key.js';
import type { JsonObject } from '../../../core/keys/payload-hash.js';

export const AUDIT_TARGETS = ['USER', 'APP_CONFIG', 'ANNOUNCEMENT'] as const;
export type AuditTarget = (typeof AUDIT_TARGETS)[number];

type Check = (value: unknown) => boolean;

const isOneOf =
  (...allowed: readonly string[]): Check =>
  (value) =>
    typeof value === 'string' && allowed.includes(value);
const isPositive: Check = (value) => isInteger(value) && value > 0;

/** True for a map with exactly these fields, each of them valid. */
const shape =
  (checks: Readonly<Record<string, Check>>): Check =>
  (value) =>
    isFields(value) &&
    hasExactKeys(value, Object.keys(checks)) &&
    Object.entries(checks).every(([name, check]) => check(value[name]));

const configValues = shape({
  androidMinBuild: isPositive,
  iosMinBuild: isPositive,
  maintenanceEnabled: (value) => typeof value === 'boolean',
  maintenanceMessage: (value) => value === null || isText(value),
  configVersion: isPositive,
});

/** Every action with its target and the only changes that it may record. */
const ACTIONS = {
  SUSPEND_USER: {
    targetType: 'USER',
    changes: shape({
      previousStatus: isOneOf('ACTIVE'),
      nextStatus: isOneOf('SUSPENDED'),
      reason: isText,
    }),
  },
  RESTORE_USER: {
    targetType: 'USER',
    changes: shape({
      previousStatus: isOneOf('SUSPENDED'),
      nextStatus: isOneOf('ACTIVE'),
      reason: isText,
    }),
  },
  UPDATE_APP_CONFIG: {
    targetType: 'APP_CONFIG',
    changes: shape({ previous: configValues, next: configValues }),
  },
  CREATE_ANNOUNCEMENT: {
    targetType: 'ANNOUNCEMENT',
    changes: shape({ nextStatus: isOneOf('DRAFT') }),
  },
  PUBLISH_ANNOUNCEMENT: {
    targetType: 'ANNOUNCEMENT',
    changes: shape({ previousStatus: isOneOf('DRAFT'), nextStatus: isOneOf('PUBLISHED') }),
  },
  CANCEL_ANNOUNCEMENT: {
    targetType: 'ANNOUNCEMENT',
    changes: shape({
      previousStatus: isOneOf('DRAFT', 'PUBLISHED'),
      nextStatus: isOneOf('CANCELLED'),
      reason: isText,
    }),
  },
} as const satisfies Record<string, { targetType: AuditTarget; changes: Check }>;

export type AuditAction = keyof typeof ACTIONS;

const isAction = (value: unknown): value is AuditAction =>
  typeof value === 'string' && Object.hasOwn(ACTIONS, value);

export interface AuditEntry {
  readonly actionCode: AuditAction;
  readonly targetId: string;
  readonly changes: JsonObject;
}

/** One row of the audit list (PDD-11 12.5). */
export interface AuditLogData {
  readonly logId: string;
  readonly actorUserId: string;
  readonly actionCode: AuditAction;
  readonly targetType: AuditTarget;
  readonly targetId: string;
  readonly operationId: string;
  readonly changes: StoredFields;
  readonly performedAt: string;
}

const logIdOf = (actorUid: string, operationId: string): string =>
  key('admin-audit', actorUid, operationId);

/** Written with the mutation itself, so each has exactly one entry or none. */
export function auditWrite(
  { uid, operationId }: { readonly uid: string; readonly operationId: string },
  { actionCode, targetId, changes }: AuditEntry,
  at: Date,
): DocumentWrite {
  const action = ACTIONS[actionCode];
  requireThat(action.changes(changes));
  return {
    kind: 'create',
    path: `admin_audit_logs/${logIdOf(uid, operationId)}`,
    fields: {
      actorUserId: uid,
      actionCode,
      targetType: action.targetType,
      targetId,
      operationId,
      changes,
      performedAt: at,
    },
  };
}

/** An entry that says anything unplanned is a safe error, never shown. */
export function toAuditLogData(logId: string, fields: StoredFields): AuditLogData {
  const actorUserId = requireValue(fields['actorUserId'], isText);
  const actionCode = requireValue(fields['actionCode'], isAction);
  const operationId = requireValue(fields['operationId'], isUuidV4);
  const { targetType, changes } = ACTIONS[actionCode];
  const stored = requireValue(fields['changes'], isFields);
  requireThat(logId === logIdOf(actorUserId, operationId));
  requireThat(fields['targetType'] === targetType && changes(stored));
  return {
    logId,
    actorUserId,
    actionCode,
    targetType,
    targetId: requireValue(fields['targetId'], isText),
    operationId,
    changes: stored,
    performedAt: toIsoTime(requireValue(fields['performedAt'], isInstant)),
  };
}
