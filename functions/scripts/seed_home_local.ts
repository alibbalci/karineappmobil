import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

import { assertLocalEnvironment, LOCAL_PROJECT_ID } from '../src/core/auth/local-environment.js';
import { key } from '../src/core/keys/key.js';

/** Synthetic local catalogue; it contains no real exam content. */
const COURSES = [
  { courseId: 'anayasa-hukuku', name: 'Anayasa Hukuku', questionCount: 5 },
  { courseId: 'medeni-hukuk', name: 'Medeni Hukuk', questionCount: 3 },
  { courseId: 'ceza-hukuku', name: 'Ceza Hukuku', questionCount: 0 },
];
const TOPIC_SLUG = 'genel';

type Documents = Record<string, Record<string, unknown>>;

/** Every catalogue document by path, with the IDs of PDD-04 14.3. */
function catalogDocuments(at: Timestamp): Documents {
  const documents: Documents = {};
  COURSES.forEach(({ courseId, name, questionCount }, index) => {
    const topicId = key('topic', courseId, TOPIC_SLUG);
    const common = { isActive: true, createdAt: at, updatedAt: at };
    documents[`courses/${courseId}`] = {
      name,
      slug: courseId,
      displayOrder: index + 1,
      ...common,
    };
    documents[`topics/${topicId}`] = {
      courseId,
      name: 'Genel',
      slug: TOPIC_SLUG,
      displayOrder: 1,
      ...common,
    };
    for (let number = 1; number <= questionCount; number += 1) {
      Object.assign(documents, questionDocuments(courseId, topicId, number, at));
    }
  });
  return documents;
}

function questionDocuments(
  courseId: string,
  topicId: string,
  number: number,
  at: Timestamp,
): Documents {
  const sourceQuestionId = `local-test-${courseId}-${String(number)}`;
  const sourceVersionId = `${sourceQuestionId}-v1`;
  const questionId = key('question', sourceQuestionId);
  const versionId = key('question-version', questionId, sourceVersionId);
  return {
    [`questions/${questionId}`]: {
      courseId,
      topicId,
      currentVersionId: versionId,
      sourceQuestionId,
      status: 'PUBLISHED',
      createdAt: at,
      updatedAt: at,
    },
    [`question_versions/${versionId}`]: {
      questionId,
      courseId,
      topicId,
      versionNumber: 1,
      stem: `Yerel test sorusu ${String(number)}`,
      options: ['A', 'B', 'C', 'D', 'E'].map((option) => ({
        key: option,
        text: `Yerel test seçeneği ${option}`,
      })),
      sourceVersionId,
      publishedAt: at,
      withdrawnAt: null,
      withdrawalReasonCode: null,
    },
    [`question_solutions/${versionId}`]: {
      questionId,
      correctOptionKey: 'A',
      explanation: 'Yerel test açıklaması',
      sources: [{ name: 'Yerel test kaynağı', version: '1' }],
      publishedAt: at,
    },
  };
}

/** Creates only the missing documents; existing ones are never changed. */
async function seedHomeLocal(): Promise<string> {
  assertLocalEnvironment(process.env);
  const database = getFirestore(initializeApp({ projectId: LOCAL_PROJECT_ID }));
  const entries = Object.entries(catalogDocuments(Timestamp.now())).map(([path, fields]) => ({
    reference: database.doc(path),
    fields,
  }));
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
