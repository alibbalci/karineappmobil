import { describe, expect, it } from 'vitest';

import type { VerifiedIdentity } from '../../src/core/auth/verified-identity.js';
import type { Instant } from '../../src/core/contract/stored-record.js';
import { instantOf } from '../../src/core/contract/stored-record.js';
import { AppError, TRANSPORT_CODES } from '../../src/core/errors/app-error.js';
import { key } from '../../src/core/keys/key.js';
import type {
  AdminContext,
  AdminRequest,
  ParseAdmin,
} from '../../src/features/auth/application/admin-request.js';
import { getAdminAuditLogs } from '../../src/features/auth/application/get-admin-audit-logs.js';
import {
  cancelAdminAnnouncement,
  createAdminAnnouncement,
  getAdminAnnouncements,
  publishAdminAnnouncement,
} from '../../src/features/auth/application/manage-announcements.js';
import {
  getAdminUser,
  getAdminUsers,
  setAdminUserStatus,
} from '../../src/features/auth/application/manage-users.js';
import { updateAdminMobileConfig } from '../../src/features/auth/application/update-admin-mobile-config.js';
import { decodeCursor, encodeCursor } from '../../src/features/auth/domain/admin-cursor.js';
import { initialAdminDocuments } from '../../src/features/auth/domain/admin-creation.js';
import { auditWrite, toAuditLogData } from '../../src/features/auth/domain/audit-log.js';
import {
  parseAdminCancelAnnouncement,
  parseAdminCreateAnnouncement,
  parseAdminGetAnnouncements,
  parseAdminGetAuditLogs,
  parseAdminGetUser,
  parseAdminGetUsers,
  parseAdminPublishAnnouncement,
  parseAdminSetUserStatus,
  parseAdminUpdateMobileConfig,
} from '../../src/features/auth/presentation/admin-requests.js';
import { operationUuid, profileInput, T0, T0_SEC } from '../fixtures/accounts.js';
import { MemoryAdminStore, MemoryAuth } from '../fixtures/admin_store.js';
import { accountDocuments, MemoryDuelStore } from '../fixtures/duel.js';
import type { Documents, Fields } from '../fixtures/home.js';
import { appConfig } from '../fixtures/home.js';

const ADMIN = 'uid-admin';
const OTHER_ADMIN = 'uid-admin-2';
const AT = instantOf(T0);
const LATER = new Date(T0.getTime() + 60_123);
const ANNOUNCEMENT = '50000000-0000-4000-8000-000000000001';
const uidOf = (index: number) => `uid-${String(index).padStart(3, '0')}`;
const refuses = (code: string) => expect.objectContaining({ code }) as unknown;

const web = (payload: unknown, operationId: string | null = null) => ({
  contractVersion: 1,
  operationId,
  client: { platform: 'WEB', buildNumber: null },
  payload,
});

const suspension = (userId = uidOf(1), overrides: Fields = {}) => ({
  userId,
  expectedStatus: 'ACTIVE',
  nextStatus: 'SUSPENDED',
  reason: 'Kural ihlali',
  ...overrides,
});
const restore = { expectedStatus: 'SUSPENDED', nextStatus: 'ACTIVE' };
const configChange = (overrides: Fields = {}) => ({
  expectedConfigVersion: 1,
  androidMinBuild: 5,
  iosMinBuild: 6,
  maintenanceEnabled: true,
  maintenanceMessage: 'Bakım',
  ...overrides,
});

/** The administration on one stored world with a movable clock. */
class World {
  readonly data: MemoryDuelStore;
  readonly store: MemoryAdminStore;
  readonly auth = new MemoryAuth();
  now = LATER;
  actor = ADMIN;

  constructor(userCount = 3, documents: Documents = {}) {
    const users = Array.from({ length: userCount }, (_, index) =>
      accountDocuments(uidOf(index + 1), index + 1, AT),
    );
    this.data = new MemoryDuelStore({
      'app_config/mobile': appConfig(AT),
      [`users/${ADMIN}`]: initialAdminDocuments(ADMIN, profileInput(901), AT).user,
      [`users/${OTHER_ADMIN}`]: initialAdminDocuments(OTHER_ADMIN, profileInput(902), AT).user,
      ...(Object.assign({}, ...users) as Documents),
      ...documents,
    });
    this.store = new MemoryAdminStore(this.data);
  }

