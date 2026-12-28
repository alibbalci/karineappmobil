import 'package:flutter/material.dart';

import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// Chooses the opponent's origin; it starts nothing.
final class DuelModes extends StatelessWidget {
  const DuelModes({super.key, required this.selected, required this.onSelect});

  final DuelType selected;

  /// Null while a request of the shown form is running.
  final ValueChanged<DuelType>? onSelect;

  @override
  Widget build(BuildContext context) => IntrinsicHeight(
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (index, (type, label)) in const [
          (DuelType.friendly, 'Arkadaşını davet et'),
          (DuelType.ranked, 'Ligden rakip'),
        ].indexed) ...[
          if (index > 0) const SizedBox(width: 8),
          Expanded(child: _segment(context, type, label)),
        ],
      ],
    ),
  );

  Widget _segment(BuildContext context, DuelType type, String label) {
    final isSelected = type == selected;
    final onSelect = this.onSelect;
    return Semantics(
      container: true,
      inMutuallyExclusiveGroup: true,
      button: true,
      selected: isSelected,
      child: Material(
        color: isSelected ? KarineColors.linen : Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(13),
          side: BorderSide(
            color: isSelected ? KarineColors.linen : KarineColors.darkOutline,
          ),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onSelect == null ? null : () => onSelect(type),
          child: Container(
            constraints: const BoxConstraints(minHeight: 48),
            padding: const EdgeInsets.all(8),
            alignment: Alignment.center,
            child: Text(
              label,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.labelMedium?.copyWith(
                color: isSelected ? KarineColors.primary : KarineColors.linen,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
