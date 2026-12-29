import type { ReadyAccount } from '../../src/core/auth/ready-account.js';
import type { StoredRecord } from '../../src/core/contract/stored-record.js';
import { instantOf } from '../../src/core/contract/stored-record.js';
import { AppError } from '../../src/core/errors/app-error.js';
import { key } from '../../src/core/keys/key.js';
import type {
  PracticeReader,
  PracticeStore,
} from '../../src/features/practice/application/practice-store.js';
import type { Documents, Fields } from './home.js';
import { progress, questionDocuments, questionIdOf, topicIdOf, versionIdOf } from './home.js';

/** The logical courses of PDD-08 3.2 with valid slugs. */
export const COURSE_A = 'course-test-a';
export const COURSE_B = 'course-test-b';
export const COURSE_OFF = 'course-test-off';

export const topicOf = (slug: string) => topicIdOf(COURSE_A, slug);
export const SMALL = topicOf('small');
export const PRIORITY = topicOf('priority');
export const FULL = topicOf('full');
export const EMPTY = topicOf('empty');
export const OFF = topicOf('off');

export const range = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, index) => first + index);

export const questionIds = (numbers: readonly number[], courseId = COURSE_A) =>
  numbers.map((number) => questionIdOf(courseId, number));

/** The `Qxx` numbers behind question IDs, sorted. */
export function numbersOf(ids: readonly string[]): number[] {
  const known = new Map(range(1, 99).map((number) => [questionIdOf(COURSE_A, number), number]));
  return ids.map((id) => known.get(id) ?? 0).sort((left, right) => left - right);
}

const course = <T>(courseId: string, displayOrder: number, at: T, isActive = true): Documents => ({
  [`courses/${courseId}`]: {
    name: `Fixture ${courseId}`,
    slug: courseId,
    displayOrder,
    isActive,
    createdAt: at,
    updatedAt: at,
  },
});

const topic = <T>(
  courseId: string,
  slug: string,
  displayOrder: number,
  at: T,
  isActive = true,
): Documents => ({
  [`topics/${topicIdOf(courseId, slug)}`]: {
    courseId,
    name: `Fixture ${slug}`,
    slug,
    displayOrder,
    isActive,
    createdAt: at,
    updatedAt: at,
  },
});

const questions = <T>(numbers: readonly number[], topicId: string, at: T): Documents =>
  Object.assign(
    {},
    ...numbers.map((number) => questionDocuments(COURSE_A, number, at, topicId)),
  ) as Documents;

/** Q01-Q03 small, Q11-Q20 full, Q31-Q36 priority; every key is A. */
export function practiceCatalog<T>(at: T): Documents {
  const documents = {
    ...course(COURSE_A, 1, at),
    ...course(COURSE_B, 2, at),
    ...course(COURSE_OFF, 3, at, false),
    ...topic(COURSE_A, 'small', 1, at),
    ...topic(COURSE_A, 'priority', 2, at),
    ...topic(COURSE_A, 'full', 3, at),
    ...topic(COURSE_A, 'empty', 4, at),
    ...topic(COURSE_A, 'off', 5, at, false),
    ...topic(COURSE_B, 'genel', 1, at),
    ...questions(range(1, 3), SMALL, at),
    ...questions(range(11, 20), FULL, at),
    ...questions(range(31, 36), PRIORITY, at),
    ...questions([41], OFF, at),
  };
  for (const number of range(1, 5)) {
    Object.assign(documents, questionDocuments(COURSE_B, number, at));
  }
  return documents;
}

/** Published candidates of `empty` that must never be selected. */
export function brokenCandidates<T>(at: T): Documents {
  const documents = questions(range(51, 59), EMPTY, at);
  const version = (number: number) => `question_versions/${versionIdOf(COURSE_A, number)}`;
  const solution = (number: number) => `question_solutions/${versionIdOf(COURSE_A, number)}`;
  const change = (path: string, fields: Fields) => {
    documents[path] = { ...documents[path], ...fields };
  };
  delete documents[version(51)];
  delete documents[solution(52)];
  change(version(53), { withdrawnAt: at });
  change(version(54), { options: [{ key: 'A', text: 'A' }] });
  change(solution(55), { correctOptionKey: 'F' });
  change(solution(56), { explanation: ' ' });
  change(version(57), { topicId: SMALL });
  change(version(58), { stem: '' });
  change(`questions/${questionIdOf(COURSE_A, 59)}`, { status: 'DRAFT' });
  return documents;
}

