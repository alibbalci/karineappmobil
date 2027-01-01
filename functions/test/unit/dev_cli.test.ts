import { Timestamp } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';

import type { SeedMode } from '../../scripts/seed_dev_plan.js';
import { devDocuments, missingPaths, runDevSeed } from '../../scripts/seed_dev_plan.js';
import { baseDocuments, catalogDocuments } from '../../scripts/seed_documents.js';
import { requireDevCli } from '../../src/core/auth/dev-cli-environment.js';
import type { StoredFields } from '../../src/core/contract/stored-record.js';
import { provisionDevAdmin } from '../../src/features/auth/application/provision-dev-admin.js';
import type {
  AdminProvisionStore,
  NewAuthAccount,
} from '../../src/features/auth/application/provision-local-admin.js';
import { PASSWORD } from '../fixtures/accounts.js';

type Environment = Readonly<Record<string, string | undefined>>;

const ENVIRONMENT: Environment = { KARINE_ENV: 'dev' };
const PROJECT = ['--project', 'karine-dev'];

const BAD_ENVIRONMENTS: readonly (readonly [string, Environment])[] = [
  ['no mark', {}],
  ['the prod mark', { KARINE_ENV: 'prod' }],
  ...[
    'FUNCTIONS_EMULATOR',
    'FIREBASE_AUTH_EMULATOR_HOST',
    'FIRESTORE_EMULATOR_HOST',
    'FIREBASE_STORAGE_EMULATOR_HOST',
    'STORAGE_EMULATOR_HOST',
    'FIREBASE_DATABASE_EMULATOR_HOST',
    'FIREBASE_EMULATOR_HUB',
    'GOOGLE_APPLICATION_CREDENTIALS',
  ].map((name) => [name, { ...ENVIRONMENT, [name]: '' }] as const),
  ...[
    'GCLOUD_PROJECT',
    'GCP_PROJECT',
    'GOOGLE_CLOUD_PROJECT',
    'GOOGLE_CLOUD_QUOTA_PROJECT',
    'CLOUDSDK_CORE_PROJECT',
  ].map((name) => [`another ${name}`, { ...ENVIRONMENT, [name]: 'demo-karine-test' }] as const),
  ['another config', { ...ENVIRONMENT, FIREBASE_CONFIG: '{"projectId":"karine-prod"}' }],
  ['a config file', { ...ENVIRONMENT, FIREBASE_CONFIG: 'config.json' }],
];
const BAD_PROJECTS: readonly (readonly string[])[] = [
  [],
  ['--project'],
  ['--project', 'karine-prod'],
  ['--project=karine-dev'],
  ['karine-dev'],
  [...PROJECT, ...PROJECT],
  [...PROJECT, '--project', 'karine-prod'],
];

describe('dev command guard (CLOUD2-TC-002)', () => {
  it('accepts the dev project alone or named everywhere', () => {
    expect(requireDevCli(ENVIRONMENT, [...PROJECT, '--plan'])).toEqual(['--plan']);
    const named = { GCLOUD_PROJECT: 'karine-dev', FIREBASE_CONFIG: '{"projectId":"karine-dev"}' };
    expect(requireDevCli({ ...ENVIRONMENT, ...named }, ['--plan', ...PROJECT])).toEqual(['--plan']);
  });

  it.each(BAD_ENVIRONMENTS)('stops both commands for %s', async (_name, environment) => {
    const seed = seedWorld();
    await expect(seed.run([...PROJECT, '--plan'], environment)).rejects.toThrow('does not match');
    const admin = adminWorld();
    await expect(admin.run({ environment })).rejects.toThrow('does not match');
    expect([seed.steps, admin.steps]).toEqual([[], []]);
  });

  it.each(BAD_PROJECTS.map((args) => [args.join(' '), args] as const))(
    'stops both commands for the project arguments "%s"',
    async (_name, args) => {
      const seed = seedWorld();
      await expect(seed.run([...args, '--apply'])).rejects.toThrow('--project karine-dev');
      const admin = adminWorld();
      await expect(admin.run({ args: [...args, ...PROFILE] })).rejects.toThrow(
        '--project karine-dev',
      );
      expect([seed.steps, admin.steps]).toEqual([[], []]);
    },
  );

  it.each([[[]], [['--plan', '--apply']], [['--plan', '--plan']], [['--force']], [['plan']]])(
    'seeds nothing for the mode %j',
    async (mode) => {
      const { steps, run } = seedWorld();
      await expect(run([...PROJECT, ...mode])).rejects.toThrow('exactly one of --plan or --apply');
      expect(steps).toEqual([]);
    },
  );
});

function seedWorld(hasCredentials = true) {
  const steps: string[] = [];
  const run = (args: readonly string[], environment = ENVIRONMENT) =>
    runDevSeed({
      environment,
      args,
      verifyCredentials: () => {
        steps.push('credentials');
        return hasCredentials ? Promise.resolve() : Promise.reject(new Error('owner@example.test'));
      },
      seed: (mode: SeedMode) => {
        steps.push(mode);
        return Promise.resolve({ missingCount: 3, existingCount: 2 });
      },
    });
  return { steps, run };
}

