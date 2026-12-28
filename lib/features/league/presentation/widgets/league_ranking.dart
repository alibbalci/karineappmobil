import 'package:flutter/material.dart';

import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/features/league/domain/entities/league.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/dark_surfaces.dart';

const _promotedCount = 3;
const _demotedCount = 2;

/// The real members of the own group in the order of the server.
final class LeagueRanking extends StatelessWidget {
  const LeagueRanking({super.key, required this.tier, required this.rows});

  final LeagueTier tier;
  final List<LeagueRow> rows;

  @override
  Widget build(BuildContext context) {
    final isChanging = rows.length >= minChangingGroupSize;
    final hasPromotion = isChanging && tier != LeagueTier.genelKurul;
    final hasDemotion = isChanging && tier != LeagueTier.sulh;
    return DarkCard(
      padding: EdgeInsets.zero,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final row in rows) ...[
            if (hasDemotion && row.rank == rows.length - _demotedCount + 1)
              const _Line(
                icon: Icons.arrow_downward,
                text: 'Düşme hattı · Son $_demotedCount',
              )
            else if (row.rank > 1 &&
                !(hasPromotion && row.rank == _promotedCount + 1))
              const Divider(height: 1, color: KarineColors.darkOutline),
            _Member(row: row),
            if (hasPromotion && row.rank == _promotedCount)
              const _Line(
                icon: Icons.arrow_upward,
                text: 'Terfi hattı · İlk $_promotedCount (LP > 0)',
              ),
          ],
        ],
      ),
    );
  }
}

final class _Line extends StatelessWidget {
  const _Line({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => Container(
    color: KarineColors.darkSoftSurface,
    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
    child: Row(
      children: [
        Icon(icon, size: 16, color: KarineColors.peach),
        const SizedBox(width: 6),
        Expanded(
          child: Text(
            text,
            style: Theme.of(context).textTheme.labelMedium
                ?.copyWith(fontSize: 13),
          ),
        ),
      ],
    ),
  );
}

final class _Member extends StatelessWidget {
  const _Member({required this.row});

  final LeagueRow row;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final LeagueRow(:rank, :username, :lp, :wins, :isSelf) = row;
    final color = isSelf ? KarineColors.primary : KarineColors.linen;
    final strong = textTheme.titleMedium?.copyWith(color: color);
    final detail = textTheme.bodyMedium?.copyWith(
      fontSize: 13,
      color: isSelf ? KarineColors.primary : KarineColors.darkMuted,
    );
    return MergeSemantics(
      child: Container(
        color: isSelf ? KarineColors.linen : null,
        constraints: const BoxConstraints(minHeight: 56),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        child: Row(
          children: [
            ConstrainedBox(
              constraints: const BoxConstraints(minWidth: 26),
              child: Text('$rank.', style: strong),
            ),
            DarkAvatar(
              size: 36,
              isOwn: isSelf,
              initial: username.substring(0, 1).toUpperCase(),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(username, style: strong),
                  Text(
                    [if (isSelf) 'Sen', '$wins galibiyet'].join(' · '),
                    style: detail,
                  ),
                ],
              ),
            ),
            const SizedBox(width: 10),
            Text('$lp LP', style: strong),
          ],
        ),
      ),
    );
  }
}
