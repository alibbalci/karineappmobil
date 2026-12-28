import 'package:flutter/material.dart';

import 'package:karine_app/features/practice/domain/entities/practice_session.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// How one option looks. Only a locked answer can be right or wrong.
enum OptionMark {
  none,
  selected('Seçildi'),
  correct('Doğru cevap'),
  wrong('Cevabın');

  const OptionMark([this.label]);

  final String? label;
}

final class OptionCard extends StatelessWidget {
  const OptionCard({
    super.key,
    required this.option,
    required this.mark,
    required this.onSelect,
  });

  final PracticeOption option;
  final OptionMark mark;

  /// Null when the question can no longer be answered.
  final VoidCallback? onSelect;

  @override
  Widget build(BuildContext context) {
    final colors = _colors(mark);
    final isSelected = mark == OptionMark.selected;
    // A large text scale puts the mark below the option.
    final isLarge = MediaQuery.textScalerOf(context).scale(10) > 13;
    final borderRadius = BorderRadius.circular(16);
    final label = _MarkLabel(mark: mark, color: colors.text);
    return Semantics(
      container: true,
      button: onSelect != null,
      inMutuallyExclusiveGroup: true,
      selected: isSelected,
      label: [option.key.letter, option.text, ?mark.label].join(', '),
      onTap: onSelect,
      excludeSemantics: true,
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: borderRadius,
          boxShadow: [
            if (isSelected) ...const [
              BoxShadow(color: KarineColors.primary, spreadRadius: 3),
              BoxShadow(color: KarineColors.background, spreadRadius: 2),
            ],
          ],
        ),
        child: Material(
          color: colors.surface,
          shape: RoundedRectangleBorder(
            borderRadius: borderRadius,
            side: BorderSide(color: colors.outline, width: isSelected ? 2 : 1),
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onSelect,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 57),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 11,
                  vertical: 9,
                ),
                child: Row(
                  children: [
                    _Letter(option.key.letter, colors: colors),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            option.text,
                            style: Theme.of(context).textTheme.bodyLarge
                                ?.copyWith(
                                  fontSize: 15,
                                  height: 1.35,
                                  color: colors.text,
                                  fontVariations: const [
                                    FontVariation('wght', 550),
                                  ],
                                ),
                          ),
                          if (isLarge && mark != OptionMark.none) label,
                        ],
                      ),
                    ),
                    if (!isLarge && mark != OptionMark.none) ...[
                      const SizedBox(width: 8),
                      label,
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  static _OptionColors _colors(OptionMark mark) => switch (mark) {
    OptionMark.none => (
      surface: KarineColors.surface,
      outline: KarineColors.outline,
      text: KarineColors.onSurface,
      letterSurface: KarineColors.letterSurface,
      letterText: KarineColors.letterText,
    ),
    OptionMark.selected => (
      surface: KarineColors.selectedSurface,
      outline: KarineColors.primary,
      text: KarineColors.onSurface,
      letterSurface: KarineColors.primary,
      letterText: KarineColors.surface,
    ),
    OptionMark.correct => (
      surface: KarineColors.successSurface,
      outline: KarineColors.successOutline,
      text: KarineColors.successText,
      letterSurface: KarineColors.successText,
      letterText: KarineColors.surface,
    ),
    OptionMark.wrong => (
      surface: KarineColors.errorSurface,
      outline: KarineColors.errorOutline,
      text: KarineColors.errorText,
      letterSurface: KarineColors.errorText,
      letterText: KarineColors.surface,
    ),
  };
}

typedef _OptionColors = ({
  Color surface,
  Color outline,
  Color text,
  Color letterSurface,
  Color letterText,
});

final class _Letter extends StatelessWidget {
  const _Letter(this.letter, {required this.colors});

  final String letter;
  final _OptionColors colors;

  @override
  Widget build(BuildContext context) => Container(
    width: 34,
    height: 34,
    padding: const EdgeInsets.all(4),
    alignment: Alignment.center,
    decoration: BoxDecoration(
      color: colors.letterSurface,
      borderRadius: BorderRadius.circular(11),
    ),
    child: FittedBox(
      fit: BoxFit.scaleDown,
      child: Text(
        letter,
        style: Theme.of(context).textTheme.labelLarge
            ?.copyWith(color: colors.letterText),
      ),
    ),
  );
}

/// The tick alone means a choice; right and wrong are also written out.
final class _MarkLabel extends StatelessWidget {
  const _MarkLabel({required this.mark, required this.color});

  final OptionMark mark;
  final Color color;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Icon(
        mark == OptionMark.wrong ? Icons.close : Icons.check,
        size: 20,
        color: color,
      ),
      if (mark != OptionMark.selected) ...[
        const SizedBox(width: 4),
        Flexible(
          child: Text(
            mark.label!,
            style: Theme.of(context).textTheme.labelMedium
                ?.copyWith(fontSize: 13, color: color),
          ),
        ),
      ],
    ],
  );
}
