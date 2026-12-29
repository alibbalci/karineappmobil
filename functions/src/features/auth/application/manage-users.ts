import type { StoredFields } from '../../../core/contract/stored-record.js';
import { requireThat, toIsoTime } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type {
  AdminUserData,
  ManagedUser,
  SwitchableStatus,
  TransitionStatus,
  UserStatus,
} from '../domain/managed-user.js';
import {
  assertSwitchable,
  nextMinAuthTime,
  SET_USER_STATUS,
  toManagedUser,
  toUserData,
  transitionOf,
} from '../domain/managed-user.js';
import type { AdminContext, ParseAdmin } from './admin-request.js';
import { openAdminRequest, readAdminPage, runAdminMutation } from './admin-request.js';
import type { AdminReader } from './admin-store.js';

export type UsersInput = { readonly status: UserStatus | null; readonly cursor: string | null };
export type UserInput = { readonly userId: string };
export type UserStatusInput = {
  readonly userId: string;
  readonly expectedStatus: SwitchableStatus;
  readonly nextStatus: SwitchableStatus;
  readonly reason: string;
};

export interface UsersData {
  readonly items: readonly AdminUserData[];
  readonly nextCursor: string | null;
}

export interface UserStatusData {
  readonly userId: string;
  readonly status: SwitchableStatus;
  readonly updatedAt: string;
  readonly transitionStatus: TransitionStatus;
}

export async function getAdminUsers(
  context: AdminContext,
  parse: ParseAdmin<UsersInput>,
): Promise<UsersData> {
  const { nextCursor, users, status } = await context.store.read(async (reader) => {
    const { input } = await openAdminRequest(reader, context, parse);
    const scope = {
      actor: context.identity.uid,
      query: 'adminGetUsers',
      filter: { status: input.status },
    };
    const list = { collection: 'users', orderField: 'createdAt' } as const;
    const page = await readAdminPage(reader, scope, list, input.cursor);
    const stored = new Map(page.records.map(({ id, fields }) => [id, fields]));
    return { ...page, status: input.status, users: await readUsers(reader, stored) };
  });
  const items = await describeUsers(context, users);
  return {
    // Whoever left the filtered state meanwhile belongs to another list.
    items: items.filter((item) => status === null || item.status === status),
    nextCursor,
  };
}

export async function getAdminUser(
  context: AdminContext,
  parse: ParseAdmin<UserInput>,
): Promise<AdminUserData> {
  const users = await context.store.read(async (reader) => {
    const { userId } = (await openAdminRequest(reader, context, parse)).input;
    return readUsers(reader, await reader.byIds('users', [userId]));
  });
  const [item] = await describeUsers(context, users);
  if (item === undefined) {
    throw new AppError('RESOURCE_NOT_FOUND');
  }
  return item;
}

async function readUsers(
  reader: AdminReader,
  stored: ReadonlyMap<string, StoredFields>,
): Promise<readonly ManagedUser[]> {
  const deletions = await reader.byIds('account_deletions', [...stored.keys()]);
  return [...stored].map(([uid, fields]) => toManagedUser(uid, fields, deletions.has(uid)));
}

/**
 * Adds the addresses, which only Auth has. That takes time outside of any
 * transaction, so the caller and every account are read again afterwards: an
 * account that is being deleted by then shows no identity.
 */
async function describeUsers(
  { store, identity, readAuthRecords }: AdminContext,
  users: readonly ManagedUser[],
): Promise<readonly AdminUserData[]> {
  const asked = users.filter(({ name }) => name !== null).map(({ userId }) => userId);
  const accounts = await readAuthRecords(asked);
  return store.read(async (reader) => {
    await reader.readyAdmin(identity);
    const ids = users.map(({ userId }) => userId);
    const stored = await reader.byIds('users', ids);
    const inOrder = new Map(
      ids.flatMap((uid) => {
        const fields = stored.get(uid);
        return fields === undefined ? [] : [[uid, fields] as const];
      }),
    );
    const current = await readUsers(reader, inOrder);
    const operations = await reader.byIds(
      'api_operations',
      current.flatMap(({ statusOperationKey }) =>
        statusOperationKey === null ? [] : [statusOperationKey],
      ),
    );
    return current.map((user) => {
      const { userId, statusOperationKey } = user;
      const operation = operations.get(statusOperationKey ?? '') ?? null;
      const email = accounts.get(userId)?.email ?? null;
      return toUserData(user, email, transitionOf(user, operation));
    });
  });
}

/**
 * Suspends or restores a mobile user. The suspension counts at once; what the
 * user has open is ended by the worker, and only then a restore is possible.
 */
export function setAdminUserStatus(
  context: AdminContext,
  parse: ParseAdmin<UserStatusInput>,
): Promise<UserStatusData> {
  return runAdminMutation(
    context,
    SET_USER_STATUS,
    parse,
    async ({ reader, uid, input, operation, now }) => {
      const { userId, nextStatus, reason } = input;
      const path = `users/${userId}`;
      const [fields, deletion] = await Promise.all([
        reader.document(path),
        reader.document(`account_deletions/${userId}`),
      ]);
      if (fields === null) {
        throw new AppError('RESOURCE_NOT_FOUND');
      }
      const user = toManagedUser(userId, fields, deletion !== null);
      const { statusOperationKey } = user;
      const last =
        statusOperationKey === null
          ? null
          : await reader.document(`api_operations/${statusOperationKey}`);
      assertSwitchable(user, uid, input, transitionOf(user, last));
      const isSuspension = nextStatus === 'SUSPENDED';
      const changed = {
        status: nextStatus,
        minAuthTimeSec: nextMinAuthTime(fields['minAuthTimeSec'], now),
        accountStatusOperationId: operation.recordId,
        updatedAt: now,
      };
      return {
        resource: { type: 'USER', id: userId, meta: { nextStatus } },
        isPending: isSuspension,
        audit: {
          actionCode: isSuspension ? 'SUSPEND_USER' : 'RESTORE_USER',
          targetId: userId,
          changes: { previousStatus: input.expectedStatus, nextStatus, reason },
        },
        writes: [{ kind: 'update', path, fields: changed }],
        result: {
          userId,
          status: nextStatus,
          updatedAt: now.toISOString(),
          transitionStatus: isSuspension ? 'PENDING' : 'SUCCEEDED',
        },
      };
    },
    (_reader, { isDone, resourceId, meta, at }) => {
      const { nextStatus } = meta;
      requireThat(nextStatus === 'ACTIVE' || nextStatus === 'SUSPENDED');
      return {
        userId: resourceId,
        status: nextStatus,
        updatedAt: toIsoTime(at),
        transitionStatus: isDone ? 'SUCCEEDED' : 'PENDING',
      };
    },
  );
}
