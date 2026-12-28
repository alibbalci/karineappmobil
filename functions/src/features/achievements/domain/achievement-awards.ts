import type { AchievementEvent } from '../../../core/contract/achievement-events.js';
import {
  notificationIdOf,
  notificationPath,
  RETENTION_MS,
} from '../../../core/contract/notification-record.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type { TitleCode } from '../../../core/contract/title-progress.js';
import { key } from '../../../core/keys/key.js';
import type { BadgeId } from './badge-catalog.js';
import { BADGES } from './badge-catalog.js';

export const TITLE_NAMES: Readonly<Record<TitleCode, string>> = {
  STAJYER: 'Stajyer',
  AVUKAT: 'Avukat',
  KIDEMLI_AVUKAT: 'Kıdemli Avukat',
  HAKIM: 'Hâkim',
};

export const awardIdOf = (uid: string, badgeId: BadgeId): string => key('user-badge', uid, badgeId);

export interface ReachedBadge {
  readonly badgeId: BadgeId;
  readonly name: string;
  readonly sourceEventId: string;
}

/** The badges whose criterion one of the events meets. */
export function reachedBadges(events: readonly AchievementEvent[]): readonly ReachedBadge[] {
  return BADGES.flatMap(({ badgeId, name, criterionType, threshold }) => {
    const event = events.find(
      ({ metric, value }) => metric === criterionType && value >= threshold,
    );
    return event === undefined ? [] : [{ badgeId, name, sourceEventId: event.sourceEventId }];
  });
}

/** The award of PDD-04 8.5 together with its one notice. */
export function badgeWrites(
  uid: string,
  { badgeId, name, sourceEventId }: ReachedBadge,
  at: Date,
): readonly DocumentWrite[] {
  return [
    {
      kind: 'create',
      path: `user_badges/${awardIdOf(uid, badgeId)}`,
      fields: { userId: uid, badgeId, awardedAt: at, sourceEventId },
    },
    noticeWrite(uid, 'BADGE_EARNED', badgeId, `“${name}” rozetini kazandın.`, at),
  ];
}

export function titleWrites(uid: string, title: TitleCode, at: Date): readonly DocumentWrite[] {
  const body = `Uygulama içi unvanın artık ${TITLE_NAMES[title]}.`;
  return [
    { kind: 'update', path: `public_profiles/${uid}`, fields: { title, updatedAt: at } },
    noticeWrite(uid, 'TITLE_EARNED', title, body, at),
  ];
}

const NOTICES = {
  TITLE_EARNED: { title: 'Yeni unvan kazandın', targetType: 'PROFILE' },
  BADGE_EARNED: { title: 'Yeni rozet kazandın', targetType: 'BADGES' },
} as const;

/** The notice of PDD-11 11.2; its ID stays the same for the same award. */
function noticeWrite(
  uid: string,
  type: keyof typeof NOTICES,
  code: string,
  body: string,
  at: Date,
): DocumentWrite {
  const eventId = key('notification-event', type, code);
  return {
    kind: 'create',
    path: notificationPath(notificationIdOf(uid, eventId)),
    fields: {
      userId: uid,
      eventId,
      type,
      ...NOTICES[type],
      body,
      targetId: null,
      readAt: null,
      createdAt: at,
      expiresAt: new Date(at.getTime() + RETENTION_MS),
    },
  };
}
