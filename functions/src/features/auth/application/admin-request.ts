import type { AuthRecord } from '../../../core/auth/admin-identity-verifier.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type {
  AcceptedOperation,
  DocumentWrite,
  OperationResource,
  RequestedOperation,
} from '../../../core/contract/operation-record.js';
import {
  acceptedOperation,
  pendingOperation,
  requestedOperation,
  succeededOperation,
} from '../../../core/contract/operation-record.js';
import type { StoredRecord } from '../../../core/contract/stored-record.js';
import { compareInstants, isInstant, requireValue } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { JsonObject } from '../../../core/keys/payload-hash.js';
import type { ListScope } from '../domain/admin-cursor.js';
import { decodeCursor, encodeCursor } from '../domain/admin-cursor.js';
import type { AuditEntry } from '../domain/audit-log.js';
import { auditWrite } from '../domain/audit-log.js';
import type { AdminReader, AdminStore, PageQuery } from './admin-store.js';

const PAGE_LIMIT = 20;

/** Live Auth accounts by UID; one that does not exist has no entry. */
export type ReadAuthRecords = (uids: readonly string[]) => Promise<ReadonlyMap<string, AuthRecord>>;

/** What one verified administration call works with. */
export interface AdminContext {
  readonly store: AdminStore;
  readonly identity: VerifiedIdentity;
  /** Asked again on every transaction attempt. */
  readonly clock: () => Date;
  readonly readAuthRecords: ReadAuthRecords;
  readonly newAnnouncementId: () => string;
}

/** A request whose payload is checked and normalized. */
export interface AdminRequest<TInput> {
  readonly operationId: string | null;
  readonly input: TInput;
}

export type ParseAdmin<TInput> = () => AdminRequest<TInput>;

/** The guard first, so nobody else learns anything about the request. */
export async function openAdminRequest<TInput>(
  reader: AdminReader,
  { identity }: AdminContext,
  parse: ParseAdmin<TInput>,
): Promise<AdminRequest<TInput>> {
  await reader.readyAdmin(identity);
  return parse();
}

export interface AdminScope<TInput> {
  readonly reader: AdminReader;
  readonly uid: string;
  readonly input: TInput;
  readonly operation: RequestedOperation;
  readonly now: Date;
}

export interface AdminEffect<TData> {
  readonly resource: OperationResource;
  /** True when a worker still has to finish what was accepted. */
  readonly isPending?: boolean;
  readonly audit: AuditEntry;
  readonly writes: readonly DocumentWrite[];
  readonly result: TData;
}

/**
 * Runs a mutation once per operation ID, together with its record and its one
 * audit entry. A repeated request gives the first answer again and writes
 * nothing, whatever has happened to the target since.
 */
export function runAdminMutation<TInput extends JsonObject, TData>(
  context: AdminContext,
  functionName: string,
  parse: ParseAdmin<TInput>,
  perform: (scope: AdminScope<TInput>) => Promise<AdminEffect<TData>>,
  replay: (reader: AdminReader, accepted: AcceptedOperation) => Promise<TData> | TData,
): Promise<TData> {
  const { store, identity, clock } = context;
  return store.write(async (reader) => {
    const { operationId, input } = await openAdminRequest(reader, context, parse);
    const { uid } = identity;
    const operation = requestedOperation(uid, operationId, functionName, input);
    const accepted = acceptedOperation(operation, await reader.document(operation.path));
    if (accepted !== null) {
      return { writes: [], result: await replay(reader, accepted) };
    }
    const now = clock();
    const effect = await perform({ reader, uid, input, operation, now });
    const { resource, isPending = false, audit, writes, result } = effect;
    const record = isPending ? pendingOperation : succeededOperation;
    return {
      writes: [...writes, record(operation, resource, now), auditWrite(operation, audit, now)],
      result,
    };
  });
}

export interface RecordPage {
  readonly records: readonly StoredRecord[];
  readonly nextCursor: string | null;
}

/**
 * One page behind `cursor`. The record of the cursor has to be unchanged and
 * still part of the same list, otherwise the caller starts from the top.
 */
export async function readAdminPage(
  reader: AdminReader,
  scope: ListScope,
  list: Pick<PageQuery, 'collection' | 'orderField'>,
  cursor: string | null,
): Promise<RecordPage> {
  const { collection, orderField } = list;
  const filters = Object.fromEntries(
    Object.entries(scope.filter).flatMap(([name, value]) =>
      value === null ? [] : [[name, value]],
    ),
  );
  const after = cursor === null ? null : decodeCursor(scope, cursor);
  if (after !== null) {
    const anchor = await reader.document(`${collection}/${after.id}`);
    const at = anchor?.[orderField];
    if (
      anchor === null ||
      !isInstant(at) ||
      compareInstants(at, after.at) !== 0 ||
      Object.entries(filters).some(([name, value]) => anchor[name] !== value)
    ) {
      throw new AppError('INVALID_INPUT');
    }
  }
  const found = await reader.page({ ...list, filters, after, limit: PAGE_LIMIT + 1 });
  const records = found.slice(0, PAGE_LIMIT);
  const last = found.length > PAGE_LIMIT ? records.at(-1) : undefined;
  const nextCursor =
    last === undefined
      ? null
      : encodeCursor(scope, { at: requireValue(last.fields[orderField], isInstant), id: last.id });
  return { records, nextCursor };
}