/** A finished session over the given questions, all answered with B. */
export function finishedSession<T>(
  uid: string,
  sessionId: string,
  numbers: readonly number[],
  at: T,
  overrides: Fields = {},
): Documents {
  const refs = numbers.map((number) => ({
    questionId: questionIdOf(COURSE_A, number),
    versionId: versionIdOf(COURSE_A, number),
  }));
  const documents: Documents = {
    [`practice_sessions/${sessionId}`]: {
      userId: uid,
      courseId: COURSE_A,
      topicId: null,
      requestedCount: 10,
      questionRefs: refs,
      questionVersionIds: refs.map(({ versionId }) => versionId),
      actualCount: refs.length,
      excludedQuestionIndexes: [],
      currentIndex: refs.length - 1,
      status: 'COMPLETED',
      cancellationReason: null,
      correctCount: 0,
      wrongCount: refs.length,
      blankCount: 0,
      createdAt: at,
      updatedAt: at,
      finishedAt: at,
      ...overrides,
    },
  };
  refs.forEach((ref, index) => {
    documents[`practice_answers/${key('practice-answer', sessionId, index)}`] = {
      sessionId,
      userId: uid,
      ...ref,
      questionIndex: index,
      selectedOptionKey: 'B',
      result: 'WRONG',
      lockedAt: at,
      excludedAt: null,
    };
  });
  return documents;
}

export const progressOf = <T>(number: number, count: number, at: T, uid: string): Documents => ({
  [`users/${uid}/question_progress/${questionIdOf(COURSE_A, number)}`]: progress(count, at),
});

/**
 * A store in memory. Its queries return whole collections of the owner, so
 * the domain has to reject what Firestore would have filtered out.
 */
export class MemoryPracticeStore implements PracticeStore {
  readonly documents: Documents;
  readonly #guard: () => ReadyAccount;

  constructor(documents: Documents, guard: () => ReadyAccount) {
    this.documents = { ...documents };
    this.#guard = guard;
  }

  read: PracticeStore['read'] = (work) => work(this.#reader());

  write: PracticeStore['write'] = async (now, work) => {
    const { writes, result } = await work(this.#reader(), instantOf(now));
    for (const write of writes) {
      const { kind, path } = write;
      const stored = this.documents[path];
      // Practice work never deletes anything.
      if (kind === 'delete' || (kind === 'create') !== (stored === undefined)) {
        throw new AppError('INTERNAL_ERROR');
      }
      this.documents[path] = { ...stored, ...write.fields };
    }
    return result;
  };

  list(collection: string): StoredRecord[] {
    return Object.entries(this.documents)
      .filter(([path]) => path.slice(0, path.lastIndexOf('/')) === collection)
      .map(([path, fields]) => ({ id: path.slice(collection.length + 1), fields }));
  }

  #reader(): PracticeReader {
    const all = (collection: string) => Promise.resolve(this.list(collection));
    return {
      readyAccount: () => Promise.resolve(this.#guard()),
      document: (path) => Promise.resolve(this.documents[path] ?? null),
      byIds: (collection, ids) =>
        Promise.resolve(
          new Map(
            this.list(collection).flatMap(({ id, fields }) =>
              ids.includes(id) ? [[id, fields] as const] : [],
            ),
          ),
        ),
      activeCourses: () => all('courses'),
      activeTopics: () => all('topics'),
      publishedQuestions: () => all('questions'),
      activeSessions: (uid, limit) =>
        Promise.resolve(
          this.list('practice_sessions')
            .filter(({ fields }) => fields['userId'] === uid && fields['status'] === 'ACTIVE')
            .slice(0, limit),
        ),
      sessionsAfter: (uid, previous, limit) => {
        const own = this.list('practice_sessions')
          .filter(({ fields }) => fields['userId'] === uid)
          .sort(newestFirst);
        const start = previous === null ? 0 : own.findIndex(({ id }) => id === previous.id) + 1;
        return Promise.resolve(own.slice(start, start + limit));
      },
    };
  }
}

function newestFirst(left: StoredRecord, right: StoredRecord): number {
  const seconds = ({ fields }: StoredRecord) =>
    (fields['createdAt'] as { seconds: number }).seconds;
  return seconds(right) - seconds(left) || (left.id < right.id ? 1 : -1);
}
