import type { AccountHealth } from '../../../core/auth/account-health.js';
import {
  notificationIdOf,
  notificationPath,
  RETENTION_MS,
} from '../../../core/contract/notification-record.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import { inconsistent } from '../../../core/contract/stored-record.js';
import { key } from '../../../core/keys/key.js';
import { recipientOf } from './duel-board.js';
import type { DuelRecord } from './duel-record.js';

type DuelNotificationType =
  | 'DUEL_INVITE'
  | 'DUEL_INVITE_ACCEPTED'
  | 'DUEL_INVITE_REJECTED'
  | 'RANKED_MATCH_FOUND'
  | 'DUEL_RESULT'
  | 'DUEL_DEADLINE_REMINDER';

export const REMINDER = 'DUEL_DEADLINE_REMINDER';

export const reminderEventIdOf = (duelId: string): string => eventIdOf(REMINDER, duelId);

const eventIdOf = (type: DuelNotificationType, duelId: string): string =>
  key('notification-event', type, duelId);

export interface DuelNotice {
  readonly type: DuelNotificationType;
  readonly userId: string;
  /** Whose name the text shows, or null for a fixed text. */
  readonly aboutUserId: string | null;
}

/** The notices of one change of the duel (PDD-11 11.2). */
export function noticesOf(
  before: DuelRecord | null,
  after: DuelRecord,
  healthOf: ReadonlyMap<string, AccountHealth>,
): readonly DuelNotice[] {
  if (before?.status === after.status) {
    return [];
  }
  if (after.status === 'PENDING_ACCEPTANCE') {
    const userId = recipientOf(after);
    return [{ type: 'DUEL_INVITE', userId, aboutUserId: after.initiatorId }];
  }
  if (after.status === 'ACTIVE' && after.type === 'RANKED') {
    return after.participantIds.map((userId) => ({
      type: 'RANKED_MATCH_FOUND',
      userId,
      aboutUserId: null,
    }));
  }
  if (after.status === 'ACTIVE') {
    return toSender(after, 'DUEL_INVITE_ACCEPTED');
  }
  if (after.cancellationReason === 'INVITE_REJECTED') {
    return toSender(after, 'DUEL_INVITE_REJECTED');
  }
  // The lobby and the result page show the fixed state; it is no result.
  if (after.cancellationReason === 'ACCOUNT_SUSPENDED') {
    return [];
  }
  // Whoever withdrew the invitation needs no notice about it.
  const receivers = after.participantIds.filter(
    (uid) =>
      !(after.cancellationReason === 'INVITE_WITHDRAWN' && uid === after.initiatorId) &&
      healthOf.get(uid) !== 'SUSPENDED' &&
      healthOf.get(uid) !== 'DELETED',
  );
  return receivers.map((userId) => ({ type: 'DUEL_RESULT', userId, aboutUserId: null }));
}

function toSender(duel: DuelRecord, type: DuelNotificationType): readonly DuelNotice[] {
  if (duel.initiatorId === null) {
    throw inconsistent();
  }
  return [{ type, userId: duel.initiatorId, aboutUserId: recipientOf(duel) }];
}

/** The stored notice; its ID stays the same for the same event and user. */
export function notificationWrite(
  duel: DuelRecord,
  { type, userId }: DuelNotice,
  username: string | null,
  at: Date,
): DocumentWrite {
  const eventId = eventIdOf(type, duel.duelId);
  return {
    kind: 'create',
    path: notificationPath(notificationIdOf(userId, eventId)),
    fields: {
      userId,
      eventId,
      type,
      ...textOf(type, duel, username),
      targetType: 'DUEL',
      targetId: duel.duelId,
      readAt: null,
      createdAt: at,
      expiresAt: new Date(at.getTime() + RETENTION_MS),
    },
  };
}

function textOf(type: DuelNotificationType, duel: DuelRecord, username: string | null) {
  const name = username ?? 'Rakibin';
  const isRanked = duel.type === 'RANKED';
  switch (type) {
    case 'DUEL_INVITE':
      return {
        title: 'Yeni düello daveti',
        body: `${name} seni arkadaş düellosuna davet etti.`,
      };
    case 'DUEL_INVITE_ACCEPTED':
      return { title: 'Düello daveti kabul edildi', body: `${name} davetini kabul etti.` };
    case 'DUEL_INVITE_REJECTED':
      return { title: 'Düello daveti reddedildi', body: `${name} davetini reddetti.` };
    case 'RANKED_MATCH_FOUND':
      return { title: 'Lig rakibin bulundu', body: 'Lig düellonu 24 saat içinde tamamla.' };
    case 'DUEL_DEADLINE_REMINDER':
      return {
        title: 'Düellonu tamamlamayı unutma',
        body: 'Düellonun bitişine bir saatten az kaldı.',
      };
    case 'DUEL_RESULT':
      return duel.status === 'RESOLVED'
        ? {
            title: 'Düello kararı hazır',
            body: `${isRanked ? 'Lig' : 'Arkadaş'} düellonun kararını inceleyebilirsin.`,
          }
        : { title: 'Düello iptal edildi', body: cancellationText(duel) };
  }
}

const cancellationText = ({ type, cancellationReason }: DuelRecord): string =>
  cancellationReason === 'CONTENT_WITHDRAWN'
    ? 'İçerik güncellendiği için düello iptal edildi.'
    : `${type === 'RANKED' ? 'Lig' : 'Arkadaş'} düellon sonuçlanmadan iptal edildi.`;
