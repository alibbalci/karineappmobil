import { isAfter } from '../../../core/contract/notification-record.js';
import type { StoredRecord } from '../../../core/contract/stored-record.js';
import { isList } from '../../../core/contract/stored-record.js';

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