  read = (path: string): Fields => this.data.documents[path] ?? {};
  change(path: string, fields: Fields): void {
    this.data.documents[path] = { ...this.read(path), ...fields };
  }
  get audits() {
    return this.data.list('admin_audit_logs').map(({ fields }) => fields);
  }
  get operations() {
    return this.data.list('api_operations').map(({ fields }) => fields);
  }

  run<TInput, TData>(
    useCase: (context: AdminContext, parse: ParseAdmin<TInput>) => Promise<TData>,
    parse: (data: unknown) => AdminRequest<TInput>,
    payload: unknown,
    operation: number | null = null,
  ): Promise<TData> {
    const identity: VerifiedIdentity = {
      uid: this.actor,
      emailVerified: true,
      authTimeSec: T0_SEC,
    };
    const context: AdminContext = {
      store: this.store,
      identity,
      clock: () => this.now,
      readAuthRecords: this.auth.read,
      newAnnouncementId: () => ANNOUNCEMENT,
    };
    const operationId = operation === null ? null : operationUuid(operation);
    return useCase(context, () => parse(web(payload, operationId)));
  }

  users = (status: string | null = null, cursor: string | null = null) =>
    this.run(getAdminUsers, parseAdminGetUsers, { status, cursor });
  user = (userId: string) => this.run(getAdminUser, parseAdminGetUser, { userId });
  setStatus = (payload: unknown, operation = 1) =>
    this.run(setAdminUserStatus, parseAdminSetUserStatus, payload, operation);
  updateConfig = (payload: unknown, operation = 1) =>
    this.run(updateAdminMobileConfig, parseAdminUpdateMobileConfig, payload, operation);
  draft = (payload: unknown, operation = 1) =>
    this.run(createAdminAnnouncement, parseAdminCreateAnnouncement, payload, operation);
  publish = (operation = 2, announcementId = ANNOUNCEMENT) =>
    this.run(
      publishAdminAnnouncement,
      parseAdminPublishAnnouncement,
      { announcementId },
      operation,
    );
  cancel = (operation = 3, reason = 'Yanlış metin') =>
    this.run(
      cancelAdminAnnouncement,
      parseAdminCancelAnnouncement,
      { announcementId: ANNOUNCEMENT, reason },
      operation,
    );
  announcements = (status: string | null = null, cursor: string | null = null) =>
    this.run(getAdminAnnouncements, parseAdminGetAnnouncements, { status, cursor });
  audit = (
    targetType: string | null = null,
    targetId: string | null = null,
    cursor: string | null = null,
  ) => this.run(getAdminAuditLogs, parseAdminGetAuditLogs, { targetType, targetId, cursor });

  /** What the worker does once everything of the user is closed. */
  finishTransition(userId = uidOf(1)): void {
    const operation = this.read(`users/${userId}`)['accountStatusOperationId'] as string;
    this.change(`api_operations/${operation}`, { status: 'SUCCEEDED' });
  }
}

/** Runs `work`, which must fail and leave every document as it was. */
async function expectRefusal(world: World, code: string, work: () => Promise<unknown>) {
  const before = structuredClone(world.data.documents);
  await expect(work()).rejects.toEqual(refuses(code));
  expect(world.data.documents).toEqual(before);
}

