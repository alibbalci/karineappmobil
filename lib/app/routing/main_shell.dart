import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/karine_bottom_nav.dart';

/// The root locations in tab order; the duel and league areas are dark.
const _tabs = [
  (path: '/home', dark: false),
  (path: '/practice', dark: false),
  (path: '/duel', dark: true),
  (path: '/league', dark: true),
  (path: '/profile', dark: false),
];

/// Keeps the five tabs below every root page.
final class MainShell extends StatelessWidget {
  const MainShell({super.key, required this.path, required this.child});

  /// The path of the current location, without its query.
  final String path;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final index = _tabs.indexWhere((tab) => tab.path == path);
    final dark = _tabs[index].dark;
    return Scaffold(
      backgroundColor: dark ? KarineColors.darkBase : KarineColors.background,
      // The page scrolls behind the raised center button.
      extendBody: true,
      body: child,
      bottomNavigationBar: KarineBottomNav(
        selectedIndex: index,
        dark: dark,
        onSelect: (selected) => context.go(_tabs[selected].path),
      ),
    );
  }
}
