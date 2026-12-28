import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

/// The app bar, the scrolling body and the fixed actions of all practice
/// screens. The system back gesture does the same as [onBack].
final class PracticeFrame extends StatelessWidget {
  const PracticeFrame({
    super.key,
    required this.title,
    required this.onBack,
    required this.child,
    this.footer,
    this.scrollController,
  });

  final String title;
  final VoidCallback onBack;
  final Widget child;

  /// Stays below the body, so it never covers content.
  final Widget? footer;
  final ScrollController? scrollController;

  @override
  Widget build(BuildContext context) {
    final margin = MediaQuery.sizeOf(context).width < 360 ? 16.0 : 18.0;
    final bottom = MediaQuery.paddingOf(context).bottom;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) {
          onBack();
        }
      },
      child: AnnotatedRegion<SystemUiOverlayStyle>(
        value: SystemUiOverlayStyle.dark,
        child: Material(
          color: KarineColors.background,
          child: SafeArea(
            bottom: false,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _AppBar(title: title, margin: margin, onBack: onBack),
                Expanded(
                  child: SingleChildScrollView(
                    controller: scrollController,
                    padding: EdgeInsets.fromLTRB(
                      margin,
                      8,
                      margin,
                      footer == null ? 20 + bottom : 20,
                    ),
                    child: child,
                  ),
                ),
                if (footer case final footer?)
                  Padding(
                    padding: EdgeInsets.fromLTRB(
                      margin,
                      10,
                      margin,
                      10 + bottom,
                    ),
                    child: footer,
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

final class _AppBar extends StatelessWidget {
  const _AppBar({
    required this.title,
    required this.margin,
    required this.onBack,
  });

  final String title;
  final double margin;
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) => ConstrainedBox(
    constraints: const BoxConstraints(minHeight: 72),
    child: Padding(
      padding: EdgeInsets.symmetric(horizontal: margin),
      child: Row(
        children: [
          IconButton(
            onPressed: onBack,
            tooltip: 'Geri',
            style: IconButton.styleFrom(
              minimumSize: const Size.square(48),
              backgroundColor: KarineColors.surface,
              foregroundColor: KarineColors.primary,
              side: const BorderSide(color: KarineColors.outline),
            ),
            icon: const Icon(Icons.arrow_back, size: 22),
          ),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8),
              child: Semantics(
                header: true,
                child: Text(
                  title,
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ),
            ),
          ),
          SizedBox(
            width: 48,
            child: Align(
              alignment: Alignment.centerRight,
              child: SvgPicture.asset(
                'assets/brand/mark-small-light.svg',
                width: 30,
                height: 30,
                excludeFromSemantics: true,
              ),
            ),
          ),
        ],
      ),
    ),
  );
}