describe('payloads', () => {
  const parsers = {
    users: parseAdminGetUsers,
    user: parseAdminGetUser,
    status: parseAdminSetUserStatus,
    config: parseAdminUpdateMobileConfig,
    announcements: parseAdminGetAnnouncements,
    draft: parseAdminCreateAnnouncement,
    publish: parseAdminPublishAnnouncement,
    cancel: parseAdminCancelAnnouncement,
    audit: parseAdminGetAuditLogs,
  };
  const valid = {
    users: { status: null, cursor: null },
    user: { userId: uidOf(1) },
    status: suspension(),
    config: configChange(),
    announcements: { status: 'DRAFT', cursor: null },
    draft: { title: 'Başlık', body: 'Metin' },
    publish: { announcementId: ANNOUNCEMENT },
    cancel: { announcementId: ANNOUNCEMENT, reason: 'Yanlış' },
    audit: { targetType: null, targetId: null, cursor: null },
  };
  type Name = keyof typeof parsers;
  const reads: readonly Name[] = ['users', 'user', 'announcements', 'audit'];
  const parse = (name: Name, payload: unknown) =>
    parsers[name](web(payload, reads.includes(name) ? null : operationUuid(1)));

  it.each(Object.keys(parsers) as Name[])('%s accepts exactly its own request', (name) => {
    const payload = valid[name];
    expect(parse(name, payload).input).toEqual(payload);
    const [first = ''] = Object.keys(payload);
    const missing = Object.fromEntries(Object.entries(payload).filter(([key]) => key !== first));
    for (const wrong of [
      missing,
      { ...payload, role: 'APP_ADMIN' },
      { ...payload, [first]: 7.5 },
      { ...payload, [first]: undefined },
    ]) {
      expect(() => parse(name, wrong)).toThrow('INVALID_INPUT');
    }
    const operationId = reads.includes(name) ? operationUuid(1) : null;
    expect(() => parsers[name](web(payload, operationId))).toThrow('INVALID_INPUT');
    const mobile = { ...web(payload), client: { platform: 'IOS', buildNumber: 1 } };
    expect(() => parsers[name](mobile)).toThrow('INVALID_INPUT');
  });

  it('counts code points of trimmed plain text', () => {
    const reasonOf = (reason: unknown) => parse('status', suspension(uidOf(1), { reason })).input;
    expect(reasonOf('  Kural  ')).toMatchObject({ reason: 'Kural' });
    expect(reasonOf('😀'.repeat(500))).toMatchObject({ reason: '😀'.repeat(500) });
    expect(reasonOf('<b>x</b>')).toMatchObject({ reason: '<b>x</b>' });
    for (const reason of ['', ' \t ', '😀'.repeat(501), 'a\nb', 'a\u0000b', '\uD800', null, 3]) {
      expect(() => reasonOf(reason)).toThrow('INVALID_INPUT');
    }
    const draft = (title: string, body: string) => parse('draft', { title, body }).input;
    expect(draft('ş'.repeat(80), 'Bir\r\nİki\n')).toEqual({
      title: 'ş'.repeat(80),
      body: 'Bir\nİki',
    });
    for (const [title, body] of [
      ['ş'.repeat(81), 'x'],
      ['x', 'ş'.repeat(501)],
      ['x', 'a\tb'],
      ['x', 'a\rb'],
      ['x', '\n'],
    ] as const) {
      expect(() => draft(title, body)).toThrow('INVALID_INPUT');
    }
  });

  it('normalizes the maintenance message and keeps numbers safe', () => {
    const config = (overrides: Fields) => parse('config', configChange(overrides)).input;
    expect(config({ maintenanceMessage: '  ' })).toMatchObject({ maintenanceMessage: null });
    expect(config({ maintenanceMessage: null })).toMatchObject({ maintenanceMessage: null });
    for (const wrong of [
      { maintenanceMessage: 'a\nb' },
      { maintenanceMessage: 'x'.repeat(501) },
      { maintenanceEnabled: 1 },
      { androidMinBuild: 0 },
      { iosMinBuild: 1.5 },
      { iosMinBuild: '3' },
      { androidMinBuild: Number.MAX_SAFE_INTEGER + 1 },
      { expectedConfigVersion: Number.MAX_SAFE_INTEGER },
    ]) {
      expect(() => config(wrong)).toThrow('INVALID_INPUT');
    }
  });

  it('lets no ID leave its collection and no state be invented', () => {
    for (const userId of ['', 'a/b', '.', '..', '__x__', 'a\u0007', 'x'.repeat(129)]) {
      expect(() => parse('user', { userId })).toThrow('INVALID_INPUT');
    }
    expect(parse('user', { userId: 'x'.repeat(128) }).input).toBeDefined();
    for (const wrong of [{ nextStatus: 'DELETING' }, { expectedStatus: null }]) {
      expect(() => parse('status', suspension(uidOf(1), wrong))).toThrow('INVALID_INPUT');
    }
    expect(() => parse('publish', { announcementId: 'x' })).toThrow('INVALID_INPUT');
    expect(() => parse('users', { status: 'OPEN', cursor: null })).toThrow('INVALID_INPUT');
    const audit = { targetType: null, targetId: 'mobile', cursor: null };
    expect(() => parse('audit', audit)).toThrow('INVALID_INPUT');
    expect(() => parse('audit', { ...audit, targetType: 'CONTENT_REPORT' })).toThrow(
      'INVALID_INPUT',
    );
  });
});