describe('dev seed (CLOUD2-TC-003)', () => {
  const documents = devDocuments(Timestamp.fromMillis(0));
  const pathsOf = (collection: string) =>
    Object.keys(documents).filter((path) => path.startsWith(`${collection}/`));
  const all = () => new Map<string, StoredFields>(Object.entries(documents));

  it('checks the credentials before it opens the store', async () => {
    const signedOut = seedWorld(false);
    const error = await signedOut.run([...PROJECT, '--apply']).catch(String);
    expect(error).toContain('no usable application default credentials');
    expect(error).not.toContain('owner@example.test');
    expect(signedOut.steps).toEqual(['credentials']);

    const world = seedWorld();
    expect(await world.run([...PROJECT, '--plan'])).toBe(
      '3 would be created (plan, nothing written), 2 left unchanged',
    );
    expect(await world.run([...PROJECT, '--apply'])).toBe('3 created, 2 left unchanged');
    expect(world.steps).toEqual(['credentials', 'plan', 'credentials', 'apply']);
  });

  it('holds a complete pool of 20 synthetic questions with stable IDs', () => {
    expect(Object.keys(devDocuments(Timestamp.now()))).toEqual(Object.keys(documents));
    expect(
      ['app_config', 'badge_definitions', 'courses', 'topics', 'questions'].map(
        (collection) => pathsOf(collection).length,
      ),
    ).toEqual([1, 6, 2, 2, 25]);
    const counts = new Map<unknown, number>();
    for (const path of pathsOf('questions')) {
      const question = documents[path] ?? {};
      counts.set(question['courseId'], (counts.get(question['courseId']) ?? 0) + 1);
      expect(question).toMatchObject({ status: 'PUBLISHED' });
      const versionId = String(question['currentVersionId']);
      const questionId = path.slice('questions/'.length);
      expect(documents[`question_versions/${versionId}`]).toMatchObject({
        questionId,
        topicId: question['topicId'],
        withdrawnAt: null,
        stem: expect.stringContaining('Demo test') as string,
      });
      expect(documents[`question_solutions/${versionId}`]).toMatchObject({ questionId });
      expect(documents[`topics/${String(question['topicId'])}`]).toBeDefined();
    }
    expect([...counts]).toEqual([
      ['anayasa-hukuku', 20],
      ['medeni-hukuk', 5],
    ]);
    expect(Object.keys(documents).length).toBe(1 + 6 + 2 + 2 + 3 * 25);
  });

  it('shares no question with the local catalogue', () => {
    const at = Timestamp.fromMillis(0);
    const course = { courseId: 'anayasa-hukuku', name: 'Anayasa Hukuku', questionCount: 5 };
    const local = catalogDocuments([course], { idPrefix: 'local-test', label: 'Yerel test' }, at);
    expect(Object.keys(local).filter((path) => path in documents)).toHaveLength(2);
    expect(Object.keys(baseDocuments(at)).every((path) => path in documents)).toBe(true);
  });

  it('creates only what is missing and keeps an edited document', () => {
    expect(missingPaths(documents, new Map())).toEqual(Object.keys(documents));
    expect(missingPaths(documents, all())).toEqual([]);
    const stored = all();
    stored.set('app_config/mobile', { androidMinBuild: 7, configVersion: 9 });
    stored.set('courses/medeni-hukuk', { slug: 'medeni-hukuk', name: 'Yeni ad', isActive: false });
    stored.delete(pathsOf('badge_definitions')[0] ?? '');
    expect(missingPaths(documents, stored)).toEqual([pathsOf('badge_definitions')[0]]);
  });

  it.each(['questions', 'question_versions', 'question_solutions', 'topics', 'courses'])(
    'refuses a catalogue that lost one of its %s',
    (collection) => {
      const stored = all();
      stored.delete(pathsOf(collection)[0] ?? '');
      expect(() => missingPaths(documents, stored)).toThrow('nothing was changed');
    },
  );

  it.each([
    ['questions', 'currentVersionId'],
    ['questions', 'topicId'],
    ['question_versions', 'questionId'],
    ['question_solutions', 'questionId'],
    ['topics', 'courseId'],
    ['courses', 'slug'],
    ['badge_definitions', 'threshold'],
  ])('refuses %s with another %s', (collection, field) => {
    const stored = all();
    const path = pathsOf(collection)[0] ?? '';
    stored.set(path, { ...documents[path], [field]: 'other' });
    expect(() => missingPaths(documents, stored)).toThrow('contradict the seed');
  });
});

const PROFILE = [
  '--username',
  'karine_admin',
  '--first-name',
  'Ada',
  '--last-name',
  'Yönetici',
] as const;
/** Never used against a real service; the store is a fake. */
const INBOX = 'owner@mail.karine-fixture.com';

interface AdminRun {
  readonly environment?: Environment;
  readonly args?: readonly string[];
  readonly isInteractive?: boolean;
  readonly email?: string;
  readonly answer?: string;
  readonly password?: string;
  readonly isSignedIn?: boolean;
}

