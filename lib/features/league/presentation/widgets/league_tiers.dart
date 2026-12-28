import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

const _minTierWidth = 64.0;

/// The five leagues in their fixed order. It only informs; no other league can
/// be opened.
final class LeagueTiers extends StatefulWidget {
  const LeagueTiers({super.key, required this.current});

  /// Null while the own league is not known.
  final LeagueTier? current;

  @override
  State<LeagueTiers> createState() => _LeagueTiersState();
}

final class _LeagueTiersState extends State<LeagueTiers> {
  final _currentKey = GlobalKey();

  @override
  void initState() {
    super.initState();
    _showCurrent();
  }

  @override
  void didUpdateWidget(LeagueTiers oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.current != widget.current) {
      _showCurrent();
    }
  }

  /// Moves only this strip and never the page around it.
  void _showCurrent() => WidgetsBinding.instance.addPostFrameCallback((_) {
    if (_currentKey.currentContext case final current?) {
      Scrollable.of(current).position
          .ensureVisible(current.findRenderObject()!, alignment: 0.5);
    }
  });

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) => SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          for (final tier in LeagueTier.values)
            ConstrainedBox(
              key: tier == widget.current ? _currentKey : null,
              constraints: BoxConstraints(
                minWidth: math.max(
                  _minTierWidth,
                  constraints.maxWidth / LeagueTier.values.length,
                ),
              ),
              child: _Tier(tier: tier, isCurrent: tier == widget.current),
            ),
        ],
      ),
    ),
  );
}

final class _Tier extends StatelessWidget {
  const _Tier({required this.tier, required this.isCurrent});

  final LeagueTier tier;
  final bool isCurrent;

  @override
  Widget build(BuildContext context) {
    final color = isCurrent ? KarineColors.primary : KarineColors.darkMuted;
    return Semantics(
      container: true,
      label: isCurrent ? '${tier.fullName}, mevcut lig' : tier.fullName,
      excludeSemantics: true,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
        decoration: BoxDecoration(
          color: isCurrent ? KarineColors.linen : null,
          borderRadius: BorderRadius.circular(14),
        ),
        child: Column(
          children: [
            Icon(
              tier == LeagueTier.genelKurul
                  ? Icons.workspace_premium_outlined
                  : Icons.account_balance_outlined,
              size: 22,
              color: color,
            ),
            const SizedBox(height: 4),
            Text(
              tier.shortName.replaceFirst(' ', '\n'),
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.labelMedium
                  ?.copyWith(fontSize: 12, color: color),
            ),
          ],
        ),
      ),
    );
  }
}
