import type { Timestamp } from 'firebase-admin/firestore';

import { key } from '../src/core/keys/key.js';
import { badgeDefinitions } from '../src/features/achievements/domain/badge-catalog.js';

export type Documents = Record<string, Readonly<Record<string, unknown>>>;

export interface SeedCourse {
  readonly courseId: string;
  readonly name: string;
  readonly questionCount: number;
}

/** Marks every synthetic question, in its ID and in its text. */
export interface SeedSource {
  readonly idPrefix: string;
  readonly label: string;
}

const TOPIC_SLUG = 'genel';

/** What every flow needs: the app configuration and the badge catalogue. */
export const baseDocuments = (now: Timestamp): Documents => ({
  'app_config/mobile': {
    androidMinBuild: 1,
    iosMinBuild: 1,
    maintenanceEnabled: false,
    maintenanceMessage: null,
    configVersion: 1,
    updatedAt: now,
  },
  ...badgeDefinitions(now),
});

/** Every catalogue document by path, with the IDs of PDD-04 14.3. */
export function catalogDocuments(
  courses: readonly SeedCourse[],
  source: SeedSource,
  at: Timestamp,
): Documents {
  const documents: Documents = {};
  courses.forEach(({ courseId, name, questionCount }, index) => {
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
      Object.assign(documents, questionDocuments(courseId, topicId, number, source, at));
    }
  });
  return documents;
}

function questionDocuments(
  courseId: string,
  topicId: string,
  number: number,
  { idPrefix, label }: SeedSource,
  at: Timestamp,
): Documents {
  const sourceQuestionId = `${idPrefix}-${courseId}-${String(number)}`;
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
      stem: `${label} sorusu ${String(number)}`,
      options: ['A', 'B', 'C', 'D', 'E'].map((option) => ({
        key: option,
        text: `${label} seçeneği ${option}`,
      })),
      sourceVersionId,
      publishedAt: at,
      withdrawnAt: null,
      withdrawalReasonCode: null,
    },
    [`question_solutions/${versionId}`]: {
      questionId,
      correctOptionKey: 'A',
      explanation: `${label} açıklaması`,
      sources: [{ name: `${label} kaynağı`, version: '1' }],
      publishedAt: at,
    },
  };
}
