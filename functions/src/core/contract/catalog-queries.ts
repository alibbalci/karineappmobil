import type { Firestore } from 'firebase-admin/firestore';
import { FieldPath } from 'firebase-admin/firestore';

import type { CatalogReader } from './course-pool.js';
import type { DocumentReader } from './document-reader.js';

/** The Firestore form of the shared catalogue reads. */
export function createCatalogReader(database: Firestore, read: DocumentReader): CatalogReader {
  return {
    document: read.document,
    byIds: (collection, ids) => read.byIds(collection, ids),
    // QRY-02
    activeTopics: (courseId) =>
      read.all(
        database
          .collection('topics')
          .where('courseId', '==', courseId)
          .where('isActive', '==', true)
          .orderBy('displayOrder')
          .orderBy(FieldPath.documentId()),
      ),
    // QRY-03
    publishedQuestions: (courseId) =>
      read.all(
        database
          .collection('questions')
          .where('courseId', '==', courseId)
          .where('status', '==', 'PUBLISHED')
          .orderBy(FieldPath.documentId()),
      ),
  };
}
