import 'dart:async';

import 'package:flutter/material.dart';

import 'package:karine_app/core/config/istanbul_time.dart';
import 'package:karine_app/features/profile/domain/entities/achievements.dart';
import 'package:karine_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:karine_app/features/profile/presentation/widgets/profile_parts.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/light_feedback.dart';
import 'package:karine_app/shared/widgets/light_surfaces.dart';

SpriteItem _pictureOf(BadgeCode code) => switch (code) {
  BadgeCode.firstFile || BadgeCode.consistentLawyer => SpriteItem.book,
  BadgeCode.precedent => SpriteItem.trophy,
  BadgeCode.caseLawStreak || BadgeCode.lawScholar => SpriteItem.shield,
  BadgeCode.appealPath => SpriteItem.court,
};

String _stateText(AchievementBadge badge) =>
    badge.isEarned ? 'Kazanıldı' : '${badge.progress}/${badge.target}';

/// The six badges; they fail and retry apart from the rest of the profile.
final class BadgeShowcase extends StatelessWidget {
  const BadgeShowcase({
    super.key,
    required this.achievements,
    required this.onRetry,
  });

  final Loadable<Achievements> achievements;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final Loadable(:value, :failure, :isLoading) = achievements;
    if (value == null && (failure == null || isLoading)) {
      return const LightSkeleton(blockHeights: [150, 150, 150]);
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (failure != null) ...[
          LightNotice(
            text: value == null
                ? 'Rozetler yüklenemedi.'
                : 'Rozetler yüklenemedi. '
                      'Gösterilen bilgiler güncel olmayabilir.',
            isError: true,
          ),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: isLoading ? null : onRetry,
              child: const Text('Tekrar dene'),
            ),
          ),
        ],
        if (value != null) _Grid(badges: value.badges),
      ],
    );
  }
}

final class _Grid extends StatelessWidget {
  const _Grid({required this.badges});

  final List<AchievementBadge> badges;

  @override
  Widget build(BuildContext context) {
    final isNarrow = MediaQuery.sizeOf(context).width < 360;
    final columnCount = isNarrow || hasLargeText(context) ? 1 : 2;
    return Column(
      spacing: 10,
      children: [
        for (var first = 0; first < badges.length; first += columnCount)
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: 10,
              children: [
                for (final badge in badges.skip(first).take(columnCount))
                  Expanded(child: _BadgeCard(badge: badge)),
              ],
            ),
          ),
      ],
    );
  }
}

final class _BadgeCard extends StatelessWidget {
  const _BadgeCard({required this.badge});

  final AchievementBadge badge;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final isEarned = badge.isEarned;
    return MergeSemantics(
      child: LightCard(
        color: isEarned ? KarineColors.successSurface : KarineColors.surface,
        onTap: () => unawaited(_showDetails(context, badge)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                ItemPicture(_pictureOf(badge.code), size: 54, muted: !isEarned),
                const Spacer(),
                Icon(
                  isEarned ? Icons.check_circle : Icons.lock_outline,
                  size: 21,
                  semanticLabel: isEarned ? null : 'Kilitli',
                  color: isEarned
                      ? KarineColors.successText
                      : KarineColors.muted,
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(badge.name, style: textTheme.titleMedium),
            const SizedBox(height: 3),
            LightDetail(badge.description),
            const SizedBox(height: 8),
            _BadgeState(badge: badge),
          ],
        ),
      ),
    );
  }
}

/// How far the badge is, as the server calculated it.
final class _BadgeState extends StatelessWidget {
  const _BadgeState({required this.badge});

  final AchievementBadge badge;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(
        _stateText(badge),
        style: Theme.of(context).textTheme.labelMedium
            ?.copyWith(color: badge.isEarned ? KarineColors.successText : null),
      ),
      if (!badge.isEarned) ...[
        const SizedBox(height: 6),
        ExcludeSemantics(
          child: LinearProgressIndicator(
            value: badge.percent / 100,
            minHeight: 5,
            borderRadius: BorderRadius.circular(3),
            color: KarineColors.successText,
            backgroundColor: KarineColors.outline,
          ),
        ),
      ],
    ],
  );
}

/// The details above the same page; nothing can be changed here.
Future<void> _showDetails(BuildContext context, AchievementBadge badge) =>
    showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: KarineColors.surface,
      builder: (context) => SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(18, 22, 18, 18),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: ItemPicture(
                  _pictureOf(badge.code),
                  size: 112,
                  muted: !badge.isEarned,
                ),
              ),
              const SizedBox(height: 12),
              Semantics(
                header: true,
                child: Text(
                  badge.name,
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.headlineMedium,
                ),
              ),
              const SizedBox(height: 6),
              LightDetail(badge.description, textAlign: TextAlign.center),
              const SizedBox(height: 16),
              _BadgeState(badge: badge),
              if (badge.awardedAt case final awardedAt?) ...[
                const SizedBox(height: 4),
                LightDetail(
                  'Kazanılma zamanı: ${istanbulDateTimeText(awardedAt)}',
                ),
              ] else ...[
                const SizedBox(height: 6),
                LightDetail('İlerleme: %${badge.percent}'),
              ],
              const SizedBox(height: 18),
              OutlinedButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('Kapat'),
              ),
            ],
          ),
        ),
      ),
    );
