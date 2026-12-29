import type { AuthRecord } from '../../src/core/auth/admin-identity-verifier.js';
import type { Instant, StoredRecord } from '../../src/core/contract/stored-record.js';
import { compareInstants, compareUtf8 } from '../../src/core/contract/stored-record.js';
import { AppError } from '../../src/core/errors/app-error.js';
import type {
  AdminReader,
  AdminWorkStore,
} from '../../src/features/auth/application/admin-store.js';
import type { MemoryDuelStore } from './duel.js';

const compareBy =
  (field: string) =>
  (left: StoredRecord, right: StoredRecord): number =>
    compareInstants(left.fields[field] as Instant, right.fields[field] as Instant) ||
    compareUtf8(left.id, right.id);

/** The administration queries over the documents of the duel store. */
export class MemoryAdminStore implements AdminWorkStore {
  readonly #data: MemoryDuelStore;
  /** Runs before a transaction, as another request would. */
  beforeWrite: () => void = () => undefined;
  readonly writeSizes: number[] = [];

  constructor(data: MemoryDuelStore) {
    this.#data = data;
  }

  read: AdminWorkStore['read'] = (work) => work(this.#reader());

  write: AdminWorkStore['write'] = async (work) => {
    this.beforeWrite();
    const { writes, result } = await work(this.#reader());
    this.#data.apply(writes);
    this.writeSizes.push(writes.length);
    return result;
  };

  pendingSuspensions: AdminWorkStore['pendingSuspensions'] = (previous, limit) =>
    Promise.resolve(
      this.#data.page(
        'api_operations',
        { functionName: 'adminSetUserStatus', status: 'PENDING' },
        'createdAt',
        previous,
        limit,
      ),
    );

  pendingAnnouncements: AdminWorkStore['pendingAnnouncements'] = (previous, limit) =>
    Promise.resolve(
      this.#data.page(
        'announcements',
        { status: 'PUBLISHED', distributionStatus: 'PENDING' },
        'createdAt',
        previous,
        limit,
      ),
    );

  usersAfter: AdminWorkStore['usersAfter'] = (uid, limit) =>
    Promise.resolve(
      this.#data
        .list('users')
        .sort((left, right) => compareUtf8(left.id, right.id))
        .filter(({ id }) => uid === null || compareUtf8(id, uid) > 0)
        .slice(0, limit),
    );

  #reader(): AdminReader {
    const document = (path: string) => Promise.resolve(this.#data.documents[path] ?? null);
    return {
      readyAdmin: ({ uid }) => {
        const user = this.#data.documents[`users/${uid}`];
        if (user?.['role'] !== 'APP_ADMIN') {
          throw new AppError('ROLE_NOT_ALLOWED');
        }
        if (user['status'] !== 'ACTIVE') {
          throw new AppError('ACCOUNT_SUSPENDED');
        }
        return Promise.resolve({ uid, user });
      },
      mobileConfig: () => document('app_config/mobile'),
      document,
      byIds: (collection, ids) =>
        Promise.resolve(
          new Map(
            this.#data
              .list(collection)
              .flatMap(({ id, fields }) => (ids.includes(id) ? [[id, fields] as const] : [])),
          ),
        ),
      page: ({ collection, filters, orderField, after, limit }) => {
        const compare = compareBy(orderField);
        const anchor = after && { id: after.id, fields: { [orderField]: after.at } };
        return Promise.resolve(
          this.#data
            .list(collection)
            .filter(({ fields }) =>
              Object.entries(filters).every(([name, value]) => fields[name] === value),
            )
            .filter((record) => anchor === null || compare(record, anchor) < 0)
            .sort((left, right) => compare(right, left))
            .slice(0, limit),
        );
      },
      deviceLinks: (uid, limit) => {
        const pathsOf = (collection: string, name: string, value: unknown) =>
          this.#data
            .list(collection)
            .filter(({ fields }) => fields[name] === value)
            .slice(0, limit)
            .map(({ id }) => `${collection}/${id}`);
        return Promise.resolve({
          devices: pathsOf(`users/${uid}/device_tokens`, 'enabled', true),
          bindings: pathsOf('push_token_bindings', 'userId', uid),
        });
      },
      hasOpenWork: (uid) => {
        const isOpen = (status: unknown) => status === 'PENDING_ACCEPTANCE' || status === 'ACTIVE';
        return Promise.resolve(
          this.#data
            .list('practice_sessions')
            .some(({ fields }) => fields['userId'] === uid && fields['status'] === 'ACTIVE') ||
            this.#data
              .list('duels')
              .some(
                ({ fields }) =>
                  (fields['participantIds'] as string[]).includes(uid) && isOpen(fields['status']),
              ) ||
            this.#data.documents[`match_queue/${uid}`]?.['status'] === 'WAITING',
        );
      },
    };
  }
}

/** Auth accounts that all exist, unless a test says otherwise. */
export class MemoryAuth {
  readonly overrides = new Map<string, Partial<AuthRecord> | null>();
  readonly calls: (readonly string[])[] = [];
  isDown = false;
  /** Runs while the answer is on its way. */
  onRead: () => void = () => undefined;

  read = (uids: readonly string[]): Promise<ReadonlyMap<string, AuthRecord>> => {
    this.calls.push(uids);
    this.onRead();
    if (this.isDown) {
      return Promise.reject(new AppError('TEMPORARILY_UNAVAILABLE'));
    }
    return Promise.resolve(
      new Map(
        uids.flatMap((uid) => {
          const override = this.overrides.get(uid);
          const account = { email: `${uid}@example.test`, emailVerified: true, disabled: false };
          return override === null ? [] : [[uid, { ...account, ...override }] as const];
        }),
      ),
    );
  };
}
