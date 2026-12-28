import { assertClientAccess, isUnderMaintenance } from '../../../core/auth/client-access.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { LeagueMembership } from '../../../core/contract/league-records.js';
import {
  membershipIdOf,
  membershipPath,
  toLeagueMembership,
} from '../../../core/contract/league-records.js';
import {
  replayedResource,
  requestedOperation,
  succeededOperation,
} from '../../../core/contract/operation-record.js';
import type { ParsedRequest } from '../../../core/contract/payload-parser.js';
import type { StoredFields, StoredRecord } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { SeasonWeek } from '../../../core/keys/season-week.js';
import type {
  LeagueHistoryData,
  LeagueHistoryItemData,
  LeagueOverviewData,
} from '../domain/league-overview.js';
import { pendingOverview, readyOverview, toHistoryItem } from '../domain/league-overview.js';
import type { GroupStanding, LeagueServices } from './enroll-member.js';
import { enroll, readOwnWeek, readStanding } from './enroll-member.js';
import type { LeagueReader } from './league-store.js';

const PAGE_SIZE = 20;

export interface LeagueContext extends LeagueServices {
  readonly identity: VerifiedIdentity;
}

type LeagueRequest<TInput> = ParsedRequest<TInput>;
type NoInput = Readonly<Record<string, never>>;

interface LeagueScope<TInput> {
  readonly uid: string;
  readonly publicProfile: StoredFields;
  readonly isMaintenance: boolean;
  readonly operationId: string | null;
  readonly input: TInput;
}

/** The order of PDD-11 11.6. Own league data stays readable in maintenance. */
async function openScope<TInput>(
  reader: LeagueReader,
  identity: VerifiedIdentity,
  parse: () => LeagueRequest<TInput>,
): Promise<LeagueScope<TInput>> {
  const { publicProfile } = await reader.readyAccount(identity);
  const { client, operationId, input } = parse();
  const config = await reader.document('app_config/mobile');
  assertClientAccess(config, client, 'ALLOW_EXISTING');
  const isMaintenance = isUnderMaintenance(config);
  return { uid: identity.uid, publicProfile, isMaintenance, operationId, input };
}

/**
 * Gives the caller this week's membership once and shows the league. While
 * the last week is still being closed it only says so; a later try needs a
 * new operation. A repeated operation never enrolls into another week.
 */
export function ensureLeagueMembership(
  { store, identity, clock }: LeagueContext,
  parse: () => LeagueRequest<NoInput>,
): Promise<LeagueOverviewData> {
  return store.write(async (reader) => {
    const scope = await openScope(reader, identity, parse);
    const { uid, publicProfile, isMaintenance, operationId } = scope;
    const operation = requestedOperation(uid, operationId, 'ensureLeagueMembership', {});
    const isReplay = replayedResource(operation, await reader.document(operation.path)) !== null;
    const now = clock();
    const own = await readOwnWeek(reader, uid, now);
    const { week, membership } = own;
    if (isReplay) {
      const standing = membership === null ? null : await readStanding(reader, membership);
      return { writes: [], result: await describe(reader, scope, week, standing) };
    }
    if (membership === null && isMaintenance) {
      throw new AppError('MAINTENANCE');
    }
    const enrollment =
      membership === null ? await enroll(reader, uid, own, publicProfile, now) : null;
    const standing = membership === null ? enrollment : await readStanding(reader, membership);
    const resource = {
      type: 'LEAGUE_MEMBERSHIP',
      id: membershipIdOf(week.seasonId, uid),
      meta: { seasonId: week.seasonId },
    } as const;
    return {
      writes: [...(enrollment?.writes ?? []), succeededOperation(operation, resource, now)],
      result: await describe(reader, scope, week, standing),
    };
  });
}

/** Reads the own group only; there is no way to name another one. */
export function getLeagueOverview(
  { store, identity, clock }: LeagueContext,
  parse: () => LeagueRequest<NoInput>,
): Promise<LeagueOverviewData> {
  return store.read(async (reader) => {
    const scope = await openScope(reader, identity, parse);
    const { week, membership } = await readOwnWeek(reader, scope.uid, clock());
    const standing = membership === null ? null : await readStanding(reader, membership);
    return describe(reader, scope, week, standing);
  });
}

async function describe(
  reader: LeagueReader,
  { uid, publicProfile }: LeagueScope<unknown>,
  week: SeasonWeek,
  standing: GroupStanding | null,
): Promise<LeagueOverviewData> {
  if (standing === null) {
    return pendingOverview(week, publicProfile['leagueTier']);
  }
  const { group, ranked } = standing;
  const userIds = ranked.map(({ userId }) => userId);
  return readyOverview(week, uid, group, ranked, await reader.byIds('public_profiles', userIds));
}

/** Own closed weeks, newest first; the cursor is an own membership ID. */
export function getLeagueHistory(
  { store, identity }: LeagueContext,
  parse: () => LeagueRequest<{ readonly cursor: string | null }>,
): Promise<LeagueHistoryData> {
  return store.read(async (reader) => {
    const { uid, input } = await openScope(reader, identity, parse);
    let previous = input.cursor === null ? null : await readPosition(reader, uid, input.cursor);
    const items: LeagueHistoryItemData[] = [];
    let position: string | null = null;
    for (;;) {
      const batch: readonly StoredRecord[] = await reader.membershipsAfter(
        uid,
        previous,
        PAGE_SIZE + 1,
      );
      const memberships = batch.map(({ id, fields }) => ownMembership(uid, id, fields));
      const seasons = await reader.byIds(
        'league_seasons',
        memberships.map(({ seasonId }) => seasonId),
      );
      for (const membership of memberships) {
        // At most the running week and one that is being closed are left out.
        const item = toHistoryItem(membership, seasons.get(membership.seasonId));
        if (item !== null) {
          if (items.length === PAGE_SIZE) {
            return { items, nextCursor: position };
          }
          items.push(item);
          position = membership.membershipId;
        }
      }
      if (batch.length <= PAGE_SIZE) {
        return { items, nextCursor: null };
      }
      previous = batch.at(-1) ?? null;
    }
  });
}

/** A foreign, unknown or still running week is not a valid position. */
async function readPosition(
  reader: LeagueReader,
  uid: string,
  cursor: string,
): Promise<StoredRecord> {
  const fields = await reader.document(membershipPath(cursor));
  if (fields?.['userId'] !== uid || ownMembership(uid, cursor, fields).finalResult === null) {
    throw new AppError('INVALID_INPUT');
  }
  return { id: cursor, fields };
}

function ownMembership(uid: string, id: string, fields: StoredFields): LeagueMembership {
  const membership = toLeagueMembership(id, fields);
  if (membership.userId !== uid) {
    throw new AppError('INTERNAL_ERROR');
  }
  return membership;
}
