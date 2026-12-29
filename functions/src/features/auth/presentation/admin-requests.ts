import { parseAdminEnvelope } from '../../../core/contract/admin-contract.js';
import type { OperationKind } from '../../../core/contract/callable-contract.js';
import { hasExactKeys, isUuidV4 } from '../../../core/contract/callable-contract.js';
import { isInteger } from '../../../core/contract/stored-record.js';
import { AppError } from '../../../core/errors/app-error.js';
import type { AdminRequest } from '../application/admin-request.js';
import type { AuditLogsInput } from '../application/get-admin-audit-logs.js';
import type {
  AnnouncementInput,
  AnnouncementsInput,
  CancelInput,
  DraftInput,
} from '../application/manage-announcements.js';
import type { UserInput, UsersInput, UserStatusInput } from '../application/manage-users.js';
import type { MobileConfigInput } from '../application/update-admin-mobile-config.js';
import { isDocumentId, optionalText, plainText } from '../domain/admin-text.js';
import { ANNOUNCEMENT_STATUSES } from '../domain/announcement.js';
import { AUDIT_TARGETS } from '../domain/audit-log.js';
import { USER_STATUSES } from '../domain/managed-user.js';

/** Gives the normalized value of one field or refuses the request. */
type Field<T> = (value: unknown) => T;

function check<T>(accepts: (value: unknown) => value is T): Field<T> {
  return (value) => {
    if (!accepts(value)) {
      throw new AppError('INVALID_INPUT');
    }
    return value;
  };
}

const orNull =
  <T>(field: Field<T>): Field<T | null> =>
  (value) =>
    value === null ? null : field(value);

const oneOf = <const T extends string>(allowed: readonly T[]): Field<T> =>
  check((value): value is T => allowed.some((item) => item === value));

const cursor = orNull(check((value) => typeof value === 'string'));
const documentId = check(isDocumentId);
const announcementId = check(isUuidV4);
const build = check((value): value is number => isInteger(value) && value > 0);
const reason: Field<string> = (value) => plainText(value, 500, 'REFUSE');
const switchable = oneOf(['ACTIVE', 'SUSPENDED']);

/** Accepts exactly the named fields; the caller comes only from the token. */
function adminParserOf<TInput>(
  kind: OperationKind,
  fields: { readonly [Name in keyof TInput]: Field<TInput[Name]> },
): (data: unknown) => AdminRequest<TInput> {
  const entries = Object.entries<Field<unknown>>(fields);
  const names = entries.map(([name]) => name);
  return (data) => {
    const { operationId, payload } = parseAdminEnvelope(data, kind);
    if (!hasExactKeys(payload, names)) {
      throw new AppError('INVALID_INPUT');
    }
    const input = Object.fromEntries(entries.map(([name, field]) => [name, field(payload[name])]));
    return { operationId, input: input as TInput };
  };
}

/** The payload is empty: the administrator comes only from the verified token. */
export const parseAdminGetMobileConfig = adminParserOf<object>('read', {});

export const parseAdminGetUsers = adminParserOf<UsersInput>('read', {
  status: orNull(oneOf(USER_STATUSES)),
  cursor,
});
export const parseAdminGetUser = adminParserOf<UserInput>('read', { userId: documentId });
export const parseAdminSetUserStatus = adminParserOf<UserStatusInput>('mutation', {
  userId: documentId,
  expectedStatus: switchable,
  nextStatus: switchable,
  reason,
});

export const parseAdminUpdateMobileConfig = adminParserOf<MobileConfigInput>('mutation', {
  // The next version has to be a safe integer as well.
  expectedConfigVersion: check(
    (value): value is number => isInteger(value) && value > 0 && isInteger(value + 1),
  ),
  androidMinBuild: build,
  iosMinBuild: build,
  maintenanceEnabled: check((value) => typeof value === 'boolean'),
  maintenanceMessage: (value) => optionalText(value, 500, 'REFUSE'),
});

export const parseAdminGetAnnouncements = adminParserOf<AnnouncementsInput>('read', {
  status: orNull(oneOf(ANNOUNCEMENT_STATUSES)),
  cursor,
});
export const parseAdminCreateAnnouncement = adminParserOf<DraftInput>('mutation', {
  title: (value) => plainText(value, 80, 'KEEP'),
  body: (value) => plainText(value, 500, 'KEEP'),
});
export const parseAdminPublishAnnouncement = adminParserOf<AnnouncementInput>('mutation', {
  announcementId,
});
export const parseAdminCancelAnnouncement = adminParserOf<CancelInput>('mutation', {
  announcementId,
  reason,
});

const parseAuditLogs = adminParserOf<AuditLogsInput>('read', {
  targetType: orNull(oneOf(AUDIT_TARGETS)),
  targetId: orNull(documentId),
  cursor,
});

export function parseAdminGetAuditLogs(data: unknown): AdminRequest<AuditLogsInput> {
  const request = parseAuditLogs(data);
  if (request.input.targetId !== null && request.input.targetType === null) {
    throw new AppError('INVALID_INPUT');
  }
  return request;
}