describe('cursor', () => {
  const scope = { actor: ADMIN, query: 'adminGetUsers', filter: { status: null } };
  const position = { at: { seconds: AT.seconds, nanoseconds: 123_456_789 }, id: uidOf(1) };
  const rawCursor = (content: unknown) =>
    Buffer.from(typeof content === 'string' ? content : JSON.stringify(content)).toString(
      'base64url',
    );

  it('is deterministic and keeps the full precision', () => {
    const cursor = encodeCursor(scope, position);
    expect(encodeCursor({ ...scope }, { ...position })).toBe(cursor);
    expect(cursor).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeCursor(scope, cursor)).toEqual(position);
  });

  it('fits only its own actor, list and filter', () => {
    const cursor = encodeCursor(scope, position);
    for (const other of [
      { ...scope, actor: OTHER_ADMIN },
      { ...scope, query: 'adminGetAnnouncements' },
      { ...scope, filter: { status: 'ACTIVE' } },
    ]) {
      expect(() => decodeCursor(other, cursor)).toThrow('INVALID_INPUT');
    }
  });

  it('refuses every other text', () => {
    const cursor = encodeCursor(scope, position);
    const content = JSON.parse(Buffer.from(cursor, 'base64url').toString()) as Fields;
    for (const wrong of [
      '',
      '?',
      cursor + '=',
      ` ${cursor}`,
      cursor.slice(0, -4),
      'A'.repeat(2049),
      rawCursor('null'),
      rawCursor([]),
      rawCursor({ ...content, v: 2 }),
      rawCursor({ ...content, extra: 1 }),
      rawCursor({ ...content, id: 'a/b' }),
      rawCursor({ ...content, at: null }),
      rawCursor({ ...content, at: { seconds: 1 } }),
      rawCursor({ ...content, at: { seconds: 1, nanos: 1_000_000_000 } }),
      rawCursor({ ...content, at: { seconds: 1.5, nanos: 0 } }),
      // The same content in another order is not what the backend gave.
      rawCursor(Object.fromEntries(Object.entries(content).reverse())),
    ]) {
      expect(() => decodeCursor(scope, wrong)).toThrow('INVALID_INPUT');
    }
  });
});

