import { assertClientAccess } from '../../../core/auth/client-access.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { ParsedRequest } from '../../../core/contract/payload-parser.js';
import { dayKeyAt } from '../../../core/keys/day-key.js';
import type { CoursePerformanceData } from '../domain/course-performance.js';
import { coursePerformance } from '../domain/course-performance.js';
import type { ProfileOverviewData } from '../domain/profile-overview.js';
import { toProfileOverview } from '../domain/profile-overview.js';
import type { ProfileReader, ProfileStore } from './profile-store.js';

export interface ProfileContext {
  readonly store: ProfileStore;
  readonly identity: VerifiedIdentity;
  readonly now: Date;
  /** From Firebase Authentication, the only place that keeps the address. */
  readonly readOwnEmail: (uid: string) => Promise<string>;
}

/** The caller's own private overview from one snapshot (PDD-11 4.3). */
export function getMyProfileOverview(
  { store, identity, now, readOwnEmail }: ProfileContext,
  parse: () => ParsedRequest<object>,
): Promise<ProfileOverviewData> {
  const { uid } = identity;
  return store.read(async (reader) => {
    const account = await reader.readyAccount(identity);
    const { client } = parse();
    // Only reads, so it stays open in maintenance.
    assertClientAccess(await reader.document('app_config/mobile'), client, 'ALLOW_EXISTING');
    const [email, statistics, courses] = await Promise.all([
      readOwnEmail(uid),
      reader.document(`user_statistics/${uid}`),
      readCourses(reader, uid),
    ]);
    return toProfileOverview(account, email, statistics, courses, dayKeyAt(now));
  });
}

async function readCourses(
  reader: ProfileReader,
  uid: string,
): Promise<readonly CoursePerformanceData[]> {
  const [active, statistics] = await Promise.all([
    reader.activeCourses(),
    reader.courseStatistics(uid),
  ]);
  const activeById = new Map(active.map(({ id, fields }) => [id, fields]));
  const archivedIds = statistics.map(({ id }) => id).filter((id) => !activeById.has(id));
  const archived = archivedIds.length === 0 ? [] : await reader.byIds('courses', archivedIds);
  return coursePerformance(new Map([...activeById, ...archived]), statistics);
}
