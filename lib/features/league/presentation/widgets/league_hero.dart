import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/features/league/domain/entities/league.dart';
import 'package:karine_app/features/league/presentation/widgets/league_texts.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

const _courtSize = 112.0;

/// The own league of this week. Rank and points stay out while they are not
/// known.
final class LeagueHero extends StatelessWidget {
  const LeagueHero({
    super.key,
    required this.tier,
    required this.season,
    required this.remaining,
    required this.standing,
  });

  final LeagueTier? tier;
  final LeagueSeason season;

  /// The rest of the week in words.
  final String remaining;
  final LeagueStanding? standing;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    // Large text needs the full width, so the court is left out.
    final isLarge = MediaQuery.textScalerOf(context).scale(10) > 13;
    final muted = textTheme.bodyMedium?.copyWith(color: KarineColors.darkMuted);
    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(23),
        border: Border.all(color: KarineColors.darkOutline),
        gradient: const RadialGradient(
          center: Alignment(0.7, -0.5),
          radius: 1.5,
          colors: [
            KarineColors.heroTop,
            KarineColors.heroMiddle,
            KarineColors.heroBottom,
          ],
          stops: [0, 0.5, 1],
        ),
      ),
      padding: const EdgeInsets.all(16),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (tier case final tier?) ...[
                  _LevelBadge('${tier.level}. kademe'),
                  const SizedBox(height: 10),
                  Semantics(
                    header: true,
                    child: Text(
                      tier.fullName,
                      style: textTheme.headlineMedium?.copyWith(fontSize: 26),
                    ),
                  ),
                  const SizedBox(height: 6),
                ],
                if (standing case final standing?) ...[
                  Text(
                    '${standing.ownRank}. sıra · ${standing.lp} LP',
                    style: textTheme.titleMedium,
                  ),
                  const SizedBox(height: 6),
                ],
                Text(remaining, style: muted),
                Text(seasonDatesText(season), style: muted),
              ],
            ),
          ),
          if (!isLarge) const _Court(),
        ],
      ),
    );
  }
}

final class _LevelBadge extends StatelessWidget {
  const _LevelBadge(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
    decoration: BoxDecoration(
      color: KarineColors.linen,
      borderRadius: BorderRadius.circular(20),
    ),
    child: Text(
      text,
      style: Theme.of(context).textTheme.labelMedium
          ?.copyWith(fontSize: 13, color: KarineColors.primary),
    ),
  );
}

/// The upper right quarter of the item sprite.
final class _Court extends StatelessWidget {
  const _Court();

  @override
  Widget build(BuildContext context) => Transform.rotate(
    angle: 4 * math.pi / 180,
    child: SizedBox.square(
      dimension: _courtSize,
      child: ClipRect(
        child: OverflowBox(
          alignment: Alignment.topRight,
          maxWidth: _courtSize * 2,
          maxHeight: _courtSize * 2,
          child: Image.asset(
            'assets/art/items-sprite.png',
            width: _courtSize * 2,
            height: _courtSize * 2,
            excludeFromSemantics: true,
          ),
        ),
      ),
    ),
  );
}
