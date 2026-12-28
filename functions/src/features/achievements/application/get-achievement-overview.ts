import { assertClientAccess } from '../../../core/auth/client-access.js';
import type { VerifiedIdentity } from '../../../core/auth/verified-identity.js';
import type { AchievementMetric } from '../../../core/contract/achievement-events.js';
import { toPointEvent, winStreakOf } from '../../../core/contract/league-points.js';
import { isLeagueTier, LEAGUE_TIERS } from '../../../core/contract/league-records.js';
import type { ParsedRequest } from '../../../core/contract/payload-parser.js';
import { isCount, requireValue } from '../../../core/contract/stored-record.js';
import { requireStatistics, visibleStreak } from '../../../core/contract/study-progress.js';
import { titleProgress } from '../../../core/contract/title-progress.js';
import { dayKeyAt } from '../../../core/keys/day-key.js';
import { awardIdOf } from '../domain/achievement-awards.js';
import type { AchievementOverviewData } from '../domain/achievement-overview.js';
import { ownAward, toBadgeData } from '../domain/achievement-overview.js';
import { BADGES, readCatalog } from '../domain/badge-catalog.js';
import type { AchievementReader, AchievementStore } from './achievement-store.js';
import { resolvedSeats } from './resolved-seats.js';

/** Own title and badges from one snapshot; it never awards anything. */
export function getAchievementOverview(
  store: AchievementStore,
  identity: VerifiedIdentity,
  now: Date,
  parse: () => ParsedRequest<object>,
): Promise<AchievementOverviewData> {
  const { uid } = identity;
  return store.read(async (reader) => {
    const { publicProfile } = await reader.readyAccount(identity);
    const { client } = parse();
    assertClientAccess(await reader.document('app_config/mobile'), client, 'ALLOW_EXISTING');

    const badgeIds = BADGES.map(({ badgeId }) => badgeId);
    const [stored, definitions, awards] = await Promise.all([
      reader.document(`user_statistics/${uid}`),
      reader.byIds('badge_definitions', badgeIds),
      reader.byIds(
        'user_badges',
        badgeIds.map((badgeId) => awardIdOf(uid, badgeId)),
      ),
    ]);
    const statistics = requireStatistics(stored);
    // An earned badge is complete, so its history needs no more reading.
    const isOpen = (badgeId: (typeof badgeIds)[number]) =>
      ownAward(uid, badgeId, awards) === undefined;
    const [bestDuel, winStreak] = await Promise.all([
      isOpen('PRECEDENT') ? bestScore(reader, uid) : 0,
      isOpen('CASE_LAW_STREAK') ? currentWinStreak(reader, uid) : 0,
    ]);
    const tier = requireValue(publicProfile['leagueTier'], isLeagueTier);
    const metrics = new Map<AchievementMetric, number>([
      ['COMPLETED_PRACTICE', requireValue(statistics.practice['completedSessionCount'], isCount)],
      ['DUEL_CORRECT', bestDuel],
      ['RANKED_WIN_STREAK', winStreak],
      ['STUDY_STREAK', visibleStreak(statistics, dayKeyAt(now))],
      ['DISTINCT_CORRECT', statistics.distinctCorrectCount],
      ['LEAGUE_TIER', LEAGUE_TIERS.indexOf(tier)],
    ]);
    return {
      titleProgress: titleProgress(publicProfile['title'], statistics.distinctCorrectCount),
      badges: readCatalog(definitions).map((definition) =>
        toBadgeData(definition, ownAward(uid, definition.badgeId, awards), metrics),
      ),
    };
  });
}

/** The most correct answers in one duel that has a verdict. */
async function bestScore(reader: AchievementReader, uid: string): Promise<number> {
  for (let score = 5; score > 0; score -= 1) {
    const first = await resolvedSeats(reader, uid, score).next();
    if (first.done !== true) {
      return score;
    }
  }
  return 0;
}

const currentWinStreak = async (reader: AchievementReader, uid: string): Promise<number> =>
  winStreakOf(
    (await reader.latestPointEvents(uid, 5)).map(({ id, fields }) => toPointEvent(id, fields)),
  );