function adminWorld(overrides: Partial<AdminProvisionStore> = {}) {
  const steps: string[] = [];
  const accounts: NewAuthAccount[] = [];
  const step = <T>(name: string, value: T): Promise<T> => {
    steps.push(name);
    return Promise.resolve(value);
  };
  const store: AdminProvisionStore = {
    isUsernameTaken: () => step('name', false),
    createDisabledAccount: (account) => {
      accounts.push(account);
      return step('create', 'uid-new');
    },
    createAdminRecords: () => step('records', undefined),
    enableAccount: () => step('enable', undefined),
    ...overrides,
  };
  const run = ({
    environment = ENVIRONMENT,
    args = [...PROJECT, ...PROFILE],
    isInteractive = true,
    email = INBOX,
    answer = 'karine-dev',
    password = PASSWORD,
    isSignedIn = true,
  }: AdminRun = {}) =>
    provisionDevAdmin({
      environment,
      args,
      terminal: {
        isInteractive,
        ask: (prompt) => (prompt.startsWith('E-mail') ? step('email', email) : step('yes', answer)),
        askHidden: () => step('password', password),
      },
      verifyCredentials: () =>
        isSignedIn ? step('credentials', undefined) : Promise.reject(new Error(INBOX)),
      openStore: () => {
        steps.push('open');
        return store;
      },
    });
  return { steps, accounts, run };
}

describe('dev administrator (CLOUD2-TC-004)', () => {
  const code = (value: string) => ({ name: 'DevAdminProvisionError', code: value });

  it('enables a new unverified account only after its documents', async () => {
    const { steps, accounts, run } = adminWorld();
    await run();
    expect(steps).toEqual([
      'email',
      'yes',
      'password',
      'credentials',
      'open',
      'name',
      'create',
      'records',
      'enable',
    ]);
    expect(accounts).toEqual([{ email: INBOX, password: PASSWORD, emailVerified: false }]);
  });

  it.each([
    ['--verified-fixture'],
    ['--admin'],
    ['--password', PASSWORD],
    ['--email', INBOX],
    ['--username', 'another'],
  ])('refuses the extra argument %s', async (...extra) => {
    const { steps, run } = adminWorld();
    await expect(run({ args: [...PROJECT, ...PROFILE, ...extra] })).rejects.toMatchObject(
      code('INVALID_ARGUMENTS'),
    );
    expect(steps).toEqual([]);
  });

  it.each([2, 4, 5])('refuses only %i of the profile values', async (count) => {
    const { run } = adminWorld();
    await expect(run({ args: [...PROJECT, ...PROFILE.slice(0, count)] })).rejects.toMatchObject(
      code('INVALID_ARGUMENTS'),
    );
  });

  it.each<[string, AdminRun, string, readonly string[]]>([
    ['a pipe', { isInteractive: false }, 'NOT_INTERACTIVE', []],
    ['a test address', { email: 'admin@example.test' }, 'INVALID_EMAIL', ['email']],
    ['a reserved address', { email: 'admin@example.com' }, 'INVALID_EMAIL', ['email']],
    ['no address', { email: '' }, 'INVALID_EMAIL', ['email']],
    ['no confirmation', { answer: 'yes' }, 'NOT_CONFIRMED', ['email', 'yes']],
    ['a weak password', { password: 'short' }, 'INVALID_PASSWORD', ['email', 'yes', 'password']],
    ['no login', { isSignedIn: false }, 'NO_CREDENTIALS', ['email', 'yes', 'password']],
  ])('opens nothing for %s', async (_name, input, expected, reached) => {
    const { steps, run } = adminWorld();
    await expect(run(input)).rejects.toMatchObject(code(expected));
    expect(steps).toEqual(reached);
  });

  it('changes nothing for a known e-mail or username', async () => {
    const name = adminWorld({ isUsernameTaken: () => Promise.resolve(true) });
    await expect(name.run()).rejects.toMatchObject(code('USERNAME_TAKEN'));
    expect(name.steps.at(-1)).toBe('open');
    const email = adminWorld({ createDisabledAccount: () => Promise.resolve(null) });
    await expect(email.run()).rejects.toMatchObject(code('EMAIL_TAKEN'));
    expect(email.steps.at(-1)).toBe('name');
  });

  it.each([
    ['isUsernameTaken', 'NOT_CREATED'],
    ['createDisabledAccount', 'NOT_CREATED'],
    ['createAdminRecords', 'INCOMPLETE'],
    ['enableAccount', 'INCOMPLETE'],
  ] as const)('stops with a fixed text when %s fails', async (method, expected) => {
    const { run } = adminWorld({
      [method]: () => Promise.reject(new Error(`${INBOX} ${PASSWORD} uid-new`)),
    });
    const error: unknown = await run().catch((reason: unknown) => reason);
    expect(error).toMatchObject(code(expected));
    for (const secret of [INBOX, PASSWORD, 'uid-new']) {
      expect(String(error)).not.toContain(secret);
    }
  });
});
