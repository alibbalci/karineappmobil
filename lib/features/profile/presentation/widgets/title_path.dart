import 'package:flutter/material.dart';

import 'package:karine_app/core/config/player_title.dart';
import 'package:karine_app/features/profile/domain/entities/profile_overview.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/light_surfaces.dart';

/// The four titles with the way to the next one.
final class TitlePath extends StatelessWidget {
  const TitlePath({super.key, required this.progress});

  final TitleProgress progress;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final TitleProgress(:current, :distinctCorrect, :next, :remaining) =
        progress;
    return LightCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final title in PlayerTitle.values)
            _Step(title: title, current: current),
          const SizedBox(height: 10),
          if (next == null)
            Text(
              'En yüksek uygulama içi unvana ulaştın',
              style: textTheme.labelMedium,
            )
          else ...[
            Text(
              '$distinctCorrect/${next.threshold} farklı doğru · '
              '$remaining kaldı',
              style: textTheme.labelMedium,
            ),
            const SizedBox(height: 8),
            ExcludeSemantics(
              child: LinearProgressIndicator(
                value: (distinctCorrect / next.threshold).clamp(0, 1),
                minHeight: 7,
                borderRadius: BorderRadius.circular(4),
                color: KarineColors.successText,
                backgroundColor: KarineColors.outline,
              ),
            ),
          ],
          const SizedBox(height: 10),
          const LightDetail('Uygulama içi öğrenme unvanı'),
        ],
      ),
    );
  }
}

final class _Step extends StatelessWidget {
  const _Step({required this.title, required this.current});

  final PlayerTitle title;
  final PlayerTitle current;

  @override
  Widget build(BuildContext context) {
    final isCurrent = title == current;
    final (icon, color, state) = isCurrent
        ? (Icons.star_rounded, KarineColors.bronze, 'Şu anki unvanın')
        : title.index < current.index
        ? (Icons.check_circle, KarineColors.successText, 'Kazanıldı')
        : (Icons.lock_outline, KarineColors.muted, 'Kilitli');
    return Semantics(
      container: true,
      label: '${title.text}, $state',
      excludeSemantics: true,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
        decoration: BoxDecoration(
          color: isCurrent ? KarineColors.selectedSurface : null,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          children: [
            Icon(icon, size: 21, color: color),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                title.text,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  color: title.index > current.index
                      ? KarineColors.muted
                      : null,
                ),
              ),
            ),
            const SizedBox(width: 8),
            LightDetail('${title.threshold}'),
          ],
        ),
      ),
    );
  }
}
