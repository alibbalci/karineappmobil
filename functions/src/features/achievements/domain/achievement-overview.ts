import type { AchievementMetric } from '../../../core/contract/achievement-events.js';
import type { RecordsById, StoredFields } from '../../../core/contract/stored-record.js';
import {
  isInstant,
  requireThat,
  requireValue,
  toIsoTime,
} from '../../../core/contract/stored-record.js';
import type { TitleProgressData } from '../../../core/contract/title-progress.js';
import { awardIdOf } from './achievement-awards.js';
import type { BadgeDefinition, BadgeId } from './badge-catalog.js';

/** The `data` object of PDD-11 9.7, field by field. */
export interface BadgeData {
  readonly badgeId: BadgeId;
  readonly name: string;
  readonly description: string;
  readonly earned: boolean;
  readonly awardedAt: string | null;
  readonly progressValue: number;
  readonly targetValue: number;
  readonly progressPercent: number;
}

export interface AchievementOverviewData {
  readonly titleProgress: TitleProgressData;
  readonly badges: readonly BadgeData[];
}

/** The own award, or undefined; one of somebody else is an error. */
export function ownAward(
  uid: string,
  badgeId: BadgeId,
  awards: RecordsById,
): StoredFields | undefined {
  const award = awards.get(awardIdOf(uid, badgeId));
  requireThat(award === undefined || (award['userId'] === uid && award['badgeId'] === badgeId));
  return award;
}

/** An earned badge always stays complete, whatever its metric does later. */
export function toBadgeData(
  { badgeId, name, description, criterionType, threshold }: BadgeDefinition,
  award: StoredFields | undefined,
  metrics: ReadonlyMap<AchievementMetric, number>,
): BadgeData {
  const value =
    award === undefined ? Math.min(metrics.get(criterionType) ?? 0, threshold) : threshold;
  return {
    badgeId,
    name,
    description,
    earned: award !== undefined,
    awardedAt: award === undefined ? null : toIsoTime(requireValue(award['awardedAt'], isInstant)),
    progressValue: value,
    targetValue: threshold,
    progressPercent: Math.floor((100 * value) / threshold),
  };
}
