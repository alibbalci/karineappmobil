import type { ReadyAccount } from '../../../core/auth/ready-account.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type {
  RecordsById,
  StoredFields,
  StoredRecord,
} from '../../../core/contract/stored-record.js';

/** Reads of one moment. Queries may return a superset; the domain decides. */
export interface HomeReader {
  /** Refuses every account that is not READY. */
  readyAccount(identity: VerifiedIdentity): Promise<ReadyAccount>;
  appConfig(): Promise<StoredFields | null>;
  unreadNotifications(uid: string, now: Date): Promise<readonly StoredRecord[]>;
  pendingDuels(uid: string): Promise<readonly StoredRecord[]>;
  practiceSession(sessionId: string): Promise<StoredFields | null>;
  activeCourses(): Promise<readonly StoredRecord[]>;
  activeTopics(courseId: string): Promise<readonly StoredRecord[]>;
  publishedQuestions(courseId: string): Promise<readonly StoredRecord[]>;
  questionVersions(versionIds: readonly string[]): Promise<RecordsById>;
  /** Only the question link of each solution, never the answer key. */
  solutionLinks(versionIds: readonly string[]): Promise<RecordsById>;
  questionProgress(uid: string, questionIds: readonly string[]): Promise<RecordsById>;
  leagueSeason(seasonId: string): Promise<StoredFields | null>;
  leagueMembership(membershipId: string): Promise<StoredFields | null>;
  leagueGroup(groupId: string): Promise<StoredFields | null>;
  leagueGroupMembers(groupId: string): Promise<readonly StoredRecord[]>;
}

/** Storage port of the home feature; it can only read. */
export interface HomeStore {
  /** Runs `work` against one consistent snapshot. */
  readSnapshot<TResult>(work: (reader: HomeReader) => Promise<TResult>): Promise<TResult>;
}