describe('user list', () => {
  it('pages through equal times without a gap or a repetition', async () => {
    const world = new World(45);
    const seen: string[] = [];
    let cursor: string | null = null;
    const sizes: number[] = [];
    do {
      const page = await world.users(null, cursor);
      sizes.push(page.items.length);
      seen.push(...page.items.map(({ userId }) => userId));
      cursor = page.nextCursor;
    } while (cursor !== null);
    expect(sizes).toEqual([20, 20, 7]);
    const expected = Array.from({ length: 45 }, (_, index) => uidOf(index + 1));
    expect(seen).toEqual([...expected, ADMIN, OTHER_ADMIN].sort().reverse());
    expect(world.auth.calls.map((uids) => uids.length)).toEqual([20, 20, 7]);
  });

  it('gives no cursor after a last page that is full', async () => {
    const world = new World(18);
    expect(await world.users()).toMatchObject({ nextCursor: null });
    expect((await world.users()).items).toHaveLength(20);
  });

  it('accepts only an unchanged anchor of the same list', async () => {
    const world = new World(30);
    const { nextCursor } = await world.users('ACTIVE');
    expect((await world.users('ACTIVE', nextCursor)).items).toHaveLength(12);
    await expectRefusal(world, 'INVALID_INPUT', () => world.users(null, nextCursor));
    world.actor = OTHER_ADMIN;
    await expectRefusal(world, 'INVALID_INPUT', () => world.users('ACTIVE', nextCursor));
    world.actor = ADMIN;
    const anchor = `users/${(await world.users('ACTIVE')).items[19]?.userId ?? ''}`;
    const saved = world.read(anchor);
    for (const change of [{ status: 'SUSPENDED' }, { createdAt: instantOf(LATER) }]) {
      world.change(anchor, change);
      await expectRefusal(world, 'INVALID_INPUT', () => world.users('ACTIVE', nextCursor));
      world.data.documents[anchor] = saved;
    }
    delete world.data.documents[anchor];
    await expectRefusal(world, 'INVALID_INPUT', () => world.users('ACTIVE', nextCursor));
  });

  it('shows exactly the contract fields and hides who is being deleted', async () => {
    const world = new World(2);
    world.change(`users/${uidOf(1)}`, { avatarPath: 'secret', fcmToken: 'secret' });
    world.change(`users/${uidOf(2)}`, { status: 'DELETING', firstName: null });
    expect(await world.user(uidOf(1))).toEqual({
      userId: uidOf(1),
      ...profileInput(1),
      email: `${uidOf(1)}@example.test`,
      role: 'USER',
      membershipPlan: 'FREE',
      status: 'ACTIVE',
      createdAt: T0.toISOString(),
      updatedAt: T0.toISOString(),
      transitionStatus: null,
    });
    const hidden = { username: null, firstName: null, lastName: null, email: null };
    expect(await world.user(uidOf(2))).toMatchObject({ ...hidden, status: 'DELETING' });
    expect(world.auth.calls.at(-1)).toEqual([]);
    world.change(`account_deletions/${uidOf(1)}`, { phase: 'ACCEPTED' });
    expect(await world.user(uidOf(1))).toMatchObject({ ...hidden, status: 'DELETING' });
    expect(await world.user(ADMIN)).toMatchObject({ role: 'APP_ADMIN' });
    await expectRefusal(world, 'RESOURCE_NOT_FOUND', () => world.user('nobody'));
  });

  it('never guesses an address (missing account, failing service)', async () => {
    const world = new World();
    world.auth.overrides.set(uidOf(1), null);
    expect(await world.user(uidOf(1))).toMatchObject({ email: null, username: 'karine_test_001' });
    world.auth.isDown = true;
    await expectRefusal(world, 'TEMPORARILY_UNAVAILABLE', () => world.user(uidOf(1)));
  });

  it('checks the account and the caller again after the address came', async () => {
    const world = new World();
    world.auth.onRead = () => {
      world.change(`users/${uidOf(1)}`, { status: 'DELETING' });
    };
    expect(await world.user(uidOf(1))).toMatchObject({ email: null, firstName: null });
    expect((await world.users('ACTIVE')).items.map(({ userId }) => userId)).not.toContain(uidOf(1));
    world.auth.onRead = () => {
      world.change(`users/${ADMIN}`, { role: 'USER' });
    };
    await expect(world.user(uidOf(2))).rejects.toEqual(refuses('ROLE_NOT_ALLOWED'));
  });

  it('gives a broken account no invented values', async () => {
    const world = new World();
    for (const change of [{ role: 'OWNER' }, { username: 7 }, { createdAt: null }]) {
      const saved = world.read(`users/${uidOf(1)}`);
      world.change(`users/${uidOf(1)}`, change);
      await expectRefusal(world, 'INTERNAL_ERROR', () => world.user(uidOf(1)));
      world.data.documents[`users/${uidOf(1)}`] = saved;
    }
    world.change(`users/${uidOf(1)}`, { accountStatusOperationId: 'missing' });
    await expectRefusal(world, 'INTERNAL_ERROR', () => world.user(uidOf(1)));
  });
});

