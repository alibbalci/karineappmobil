import type { Instant, StoredFields } from '../../../core/contract/stored-record.js';
import {
  isCount,
  isInstant,
  isText,
  requireThat,
  requireValue,
  toIsoTime,
} from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';

export const USER_STATUSES = ['ACTIVE', 'SUSPENDED', 'DELETING'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];
/** What an administrator can switch between. */
export type SwitchableStatus = Exclude<UserStatus, 'DELETING'>;
export type TransitionStatus = 'PENDING' | 'SUCCEEDED';

export const SET_USER_STATUS = 'adminSetUserStatus';

/** The account fields that the administration works with (PDD-04 3.1). */
export interface ManagedUser {
  readonly userId: string;
  readonly role: 'USER' | 'APP_ADMIN';
  readonly membershipPlan: string;
  readonly status: UserStatus;
  readonly createdAt: Instant;
  readonly updatedAt: Instant;
  /** Null while the account is being deleted: nobody sees it any more. */
  readonly name: {
    readonly username: string;
    readonly firstName: string;
    readonly lastName: string;
  } | null;
  /** The last status change as `api_operations` document ID. */
  readonly statusOperationKey: string | null;
}

/** One row and the detail of the user administration (PDD-11 12.3). */
export interface AdminUserData {
  readonly userId: string;
  readonly username: string | null;
  readonly firstName: string | null;
  readonly lastName: string | null;
  readonly email: string | null;
  readonly role: 'USER' | 'APP_ADMIN';
  readonly membershipPlan: string;
  readonly status: UserStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly transitionStatus: TransitionStatus | null;
}

const isStatus = (value: unknown): value is UserStatus =>
  USER_STATUSES.some((status) => status === value);
const isRole = (value: unknown): value is ManagedUser['role'] =>
  value === 'USER' || value === 'APP_ADMIN';

/** An open deletion job counts even before the profile shows it. */
export function toManagedUser(
  userId: string,
  fields: StoredFields,
  hasDeletionJob: boolean,
): ManagedUser {
  const { accountStatusOperationId } = fields;
  const stored = requireValue(fields['status'], isStatus);
  const status = hasDeletionJob ? 'DELETING' : stored;
  const text = (name: string) => requireValue(fields[name], isText);
  return {
    userId,
    role: requireValue(fields['role'], isRole),
    membershipPlan: text('membershipPlan'),
    status,
    createdAt: requireValue(fields['createdAt'], isInstant),
    updatedAt: requireValue(fields['updatedAt'], isInstant),
    name:
      status === 'DELETING'
        ? null
        : {
            username: text('username'),
            firstName: text('firstName'),
            lastName: text('lastName'),
          },
    statusOperationKey:
      status === 'DELETING' || accountStatusOperationId === null
        ? null
        : requireValue(accountStatusOperationId, isText),
  };
}

/** How far the last status change got; its own record has to confirm it. */
export function transitionOf(
  { userId, status, statusOperationKey }: ManagedUser,
  operation: StoredFields | null,
): TransitionStatus | null {
  if (statusOperationKey === null) {
    return null;
  }
  requireThat(
    operation?.['functionName'] === SET_USER_STATUS && operation['resourceId'] === userId,
  );
  const meta = operation['resultMeta'] as StoredFields | undefined;
  requireThat(meta?.['nextStatus'] === status);
  const progress = operation['status'];
  requireThat(progress === 'PENDING' || progress === 'SUCCEEDED');
  return progress;
}

export function toUserData(
  user: ManagedUser,
  email: string | null,
  transitionStatus: TransitionStatus | null,
): AdminUserData {
  const { userId, name, role, membershipPlan, status, createdAt, updatedAt } = user;
  return {
    userId,
    username: name?.username ?? null,
    firstName: name?.firstName ?? null,
    lastName: name?.lastName ?? null,
    email: name === null ? null : email,
    role,
    membershipPlan,
    status,
    createdAt: toIsoTime(createdAt),
    updatedAt: toIsoTime(updatedAt),
    transitionStatus,
  };
}

/** Who may be switched, and from what (PDD-06 4.1). */
export function assertSwitchable(
  user: ManagedUser,
  actorUid: string,
  { expectedStatus, nextStatus }: Record<'expectedStatus' | 'nextStatus', SwitchableStatus>,
  transition: TransitionStatus | null,
): void {
  if (user.userId === actorUid || user.role !== 'USER' || user.status === 'DELETING') {
    throw new AppError('ACCESS_DENIED');
  }
  if (expectedStatus === nextStatus) {
    throw new AppError('INVALID_STATE');
  }
  if (user.status !== expectedStatus) {
    throw new AppError('OPERATION_CONFLICT');
  }
  // Without a finished clean-up, old work could come back with the account.
  if (nextStatus === 'ACTIVE' && transition !== 'SUCCEEDED') {
    throw new AppError('INVALID_STATE');
  }
}

/** Older sessions stay closed after this change (PDD-06 4.2); never earlier. */
export const nextMinAuthTime = (stored: unknown, now: Date): number =>
  Math.max(requireValue(stored, isCount), Math.floor(now.getTime() / 1000) + 1);
