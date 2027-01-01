import type { Firestore } from 'firebase-admin/firestore';
import { Timestamp } from 'firebase-admin/firestore';

import { requireDevCli } from '../src/core/auth/dev-cli-environment.js';
import type { RecordsById, StoredFields } from '../src/core/contract/stored-record.js';
import type { Documents } from './seed_documents.js';
import { baseDocuments, catalogDocuments } from './seed_documents.js';

/** Enough for the longest quiz in one course, and for a duel in both. */
const COURSES = [
  { courseId: 'anayasa-hukuku', name: 'Anayasa Hukuku', questionCount: 20 },
  { courseId: 'medeni-hukuk', name: 'Medeni Hukuk', questionCount: 5 },
];
/** Synthetic demo texts; no real exam or law content. */
const SOURCE = { idPrefix: 'dev-demo', label: 'Demo test' };

/** What may never differ in a document that is already there. */
const IDENTITY: Readonly<Record<string, readonly string[]>> = {
  app_config: [],
  badge_definitions: ['criterionType', 'threshold'],
  courses: ['slug'],
  topics: ['courseId', 'slug'],
  questions: ['courseId', 'topicId', 'sourceQuestionId', 'currentVersionId'],
  question_versions: ['questionId', 'courseId', 'topicId', 'sourceVersionId', 'versionNumber'],
  question_solutions: ['questionId'],
};

const USAGE = 'usage: --project karine-dev and exactly one of --plan or --apply';

export class SeedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SeedError';
  }
}

export type SeedMode = 'plan' | 'apply';

const MODES: ReadonlyMap<string, SeedMode> = new Map([
  ['--plan', 'plan'],
  ['--apply', 'apply'],
]);

export interface SeedReport {
  readonly missingCount: number;
  readonly existingCount: number;
}

export const devDocuments = (now: Timestamp): Documents => ({
  ...baseDocuments(now),
  ...catalogDocuments(COURSES, SOURCE, now),
});

/**
 * The paths that are missing. Refuses everything when a stored document is a
 * different one, or is there without the documents that belong to it; that
 * needs a person, so nothing is repaired or deleted.
 */
export function missingPaths(documents: Documents, stored: RecordsById): readonly string[] {
  const conflictCount = Object.entries(documents).filter(([path, fields]) => {
    const current = stored.get(path);
    return (
      current !== undefined &&
      !(
        isSameRecord(path, fields, current) &&
        relatedPaths(path, fields).every((p) => stored.has(p))
      )
    );
  }).length;
  if (conflictCount > 0) {
    throw new SeedError(
      `${String(conflictCount)} stored documents contradict the seed; nothing was changed`,
    );
  }
  return Object.keys(documents).filter((path) => !stored.has(path));
}

function isSameRecord(path: string, fields: StoredFields, current: StoredFields): boolean {
  return (IDENTITY[path.split('/')[0] ?? ''] ?? []).every((name) => current[name] === fields[name]);
}

/** A topic needs its course; a question, its version and its solution need each other. */
function relatedPaths(path: string, fields: StoredFields): readonly string[] {
  const [collection, id] = path.split('/');
  const text = (name: string) => String(fields[name]);
  switch (collection) {
    case 'topics':
      return [`courses/${text('courseId')}`];
    case 'questions':
      return [
        `topics/${text('topicId')}`,
        `question_versions/${text('currentVersionId')}`,
        `question_solutions/${text('currentVersionId')}`,
      ];
    case 'question_versions':
      return [`questions/${text('questionId')}`, `question_solutions/${String(id)}`];
    case 'question_solutions':
      return [`questions/${text('questionId')}`, `question_versions/${String(id)}`];
    default:
      return [];
  }
}

/** One transaction; a plan uses a read-only one, which cannot write. */
export async function seedDocuments(database: Firestore, mode: SeedMode): Promise<SeedReport> {
  const documents = devDocuments(Timestamp.now());
  const paths = Object.keys(documents);
  return database.runTransaction(
    async (transaction) => {
      const snapshots = await transaction.getAll(...paths.map((path) => database.doc(path)));
      const stored = new Map<string, StoredFields>();
      for (const snapshot of snapshots) {
        const fields = snapshot.data();
        if (fields !== undefined) {
          stored.set(snapshot.ref.path, fields);
        }
      }
      const missing = missingPaths(documents, stored);
      if (mode === 'apply') {
        for (const path of missing) {
          transaction.create(database.doc(path), documents[path] ?? {});
        }
      }
      return { missingCount: missing.length, existingCount: paths.length - missing.length };
    },
    mode === 'plan' ? { readOnly: true } : {},
  );
}

export interface SeedDependencies {
  readonly environment: Readonly<Record<string, string | undefined>>;
  readonly args: readonly string[];
  /** Fails when the owner is not signed in. */
  readonly verifyCredentials: () => Promise<void>;
  readonly seed: (mode: SeedMode) => Promise<SeedReport>;
}

/** The whole command; it opens nothing before every check has passed. */
export async function runDevSeed(dependencies: SeedDependencies): Promise<string> {
  const rest = requireDevCli(dependencies.environment, dependencies.args);
  const mode = rest.length === 1 ? MODES.get(rest[0] ?? '') : undefined;
  if (mode === undefined) {
    throw new SeedError(USAGE);
  }
  try {
    await dependencies.verifyCredentials();
  } catch {
    throw new SeedError('no usable application default credentials; nothing was read');
  }
  const { missingCount, existingCount } = await dependencies.seed(mode);
  const change = mode === 'plan' ? 'would be created (plan, nothing written)' : 'created';
  return `${String(missingCount)} ${change}, ${String(existingCount)} left unchanged`;
}
