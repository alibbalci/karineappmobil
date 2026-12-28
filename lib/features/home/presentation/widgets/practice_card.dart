import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

const _bookSize = 64.0;

/// Opens the individual practice setup; the whole card is one button.
final class PracticeCard extends StatelessWidget {
  const PracticeCard({super.key, required this.onOpen});

  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Semantics(
      container: true,
      button: true,
      enabled: onOpen != null,
      child: Material(
        color: KarineColors.linen,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: const BorderSide(color: KarineColors.outline),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onOpen,
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Row(
              children: [
                const _Book(),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Soru çöz',
                        style: textTheme.titleMedium?.copyWith(
                          fontSize: 19,
                          fontVariations: const [FontVariation('wght', 800)],
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        'Ders ve konu seç',
                        style: textTheme.bodyMedium?.copyWith(
                          color: KarineColors.muted,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                const CircleAvatar(
                  radius: 18,
                  backgroundColor: KarineColors.primary,
                  foregroundColor: KarineColors.linen,
                  child: Icon(Icons.arrow_forward, size: 19),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The upper left quarter of the item sprite.
final class _Book extends StatelessWidget {
  const _Book();

  @override
  Widget build(BuildContext context) => SizedBox.square(
    dimension: _bookSize,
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
