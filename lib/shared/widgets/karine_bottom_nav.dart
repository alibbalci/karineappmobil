import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

/// How far the round center button rises above the bar.
const _raise = 23.0;
const _barHeight = 74.0;

/// The five root tabs of PDD-05 4; [onSelect] gets the tab index.
///
/// The strip beside the raised button is transparent, so the page below may
/// extend behind this widget.
final class KarineBottomNav extends StatelessWidget {
  const KarineBottomNav({
    super.key,
    required this.selectedIndex,
    required this.onSelect,
    this.dark = false,
  });

  final int selectedIndex;
  final ValueChanged<int> onSelect;
  final bool dark;

  static const _tabs = [
    (Icons.home, 'Ana sayfa'),
    (Icons.menu_book, 'Soru çöz'),
    (Icons.gavel, 'Düello'),
    (Icons.emoji_events_outlined, 'Lig'),
    (Icons.person_outline, 'Profil'),
  ];
  static const _center = 2;

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      Positioned.fill(
        top: _raise,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: dark ? KarineColors.darkBase : KarineColors.surface,
            border: Border(
              top: BorderSide(
                color: dark ? KarineColors.darkOutline : KarineColors.outline,
              ),
            ),
          ),
        ),
      ),
      SafeArea(
        top: false,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            for (final (index, (icon, label)) in _tabs.indexed)
              Expanded(
                child: Padding(
                  padding: EdgeInsets.only(top: index == _center ? 0 : _raise),
                  child: _Tab(
                    icon: icon,
                    label: label,
                    isRaised: index == _center,
                    isSelected: index == selectedIndex,
                    dark: dark,
                    onTap: () => onSelect(index),
                  ),
                ),
              ),
          ],
        ),
      ),
    ],
  );
}

final class _Tab extends StatelessWidget {
  const _Tab({
    required this.icon,
    required this.label,
    required this.isRaised,
    required this.isSelected,
    required this.dark,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final bool isRaised;
  final bool isSelected;
  final bool dark;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = switch ((dark, isSelected)) {
      (false, true) => KarineColors.primary,
      (false, false) => KarineColors.muted,
      (true, true) => KarineColors.linen,
      (true, false) => KarineColors.darkMuted,
    };
    // A large text scale puts each word on its own line.
    final isLarge = MediaQuery.textScalerOf(context).scale(10) > 13;
    return Semantics(
      container: true,
      button: true,
      selected: isSelected,
      label: label,
      onTap: onTap,
      excludeSemantics: true,
      child: InkResponse(
        onTap: onTap,
        radius: 44,
        child: ConstrainedBox(
          constraints: BoxConstraints(
            minHeight: isRaised ? _barHeight + _raise : _barHeight,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: isRaised
                ? MainAxisAlignment.end
                : MainAxisAlignment.center,
            children: [
              if (isRaised)
                _RaisedIcon(icon: icon, isSelected: isSelected, dark: dark)
              else
                Container(
                  width: 44,
                  height: 30,
                  decoration: BoxDecoration(
                    color: !isSelected
                        ? null
                        : dark
                        ? KarineColors.darkSoftSurface
                        : KarineColors.selectedSurface,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(icon, size: 24, color: color),
                ),
              const SizedBox(height: 5),
              Padding(
                padding: EdgeInsets.fromLTRB(3, 0, 3, isRaised ? 9 : 0),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    isLarge ? label.replaceFirst(' ', '\n') : label,
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.labelMedium?.copyWith(
                      fontSize: 12,
                      color: color,
                      fontVariations: [
                        FontVariation('wght', isSelected ? 800 : 550),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The round duel button; a copper halo marks it as selected.
final class _RaisedIcon extends StatelessWidget {
  const _RaisedIcon({
    required this.icon,
    required this.isSelected,
    required this.dark,
  });

  final IconData icon;
  final bool isSelected;
  final bool dark;

  @override
  Widget build(BuildContext context) => Container(
    width: 64,
    height: 64,
    decoration: BoxDecoration(
      shape: BoxShape.circle,
      gradient: LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: dark
            ? const [KarineColors.linen, KarineColors.peach]
            : const [KarineColors.heroTop, KarineColors.darkBase],
      ),
      border: Border.all(
        color: dark ? KarineColors.darkBase : KarineColors.surface,
        width: 4,
      ),
      boxShadow: [
        if (isSelected)
          const BoxShadow(color: KarineColors.copper, spreadRadius: 2),
      ],
    ),
    child: Icon(
      icon,
      size: 30,
      color: dark ? KarineColors.primary : KarineColors.linen,
    ),
  );
}
