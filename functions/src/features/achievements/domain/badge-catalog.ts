import type { AchievementMetric } from '../../../core/contract/achievement-events.js';
import { LEAGUE_TIERS } from '../../../core/contract/league-records.js';
import type { RecordsById, StoredFields } from '../../../core/contract/stored-record.js';
import {
  compareUtf8,
  isInteger,
  isText,
  requireThat,
  requireValue,
} from '../../../core/contract/stored-record.js';

export interface BadgeRule {
  readonly badgeId: string;
  readonly name: string;
  readonly description: string;
  readonly criterionType: AchievementMetric;
  readonly threshold: number;
}

/** The six approved badges of PDD-11 9.7, in the order they are shown. */
export const BADGES = [
  {
    badgeId: 'FIRST_FILE',
    name: 'İlk Dosya',
    description: 'İlk bireysel testini tamamla.',
    criterionType: 'COMPLETED_PRACTICE',
    threshold: 1,
  },
  {
    badgeId: 'PRECEDENT',
    name: 'Emsal Karar',
    description: 'Sonuçlanan bir düelloda 5 sorunun 5’ini de doğru cevapla.',
    criterionType: 'DUEL_CORRECT',
    threshold: 5,
  },
  {
    badgeId: 'CASE_LAW_STREAK',
    name: 'İçtihat Serisi',
    description: 'Art arda 5 lig düellosu kazan.',
    criterionType: 'RANKED_WIN_STREAK',
    threshold: 5,
  },
  {
    badgeId: 'CONSISTENT_LAWYER',
    name: 'İstikrarlı Hukukçu',
    description: '7 gün üst üste en az bir soru cevapla.',
    criterionType: 'STUDY_STREAK',
    threshold: 7,
  },
  {
    badgeId: 'LAW_SCHOLAR',
    name: 'Hukuk Kurdu',
    description: '100 farklı soruyu doğru cevapla.',
    criterionType: 'DISTINCT_CORRECT',
    threshold: 100,
  },
  {
    badgeId: 'APPEAL_PATH',
    name: 'Temyiz Yolunda',
    description: 'Yargıtay Ligi’ne yüksel.',
    criterionType: 'LEAGUE_TIER',
    threshold: LEAGUE_TIERS.indexOf('YARGITAY'),
  },
] as const satisfies readonly BadgeRule[];

export type BadgeId = (typeof BADGES)[number]['badgeId'];

export const definitionPath = (badgeId: BadgeId): string => `badge_definitions/${badgeId}`;

/** Every `badge_definitions` document of PDD-04 8.4 by path. */
export function badgeDefinitions<T>(at: T): Record<string, StoredFields> {
  return Object.fromEntries(
    BADGES.map(({ badgeId, ...rule }, index) => [
      definitionPath(badgeId),
      { ...rule, displayOrder: index + 1, isActive: true, updatedAt: at },
    ]),
  );
}

export interface BadgeDefinition extends BadgeRule {
  readonly badgeId: BadgeId;
}

/**
 * The stored catalogue in its display order. The texts come from it; a
 * criterion that differs from the rule we really apply is never shown.
 */
export function readCatalog(stored: RecordsById): readonly BadgeDefinition[] {
  return BADGES.map(({ badgeId, criterionType, threshold }) => {
    const fields = stored.get(badgeId);
    requireThat(fields !== undefined);
    requireThat(fields['criterionType'] === criterionType && fields['threshold'] === threshold);
    return {
      badgeId,
      name: requireValue(fields['name'], isText),
      description: requireValue(fields['description'], isText),
      criterionType,
      threshold,
      displayOrder: requireValue(fields['displayOrder'], isInteger),
    };
  })
    .sort(
      (left, right) =>
        left.displayOrder - right.displayOrder || compareUtf8(left.badgeId, right.badgeId),
    )
    .map(({ displayOrder: _, ...definition }) => definition);
}
