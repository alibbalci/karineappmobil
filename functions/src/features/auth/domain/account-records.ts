import { isUuidV4 } from '../../../core/contract/callable-contract.js';
import { normalizeName } from '../../../core/contract/person-name.js';
import { isUsername } from './profile-input.js';

/** Raw documents keyed by the UID; null means that a document is missing. */
export interface AccountRecords {
  readonly deletionJobExists: boolean;
  readonly user: RawDocument | null;
  readonly publicProfile: RawDocument | null;
  readonly statistics: RawDocument | null;
  /** The reservation document of `user.username`. */
  readonly reservation: RawDocument | null;
}

type RawDocument = Readonly<Record<string, unknown>>;
type FieldCheck = (value: unknown) => boolean;
type Shape = Readonly<Record<string, FieldCheck>>;

/** Recognizes the storage timestamp type without importing the SDK. */
export type IsTimestamp = (value: unknown) => boolean;

const LEAGUE_TIERS = ['SULH', 'ASLIYE', 'ISTINAF', 'YARGITAY', 'GENEL_KURUL'];
const TITLES = ['STAJYER', 'AVUKAT', 'KIDEMLI_AVUKAT', 'HAKIM'];
const ABUSE_WINDOWS = ['opponentLookup', 'duelInvite', 'aiRequest', 'avatarRead'];
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

const isText: FieldCheck = (value) => typeof value === 'string' && value !== '';
const isCount: FieldCheck = (value) => Number.isSafeInteger(value) && Number(value) >= 0;
const isOneOf =
  (...allowed: readonly string[]): FieldCheck =>
  (value) =>
    typeof value === 'string' && allowed.includes(value);
const isNullOr =
  (check: FieldCheck): FieldCheck =>
  (value) =>
    value === null || check(value);

function isMap(value: unknown): value is RawDocument {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Unknown extra fields stay readable, as PDD-04 14.1 requires. */
const hasShape =
  (shape: Shape): FieldCheck =>
  (value) =>
    isMap(value) &&
    Object.entries(shape).every(
      ([name, check]) => Object.hasOwn(value, name) && check(value[name]),
    );

const hasCounters = (...names: readonly string[]): FieldCheck =>
  hasShape(Object.fromEntries(names.map((name) => [name, isCount])));

const isAbuseWindows: FieldCheck = (value) =>
  isMap(value) &&
  Object.entries(value).every(
    ([name, window]) =>
      ABUSE_WINDOWS.includes(name) && hasCounters('windowStartSec', 'count')(window),
  );

const isDuelIdList: FieldCheck = (value) =>
  Array.isArray(value) && value.length <= 3 && value.every(isText);

/** `status`, `role` and `minAuthTimeSec` have their own guard results. */
function userShape(isTimestamp: IsTimestamp): Shape {
  return {
    firstName: (value) => normalizeName(value) === value,
    lastName: (value) => normalizeName(value) === value,
    username: isUsername,
    membershipPlan: isOneOf('FREE'),
    createdAt: isTimestamp,
    updatedAt: isTimestamp,
    activePracticeSessionId: isNullOr(isText),
    activeRankedDuelId: isNullOr(isText),
    activeFriendlyDuelIds: isDuelIdList,
    // An account without a deletion job has no deletion marks.
    deletionRequestedAt: (value) => value === null,
    deletionOperationId: (value) => value === null,
    accountStatusOperationId: isNullOr(isText),
    avatarUpload: isNullOr(hasShape({ operationId: isUuidV4, expiresAt: isTimestamp })),
    avatarUploadRate: isNullOr(hasShape({ windowStartAt: isTimestamp, count: isCount })),
    abuseWindows: isAbuseWindows,
  };
}

const DUEL_COUNTERS = ['wins', 'draws', 'losses', 'forfeitWins', 'forfeitLosses'];

/** True when the private profile is complete and owns its username. */
export function isPrivateRecordConsistent(
  uid: string,
  { user, reservation }: Pick<AccountRecords, 'user' | 'reservation'>,
  isTimestamp: IsTimestamp,
): boolean {
  return (
    hasShape(userShape(isTimestamp))(user) &&
    hasShape({ uid: (value) => value === uid, createdAt: isTimestamp })(reservation)
  );
}

/** True when the four related documents are complete and agree. */
export function areRecordsConsistent(
  uid: string,
  records: AccountRecords,
  isTimestamp: IsTimestamp,
): boolean {
  const { user, publicProfile, statistics } = records;
  const duels = hasCounters(...DUEL_COUNTERS);
  return (
    isPrivateRecordConsistent(uid, records, isTimestamp) &&
    hasShape({
      username: (value) => value === user?.['username'],
      avatarPath: isNullOr(isText),
      leagueTier: isOneOf(...LEAGUE_TIERS),
      title: isOneOf(...TITLES),
      updatedAt: isTimestamp,
    })(publicProfile) &&
    hasShape({
      practice: hasCounters(
        'correctCount',
        'wrongCount',
        'blankCount',
        'completedSessionCount',
        'abandonedSessionCount',
      ),
      friendly: duels,
      ranked: duels,
      distinctCorrectCount: isCount,
      currentStreak: isCount,
      lastActivityDayKey: isNullOr((value) => typeof value === 'string' && DAY_KEY.test(value)),
      updatedAt: isTimestamp,
    })(statistics)
  );
}
