import type { StoredRecord } from '../../../core/contract/stored-record.js';
import {
  compareInstants,
  instantOf,
  isInstant,
  isList,
  requireValue,
} from '../../../core/contract/stored-record.js';

/** Unread notifications of the owner; the exact expiry moment is expired. */
export function countUnread(
  uid: string,
  notifications: readonly StoredRecord[],
  now: Date,
): number {
  return notifications.filter(
    ({ fields }) =>
      fields['userId'] === uid && fields['readAt'] === null && isAfter(fields['expiresAt'], now),
  ).length;
}

/** Pending FRIENDLY invitations that another participant sent to the user. */
export function countIncomingInvites(
  uid: string,
  duels: readonly StoredRecord[],
  now: Date,
): number {
  return duels.filter(({ fields }) => {
    const { type, status, participantIds, initiatorId, invitationExpiresAt } = fields;
    return (
      type === 'FRIENDLY' &&
      status === 'PENDING_ACCEPTANCE' &&
      isList(participantIds) &&
      participantIds.length === 2 &&
      participantIds.includes(uid) &&
      initiatorId !== uid &&
      participantIds.includes(initiatorId) &&
      isAfter(invitationExpiresAt, now)
    );
  }).length;
}

function isAfter(value: unknown, now: Date): boolean {
  return compareInstants(requireValue(value, isInstant), instantOf(now)) > 0;
}
