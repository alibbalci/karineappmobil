import { isUuidV4 } from '../../../core/contract/callable-contract.js';
import type { ResolveTarget } from '../../../core/contract/notification-record.js';
import { isList, requireValue } from '../../../core/contract/stored-record.js';
import { isOverdue } from '../domain/duel-board.js';
import { duelPath, toDuel } from '../domain/duel-record.js';

/**
 * Where a duel notification may lead now. The duel's own endpoints check the
 * caller again, so OPEN tells no score and grants nothing.
 */
export const resolveDuelTarget: ResolveTarget = async (reader, { uid, type, targetId, now }) => {
  const fields = isUuidV4(targetId) ? await reader.document(duelPath(targetId)) : null;
  if (fields === null || !requireValue(fields['participantIds'], isList).includes(uid)) {
    return 'UNAVAILABLE';
  }
  const duel = toDuel(targetId, fields);
  if (type === 'DUEL_RESULT') {
    return duel.status === 'RESOLVED' ? 'OPEN' : 'UNAVAILABLE';
  }
  switch (duel.status) {
    case 'PENDING_ACCEPTANCE':
      return isOverdue(duel, now) ? 'INVITE_EXPIRED' : 'OPEN';
    case 'ACTIVE':
    case 'RESOLVED':
      return 'OPEN';
    case 'CANCELLED':
      return duel.cancellationReason === 'INVITE_EXPIRED' ? 'INVITE_EXPIRED' : 'UNAVAILABLE';
  }
};
