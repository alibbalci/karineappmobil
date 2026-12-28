import type { AwardAchievements } from '../../../core/contract/achievement-events.js';
import { higherTitle } from '../../../core/contract/title-progress.js';
import {
  awardIdOf,
  badgeWrites,
  reachedBadges,
  titleWrites,
} from '../domain/achievement-awards.js';
import { definitionPath } from '../domain/badge-catalog.js';

/**
 * Awards inside the transaction that proved the events. The stored award and
 * title are read there too, so a repeated or simultaneous event finds them.
 */
export const awardAchievements: AwardAchievements = async (reader, uid, events, now) => {
  const badges = await Promise.all(
    reachedBadges(events).map(async (badge) => {
      const [award, definition] = await Promise.all([
        reader.document(`user_badges/${awardIdOf(uid, badge.badgeId)}`),
        reader.document(definitionPath(badge.badgeId)),
      ]);
      // A retired badge is not given any more; earned ones stay.
      const isOpen = award === null && definition?.['isActive'] !== false;
      return isOpen ? badgeWrites(uid, badge, now) : [];
    }),
  );
  const count = events.find(({ metric }) => metric === 'DISTINCT_CORRECT')?.value ?? 0;
  if (higherTitle('STAJYER', count) === null) {
    return badges.flat();
  }
  const profile = await reader.document(`public_profiles/${uid}`);
  const title = profile === null ? null : higherTitle(profile['title'], count);
  return [...badges.flat(), ...(title === null ? [] : titleWrites(uid, title, now))];
};
