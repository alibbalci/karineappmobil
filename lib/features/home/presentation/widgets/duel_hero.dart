import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'package:karine_app/features/home/domain/entities/home_overview.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

const _gavelWidth = 146.0;

/// The dark duel card with the server's league standing (PDD-05 10.2).
final class DuelHero extends StatelessWidget {
  const DuelHero({super.key, required this.leagueCard, required this.onOpen});

  final LeagueCard leagueCard;

  /// Null while the duel lobby cannot be reached.
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final tier = _tierName(leagueCard.leagueTier);
    final invites = leagueCard.incomingInviteCount;
    // Large text needs the full width, so the gavel gets its own line.
    final isLarge = MediaQuery.textScalerOf(context).scale(10) > 13;
    final heading = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (tier != null) ...[
          _TierChip(name: tier),
          const SizedBox(height: 10),
        ],
        Semantics(
          header: true,
          child: Text(
            'Düello',
            style: textTheme.headlineMedium?.copyWith(
              fontSize: 32,
              color: KarineColors.linen,
            ),
          ),
        ),
        const SizedBox(height: 6),
        Text(
          '5 soru · Her soru 30 sn',
          style: textTheme.bodyMedium?.copyWith(color: KarineColors.darkMuted),
        ),
      ],
    );
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(23),
        gradient: const RadialGradient(
          center: Alignment(0.7, -0.5),
          radius: 1.1,
          colors: [
            KarineColors.heroTop,
            KarineColors.heroMiddle,
            KarineColors.heroBottom,
          ],
          stops: [0, 0.52, 1],
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (isLarge) ...[
            heading,
            const Align(alignment: Alignment.centerRight, child: _Gavel()),
          ] else
            Stack(
              children: [
                const Positioned(top: 0, right: 0, child: _Gavel()),
                ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 96),
                  child: Padding(
                    padding: const EdgeInsets.only(right: _gavelWidth + 4),
                    child: heading,
                  ),
                ),
              ],
            ),
          const SizedBox(height: 16),
          _Standing(leagueCard: leagueCard),
          const SizedBox(height: 14),
          FilledButton(
            onPressed: onOpen,
            style: FilledButton.styleFrom(
              backgroundColor: KarineColors.linen,
              foregroundColor: KarineColors.primary,
              disabledBackgroundColor: KarineColors.darkSoftSurface,
              disabledForegroundColor: KarineColors.darkMuted,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            ),
            child: Row(
              children: [
                Icon(
                  Icons.gavel,
                  size: 20,
                  color: onOpen == null ? null : KarineColors.bronze,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    invites > 0
                        ? '$invites tebligat · Düelloya git'
                        : 'Düello lobisine git',
                  ),
                ),
                const SizedBox(width: 8),
                const Icon(Icons.arrow_forward, size: 20),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Rank, LP and zone as the server sent them; nothing is computed here.
final class _Standing extends StatelessWidget {
  const _Standing({required this.leagueCard});

  final LeagueCard leagueCard;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final strong = textTheme.labelMedium?.copyWith(color: KarineColors.linen);
    if (leagueCard.state == LeagueCardState.pendingMembership) {
      return Text('Lig eşleşmen hazırlanıyor.', style: strong);
    }
    return Wrap(
      alignment: WrapAlignment.spaceBetween,
      spacing: 12,
      runSpacing: 4,
      children: [
        Text('${leagueCard.rank}. sıra · ${leagueCard.lp} LP', style: strong),
        if (_zoneText(leagueCard.promotionZone) case final zone?)
          Text(
            zone,
            style: textTheme.bodyMedium?.copyWith(
              color: KarineColors.darkMuted,
            ),
          ),
      ],
    );
  }
}

final class _TierChip extends StatelessWidget {
  const _TierChip({required this.name});

  final String name;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
    decoration: BoxDecoration(
      color: KarineColors.linen.withValues(alpha: 0.12),
      borderRadius: BorderRadius.circular(20),
      border: Border.all(color: KarineColors.linen.withValues(alpha: 0.2)),
    ),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        const Icon(Icons.account_balance, size: 15, color: KarineColors.peach),
        const SizedBox(width: 6),
        Flexible(
          child: Text(
            name,
            style: Theme.of(context).textTheme.labelMedium
                ?.copyWith(fontSize: 12.5, color: KarineColors.linen),
          ),
        ),
      ],
    ),
  );
}

final class _Gavel extends StatelessWidget {
  const _Gavel();

  @override
  Widget build(BuildContext context) => Transform.rotate(
    angle: 5 * math.pi / 180,
    child: Image.asset(
      'assets/art/gavel.png',
      width: _gavelWidth,
      excludeFromSemantics: true,
    ),
  );
}

String? _tierName(LeagueTier? tier) => switch (tier) {
  LeagueTier.sulh => 'Sulh Ligi',
  LeagueTier.asliye => 'Asliye Ligi',
  LeagueTier.istinaf => 'İstinaf Ligi',
  LeagueTier.yargitay => 'Yargıtay Ligi',
  LeagueTier.genelKurul => 'Genel Kurul Ligi',
  null => null,
};

String? _zoneText(PromotionZone? zone) => switch (zone) {
  PromotionZone.inZone => 'Terfi hattındasın',
  PromotionZone.outOfZone => 'Terfi hattının dışındasın',
  PromotionZone.notApplicable => 'Bu dönem terfi hattı yok',
  null => null,
};
