import 'package:flutter/material.dart';

import 'package:karine_app/features/duel/domain/entities/duel_state.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// How one option looks. Right and wrong only exist in the review.
enum DuelOptionMark {
  none,
  selected('Seçildi'),
  correct('Doğru cevap'),
  wrong('Cevabın');

  const DuelOptionMark([this.label]);

  final String? label;
}

final class DuelOptionCard extends StatelessWidget {
  const DuelOptionCard({
    super.key,
    required this.option,
    required this.mark,
    required this.onSelect,
  });

  final DuelOption option;
  final DuelOptionMark mark;

  /// Null while the question cannot be answered.
  final VoidCallback? onSelect;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final (surface, outline, color) = switch (mark) {
      DuelOptionMark.none => (
        KarineColors.darkSurface,
        KarineColors.darkOutline,
        KarineColors.linen,
      ),
      DuelOptionMark.selected => (
        KarineColors.darkSoftSurface,
        KarineColors.linen,
        KarineColors.linen,
      ),
      DuelOptionMark.correct => (
        KarineColors.successSurface,
        KarineColors.successOutline,
        KarineColors.successText,
      ),
      DuelOptionMark.wrong => (
        KarineColors.errorSurface,
        KarineColors.errorOutline,
        KarineColors.errorText,
      ),
    };
    final isMarked = mark != DuelOptionMark.none;
    return Semantics(
      container: true,
      button: onSelect != null,
      enabled: onSelect != null,
      selected: mark == DuelOptionMark.selected,
      label: [option.key.letter, option.text, ?mark.label].join(', '),
      onTap: onSelect,
      excludeSemantics: true,
      child: Material(
        color: surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: outline, width: isMarked ? 2 : 1),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onSelect,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 57),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 9),
              child: Row(
                children: [
                  _Letter(option.key.letter, mark: mark, color: color),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          option.text,
                          style: textTheme.bodyLarge?.copyWith(
                            fontSize: 15,
                            height: 1.35,
                            color: color,
                            fontVariations: const [FontVariation('wght', 550)],
                          ),
                        ),
                        if (mark.label case final label?
                            when mark != DuelOptionMark.selected)
                          Text(
                            label,
                            style: textTheme.labelMedium?.copyWith(
                              fontSize: 13,
                              color: color,
                            ),
                          ),
                      ],
                    ),
                  ),
                  if (isMarked) ...[
                    const SizedBox(width: 8),
                    Icon(
                      switch (mark) {
                        DuelOptionMark.wrong => Icons.close,
                        DuelOptionMark.correct => Icons.check,
                        _ => Icons.lock_outline,
                      },
                      size: 20,
                      color: color,
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

final class _Letter extends StatelessWidget {
  const _Letter(this.letter, {required this.mark, required this.color});

  final String letter;
  final DuelOptionMark mark;

  /// The text color of the card.
  final Color color;

  @override
  Widget build(BuildContext context) {
    final (surface, text) = switch (mark) {
      DuelOptionMark.none => (KarineColors.darkSoftSurface, color),
      DuelOptionMark.selected => (KarineColors.linen, KarineColors.primary),
      DuelOptionMark.correct ||
      DuelOptionMark.wrong => (color, KarineColors.surface),
    };
    return Container(
      width: 34,
      height: 34,
      padding: const EdgeInsets.all(4),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: surface,
        borderRadius: BorderRadius.circular(11),
      ),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Text(
          letter,
          style: Theme.of(context).textTheme.labelLarge?.copyWith(color: text),
        ),
      ),
    );
  }
}