describe('user status (SEC-LIFE-TC-001..003, 009, 012)', () => {
  it('suspends with one record and one audit entry, and only the planned fields', async () => {
    const world = new World();
    const before = world.read(`users/${uidOf(1)}`);
    const recordId = key('api-operation', ADMIN, operationUuid(1));
    const first = await world.setStatus(suspension(uidOf(1), { reason: ' Kural ihlali ' }));
    expect(first).toEqual({
      userId: uidOf(1),
      status: 'SUSPENDED',
      updatedAt: LATER.toISOString(),
      transitionStatus: 'PENDING',
    });
    expect(world.read(`users/${uidOf(1)}`)).toEqual({
      ...before,
      status: 'SUSPENDED',
      minAuthTimeSec: Math.floor(LATER.getTime() / 1000) + 1,
      accountStatusOperationId: recordId,
      updatedAt: instantOf(LATER),
    });
    expect(world.read(`api_operations/${recordId}`)).toMatchObject({
      functionName: 'adminSetUserStatus',
      status: 'PENDING',
      resourceType: 'USER',
      resourceId: uidOf(1),
      resultMeta: { nextStatus: 'SUSPENDED' },
      completedAt: null,
    });
    expect(world.audits).toEqual([
      {
        actorUserId: ADMIN,
        actionCode: 'SUSPEND_USER',
        targetType: 'USER',
        targetId: uidOf(1),
        operationId: operationUuid(1),
        changes: { previousStatus: 'ACTIVE', nextStatus: 'SUSPENDED', reason: 'Kural ihlali' },
        performedAt: instantOf(LATER),
      },
    ]);
    expect(await world.user(uidOf(1))).toMatchObject({ transitionStatus: 'PENDING' });
    // The same request in another spelling is a repetition, not a new one.
    const stored = structuredClone(world.data.documents);
    world.now = new Date(LATER.getTime() + 5000);
    expect(await world.setStatus(suspension())).toEqual(first);
    expect(world.data.documents).toEqual(stored);
  });

  it('restores only after the clean-up and never opens the old sessions', async () => {
    const world = new World();
    await world.setStatus(suspension());
    const back = suspension(uidOf(1), restore);
    await expectRefusal(world, 'INVALID_STATE', () => world.setStatus(back, 2));
    world.finishTransition();
    expect(await world.setStatus(back, 3)).toMatchObject({
      status: 'ACTIVE',
      transitionStatus: 'SUCCEEDED',
    });
    // The threshold never moves back, also with an earlier clock.
    world.now = new Date(LATER.getTime() - 30_000);
    expect(await world.setStatus(suspension(), 4)).toMatchObject({ transitionStatus: 'PENDING' });
    expect(world.read(`users/${uidOf(1)}`)['minAuthTimeSec']).toBe(
      Math.floor(LATER.getTime() / 1000) + 1,
    );
    // The first request still gives its own answer and changes nothing.
    const stored = structuredClone(world.data.documents);
    expect(await world.setStatus(suspension())).toEqual({
      userId: uidOf(1),
      status: 'SUSPENDED',
      updatedAt: LATER.toISOString(),
      transitionStatus: 'SUCCEEDED',
    });
    expect(world.data.documents).toEqual(stored);
    expect(world.audits.map(({ actionCode }) => actionCode)).toEqual([
      'SUSPEND_USER',
      'RESTORE_USER',
      'SUSPEND_USER',
    ]);
  });

  it('refuses other targets, old states and reused operations', async () => {
    const world = new World();
    world.change(`users/${uidOf(2)}`, { status: 'DELETING' });
    world.change(`account_deletions/${uidOf(3)}`, { phase: 'ACCEPTED' });
    for (const [code, payload] of [
      ['RESOURCE_NOT_FOUND', suspension('nobody')],
      ['ACCESS_DENIED', suspension(ADMIN)],
      ['ACCESS_DENIED', suspension(OTHER_ADMIN)],
      ['ACCESS_DENIED', suspension(uidOf(2))],
      ['ACCESS_DENIED', suspension(uidOf(3))],
      ['OPERATION_CONFLICT', suspension(uidOf(1), restore)],
      ['INVALID_STATE', suspension(uidOf(1), { nextStatus: 'ACTIVE' })],
    ] as const) {
      await expectRefusal(world, code, () => world.setStatus(payload));
    }
    await world.setStatus(suspension());
    await expectRefusal(world, 'OPERATION_CONFLICT', () => world.setStatus(suspension(), 2));
    await expectRefusal(world, 'OPERATION_ID_REUSED', () =>
      world.setStatus(suspension(uidOf(1), { reason: 'Başka' })),
    );
    await expectRefusal(world, 'OPERATION_ID_REUSED', () => world.updateConfig(configChange()));
    expect(TRANSPORT_CODES.OPERATION_CONFLICT).toBe('aborted');
    // An account that was suspended by hand has no clean-up to rely on.
    const manual = new World();
    manual.change(`users/${uidOf(1)}`, { status: 'SUSPENDED' });
    await expectRefusal(manual, 'INVALID_STATE', () =>
      manual.setStatus(suspension(uidOf(1), restore)),
    );
  });

  it('asks the guard first, then the request, also for a repetition', async () => {
    const world = new World();
    await world.setStatus(suspension());
    world.change(`users/${ADMIN}`, { status: 'SUSPENDED' });
    await expectRefusal(world, 'ACCOUNT_SUSPENDED', () => world.setStatus(suspension()));
    await expectRefusal(world, 'ACCOUNT_SUSPENDED', () => world.setStatus({ wrong: true }));
    world.actor = uidOf(2);
    await expectRefusal(world, 'ROLE_NOT_ALLOWED', () => world.setStatus({ wrong: true }));
    await expectRefusal(world, 'ROLE_NOT_ALLOWED', () => world.audit());
  });
});

