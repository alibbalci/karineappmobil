import type { AchievementEvent } from '../../../core/contract/achievement-events.js';
import type { PointEvent } from '../../../core/contract/league-points.js';
import { toPointEvent } from '../../../core/contract/league-points.js';
import type { RankedMember } from '../../../core/contract/league-ranking.js';
import { transitionOf } from '../../../core/contract/league-ranking.js';
import type {
  LeagueGroup,
  LeagueMembership,
  LeagueTransition,
} from '../../../core/contract/league-records.js';
import { groupPath, LEAGUE_TIERS, membershipPath } from '../../../core/contract/league-records.js';
import {
  notificationIdOf,
  notificationPath,
  RETENTION_MS,
} from '../../../core/contract/notification-record.js';
import type { DocumentWrite } from '../../../core/contract/operation-record.js';
import type { StoredRecord } from '../../../core/contract/stored-record.js';
import { requireThat } from '../../../core/contract/stored-record.js';
import { key } from '../../../core/keys/key.js';
import { profileTierWrite } from './league-enrollment.js';

/** Weekly totals must be the sum of the point events; nothing is repaired. */
export function assertPointsMatch(
  member: LeagueMembership,
  records: readonly StoredRecord[],
): void {
  const events = records.map(({ id, fields }) => toPointEvent(id, fields));
  const { membershipId, seasonId, userId } = member;
  requireThat(
    events.every(
      (event) =>
        event.membershipId === membershipId &&
        event.seasonId === seasonId &&
        event.userId === userId,
    ),
  );
  const count = (outcome: PointEvent['outcome']) =>
    events.filter((event) => event.outcome === outcome).length;
  const sum = (field: 'delta' | 'correctCount') =>
    events.reduce((total, event) => total + event[field], 0);
  requireThat(
    member.lp === sum('delta') &&
      member.correctCount === sum('correctCount') &&
      member.wins === count('WIN') &&
      member.draws === count('DRAW') &&
      member.losses === count('LOSS'),
  );
}

/**
 * Finishes the week of a whole group at once. A member without a public
 * profile keeps the result, but no deleted account is created again.
 */
export function closingWrites(
  { groupId, seasonId, leagueTier }: LeagueGroup,
  ranked: readonly RankedMember[],
  hasProfile: (uid: string) => boolean,
  now: Date,
): readonly DocumentWrite[] {
  return [
    { kind: 'update', path: groupPath(groupId), fields: { status: 'CLOSED', closedAt: now } },
    ...ranked.flatMap((member): readonly DocumentWrite[] => {
      const { transition, nextTier } = transitionOf(leagueTier, ranked.length, member);
      const { membershipId, rank: finalRank, userId } = member;
      return [
        {
          kind: 'update',
          path: membershipPath(membershipId),
          fields: { finalRank, transition, nextTier, finalizedAt: now, updatedAt: now },
        },
        ...(hasProfile(userId)
          ? [
              profileTierWrite(userId, nextTier, now),
              ...transitionNotices(userId, seasonId, transition, now),
            ]
          : []),
      ];
    }),
  ];
}

/** Who really goes up with this closing, as an event for the awards. */
export function promotionsOf(
  { seasonId, leagueTier }: LeagueGroup,
  ranked: readonly RankedMember[],
): readonly { readonly userId: string; readonly event: AchievementEvent }[] {
  return ranked.flatMap((member) => {
    const { transition, nextTier } = transitionOf(leagueTier, ranked.length, member);
    const value = LEAGUE_TIERS.indexOf(nextTier);
    return transition === 'PROMOTED'
      ? [
          {
            userId: member.userId,
            event: { metric: 'LEAGUE_TIER', value, sourceEventId: seasonId } as const,
          },
        ]
      : [];
  });
}

const NOTICES = {
  PROMOTED: {
    type: 'LEAGUE_PROMOTED',
    title: 'Terfi ettin',
    body: 'Haftayı terfi hattında bitirdin ve bir üst lige yükseldin.',
  },
  DEMOTED: {
    type: 'LEAGUE_DEMOTED',
    title: 'Bir alt lige düştün',
    body: 'Haftayı düşme hattında bitirdin. Yeni haftada tekrar yükselebilirsin.',
  },
} as const;

function transitionNotices(
  userId: string,
  seasonId: string,
  transition: LeagueTransition,
  at: Date,
): readonly DocumentWrite[] {
  if (transition === 'STAYED') {
    return [];
  }
  const { type, title, body } = NOTICES[transition];
  const eventId = key('notification-event', type, seasonId);
  return [
    {
      kind: 'create',
      path: notificationPath(notificationIdOf(userId, eventId)),
      fields: {
        userId,
        eventId,
        type,
        title,
        body,
        targetType: 'LEAGUE',
        targetId: seasonId,
        readAt: null,
        createdAt: at,
        expiresAt: new Date(at.getTime() + RETENTION_MS),
      },
    },
  ];
}
