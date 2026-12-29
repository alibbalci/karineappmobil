import type { AuditLogData, AuditTarget } from '../domain/audit-log.js';
import { toAuditLogData } from '../domain/audit-log.js';
import type { AdminContext, ParseAdmin } from './admin-request.js';
import { openAdminRequest, readAdminPage } from './admin-request.js';

export type AuditLogsInput = {
  readonly targetType: AuditTarget | null;
  /** Only together with a type. */
  readonly targetId: string | null;
  readonly cursor: string | null;
};

export interface AuditLogsData {
  readonly items: readonly AuditLogData[];
  readonly nextCursor: string | null;
}

export function getAdminAuditLogs(
  context: AdminContext,
  parse: ParseAdmin<AuditLogsInput>,
): Promise<AuditLogsData> {
  return context.store.read(async (reader) => {
    const { input } = await openAdminRequest(reader, context, parse);
    const { targetType, targetId, cursor } = input;
    const scope = {
      actor: context.identity.uid,
      query: 'adminGetAuditLogs',
      filter: { targetType, targetId },
    };
    const list = { collection: 'admin_audit_logs', orderField: 'performedAt' } as const;
    const { records, nextCursor } = await readAdminPage(reader, scope, list, cursor);
    return { items: records.map(({ id, fields }) => toAuditLogData(id, fields)), nextCursor };
  });
}