describe('mobile configuration', () => {
  it('makes one new version, records both and repeats its own answer', async () => {
    const world = new World();
    const first = await world.updateConfig(configChange());
    const next = {
      androidMinBuild: 5,
      iosMinBuild: 6,
      maintenanceEnabled: true,
      maintenanceMessage: 'Bakım',
      configVersion: 2,
    };
    expect(first).toEqual({ ...next, updatedAt: LATER.toISOString() });
    expect(world.read('app_config/mobile')).toEqual({ ...next, updatedAt: instantOf(LATER) });
    const previous = Object.fromEntries(
      Object.entries(appConfig(AT)).filter(([name]) => name !== 'updatedAt'),
    );
    expect(world.audits).toMatchObject([
      { actionCode: 'UPDATE_APP_CONFIG', targetId: 'mobile', changes: { previous, next } },
    ]);
    await expectRefusal(world, 'OPERATION_CONFLICT', () => world.updateConfig(configChange(), 2));
    // The same values are still one new version.
    const again = configChange({ expectedConfigVersion: 2 });
    expect(await world.updateConfig(again, 3)).toMatchObject({ configVersion: 3 });
    expect(await world.updateConfig(configChange())).toEqual(first);
    expect(world.read('app_config/mobile')['configVersion']).toBe(3);
  });

  it('never repairs an unusable configuration', async () => {
    const world = new World();
    world.change('app_config/mobile', { iosMinBuild: 0 });
    await expectRefusal(world, 'TEMPORARILY_UNAVAILABLE', () => world.updateConfig(configChange()));
    delete world.data.documents['app_config/mobile'];
    await expectRefusal(world, 'TEMPORARILY_UNAVAILABLE', () => world.updateConfig(configChange()));
  });
});

describe('announcements', () => {
  const text = { title: 'Başlık', body: 'Metin' };

  it('goes from draft to published to cancelled, each once', async () => {
    const world = new World();
    const draft = await world.draft(text);
    expect(draft).toEqual({
      announcementId: ANNOUNCEMENT,
      status: 'DRAFT',
      createdAt: LATER.toISOString(),
      publishedAt: null,
    });
    const item = {
      announcementId: ANNOUNCEMENT,
      ...text,
      status: 'DRAFT',
      audience: 'ALL_ACTIVE_USERS',
      createdAt: LATER.toISOString(),
      updatedAt: LATER.toISOString(),
      publishedAt: null,
      distributionStatus: null,
    };
    expect(await world.announcements('DRAFT')).toEqual({ items: [item], nextCursor: null });
    expect(world.read(`announcements/${ANNOUNCEMENT}`)).toMatchObject({
      createdBy: ADMIN,
      distributionCursor: null,
      cancelledAt: null,
    });
    world.now = new Date(LATER.getTime() + 1000);
    const published = await world.publish();
    expect(published).toEqual({
      announcementId: ANNOUNCEMENT,
      status: 'PUBLISHED',
      publishedAt: world.now.toISOString(),
      distributionStatus: 'PENDING',
    });
    await expectRefusal(world, 'INVALID_STATE', () => world.publish(9));
    world.change(`announcements/${ANNOUNCEMENT}`, { distributionStatus: 'COMPLETED' });
    world.now = new Date(LATER.getTime() + 2000);
    expect(await world.publish()).toEqual({ ...published, distributionStatus: 'COMPLETED' });
    const cancelled = await world.cancel();
    expect(cancelled).toEqual({
      announcementId: ANNOUNCEMENT,
      status: 'CANCELLED',
      updatedAt: world.now.toISOString(),
    });
    // A finished distribution stays finished.
    expect((await world.announcements()).items).toMatchObject([
      { status: 'CANCELLED', distributionStatus: 'COMPLETED' },
    ]);
    world.now = new Date(LATER.getTime() + 3000);
    expect(await world.cancel()).toEqual(cancelled);
    expect(await world.draft(text)).toEqual(draft);
    await expectRefusal(world, 'INVALID_STATE', () => world.cancel(8));
    await expectRefusal(world, 'INVALID_STATE', () => world.publish(9));
    expect(world.audits.map(({ actionCode, changes }) => [actionCode, changes])).toEqual([
      ['CREATE_ANNOUNCEMENT', { nextStatus: 'DRAFT' }],
      ['PUBLISH_ANNOUNCEMENT', { previousStatus: 'DRAFT', nextStatus: 'PUBLISHED' }],
      [
        'CANCEL_ANNOUNCEMENT',
        { previousStatus: 'PUBLISHED', nextStatus: 'CANCELLED', reason: 'Yanlış metin' },
      ],
    ]);
    expect(JSON.stringify([world.audits, world.operations])).not.toContain(text.body);
  });

  it('shows a stopped distribution, and none for a cancelled draft', async () => {
    const world = new World();
    await world.draft(text);
    await world.publish();
    await world.cancel();
    expect((await world.announcements('CANCELLED')).items).toMatchObject([
      { distributionStatus: 'CANCELLED' },
    ]);
    expect(await world.publish()).toMatchObject({ distributionStatus: 'CANCELLED' });
    const other = new World();
    await other.draft(text);
    await other.cancel();
    expect((await other.announcements()).items).toMatchObject([
      { status: 'CANCELLED', publishedAt: null, distributionStatus: null },
    ]);
    await expectRefusal(new World(), 'RESOURCE_NOT_FOUND', () => new World().publish());
    other.change(`announcements/${ANNOUNCEMENT}`, { distributionStatus: 'PENDING' });
    await expectRefusal(other, 'INTERNAL_ERROR', () => other.announcements());
  });
});

