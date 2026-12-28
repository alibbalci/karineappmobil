import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

const _bookSize = 104.0;

/// The dark banner of the setup with the open book.
final class PracticeHero extends StatelessWidget {
  const PracticeHero({super.key, required this.courseName});

  /// Null while no course is selected.
  final String? courseName;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Container(
      constraints: const BoxConstraints(minHeight: 109),
      padding: const EdgeInsets.fromLTRB(18, 4, 8, 4),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topRight,
          end: Alignment.bottomLeft,
          colors: [
            KarineColors.heroTop,
            KarineColors.heroMiddle,
            KarineColors.heroBottom,
          ],
          stops: [0, 0.52, 1],
        ),
        borderRadius: BorderRadius.circular(23),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Soru çöz',
                  style: textTheme.headlineMedium?.copyWith(
                    color: KarineColors.surface,
                  ),
                ),
                const SizedBox(height: 5),
                Text(
                  courseName ?? 'Ders ve konu seç',
                  style: textTheme.bodyMedium?.copyWith(
                    color: KarineColors.darkMuted,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          const _Book(),
        ],
      ),
    );
  }
}

/// The upper left quarter of the item sprite, without its lowest rows: the
/// drawing below reaches into them.
final class _Book extends StatelessWidget {
  const _Book();

  @override
  Widget build(BuildContext context) => SizedBox(
    width: _bookSize,
    height: _bookSize * 0.94,
    child: ClipRect(
      child: OverflowBox(
        alignment: Alignment.topLeft,
        maxWidth: _bookSize * 2,
        maxHeight: _bookSize * 2,
        child: Image.asset(
          'assets/art/items-sprite.png',
          width: _bookSize * 2,
          height: _bookSize * 2,
          excludeFromSemantics: true,
        ),
      ),
    ),
  );
}
