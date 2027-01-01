import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

import { assertLocalEnvironment, LOCAL_PROJECT_ID } from '../src/core/auth/local-environment.js';
import { catalogDocuments } from './seed_documents.js';

/** Synthetic local catalogue; it contains no real exam content. */
const COURSES = [
  { courseId: 'anayasa-hukuku', name: 'Anayasa Hukuku', questionCount: 5 },
  { courseId: 'medeni-hukuk', name: 'Medeni Hukuk', questionCount: 3 },
  { courseId: 'ceza-hukuku', name: 'Ceza Hukuku', questionCount: 0 },
];
const SOURCE = { idPrefix: 'local-test', label: 'Yerel test' };

/** Creates only the missing documents; existing ones are never changed. */
async function seedHomeLocal(): Promise<string> {
  assertLocalEnvironment(process.env);
  const database = getFirestore(initializeApp({ projectId: LOCAL_PROJECT_ID }));
  const entries = Object.entries(catalogDocuments(COURSES, SOURCE, Timestamp.now())).map(
    ([path, fields]) => ({
      reference: database.doc(path),
      fields,
    }),
  );
  return database.runTransaction(async (transaction) => {
    const existing = await transaction.getAll(...entries.map(({ reference }) => reference));
    const missing = entries.filter((_, index) => existing[index]?.exists !== true);
    for (const { reference, fields } of missing) {
      transaction.create(reference, fields);
    }
    return `${String(missing.length)} created, ${String(entries.length - missing.length)} left unchanged`;
  });
}

seedHomeLocal().then(
  (message) => {
    process.stdout.write(`seed_home_local: ${message}\n`);
  },
  (error: unknown) => {
    process.stderr.write(`seed_home_local: ${error instanceof Error ? error.message : 'failed'}\n`);
    process.exitCode = 1;
  },
);