describe('audit log', () => {
  const operation = { uid: ADMIN, operationId: operationUuid(1) };
  const entry = {
    actionCode: 'CREATE_ANNOUNCEMENT',
    targetId: ANNOUNCEMENT,
    changes: { nextStatus: 'DRAFT' },
  } as const;
  const logId = key('admin-audit', ADMIN, operationUuid(1));
  const stored = {
    actorUserId: ADMIN,
    actionCode: 'CREATE_ANNOUNCEMENT',
    targetType: 'ANNOUNCEMENT',
    targetId: ANNOUNCEMENT,
    operationId: operationUuid(1),
    changes: { nextStatus: 'DRAFT' },
    performedAt: AT as Instant | null,
  };

  it('filters by target, the newest first', async () => {
    const world = new World();
    await world.setStatus(suspension(), 1);
    world.now = new Date(LATER.getTime() + 1000);
    await world.setStatus(suspension(uidOf(2)), 2);
    world.now = new Date(LATER.getTime() + 2000);
    await world.updateConfig(configChange(), 3);
    const targets = async (type: string | null, id: string | null) =>
      (await world.audit(type, id)).items.map(({ targetId }) => targetId);
    expect(await targets(null, null)).toEqual(['mobile', uidOf(2), uidOf(1)]);
    expect(await targets('USER', null)).toEqual([uidOf(2), uidOf(1)]);
    expect(await targets('USER', uidOf(1))).toEqual([uidOf(1)]);
    expect(await targets('ANNOUNCEMENT', null)).toEqual([]);
    const [first] = (await world.audit('USER', uidOf(1))).items;
    expect(first).toEqual({
      logId,
      actorUserId: ADMIN,
      actionCode: 'SUSPEND_USER',
      targetType: 'USER',
      targetId: uidOf(1),
      operationId: operationUuid(1),
      changes: { previousStatus: 'ACTIVE', nextStatus: 'SUSPENDED', reason: 'Kural ihlali' },
      performedAt: LATER.toISOString(),
    });
  });

  it('shows and writes nothing outside of the planned entries', () => {
    expect(toAuditLogData(logId, stored)).toMatchObject({ logId, performedAt: T0.toISOString() });
    for (const wrong of [
      { actionCode: 'REVIEW_REPORT' },
      { actionCode: 'toString' },
      { targetType: 'USER' },
      { changes: { nextStatus: 'DRAFT', password: 'x' } },
      { changes: { nextStatus: 'PUBLISHED' } },
      { changes: null },
      { actorUserId: OTHER_ADMIN },
      { operationId: 'x' },
      { performedAt: null },
    ]) {
      expect(() => toAuditLogData(logId, { ...stored, ...wrong })).toThrow('INTERNAL_ERROR');
    }
    expect(() =>
      auditWrite(operation, { ...entry, changes: { nextStatus: 'DRAFT', title: 'x' } }, T0),
    ).toThrow(AppError);
  });
});
