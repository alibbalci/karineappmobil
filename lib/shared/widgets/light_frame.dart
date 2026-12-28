import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

/// The app bar, the scrolling body and the fixed actions of the light pages.
/// The system back gesture does the same as [onBack].
final class LightFrame extends StatelessWidget {
  const LightFrame({
    super.key,
    required this.title,
    required this.onBack,
    required this.child,
    this.trailing,
    this.onRefresh,
    this.footer,
    this.scrollController,
  });

  final String title;

  /// Null for the page that the bottom navigation opens.
  final VoidCallback? onBack;
  final Widget child;

  /// Replaces the small mark in the app bar.
  final Widget? trailing;
  final Future<void> Function()? onRefresh;

  /// Stays below the body, so it never covers content.
  final Widget? footer;
  final ScrollController? scrollController;

  @override
  Widget build(BuildContext context) {
    final margin = MediaQuery.sizeOf(context).width < 360 ? 16.0 : 18.0;
    final bottom = MediaQuery.paddingOf(context).bottom;
    final onBack = this.onBack;
    final onRefresh = this.onRefresh;
    // The raised button of the navigation must never cover a page's action,
    // so a tab page scrolls above it and not behind it.
    final hasNavigation = onBack == null;
    final body = SingleChildScrollView(
      controller: scrollController,
      physics: onRefresh == null ? null : const AlwaysScrollableScrollPhysics(),
      padding: EdgeInsets.fromLTRB(
        margin,
        8,
        margin,
        footer == null && !hasNavigation ? 20 + bottom : 20,
      ),
      child: child,
    );
    final page = AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Material(
        color: KarineColors.background,
        child: SafeArea(
          bottom: false,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _AppBar(
                title: title,
                trailing: trailing,
                margin: margin,
                onBack: onBack,
              ),
              Expanded(
                child: onRefresh == null
                    ? body
                    : RefreshIndicator(onRefresh: onRefresh, child: body),
              ),
              if (footer case final footer?)
                Padding(
                  padding: EdgeInsets.fromLTRB(margin, 10, margin, 10 + bottom),
                  child: footer,
                ),
              if (hasNavigation) SizedBox(height: bottom),
            ],
          ),
        ),
      ),
    );
    return onBack == null
        ? page
        : PopScope(
            canPop: false,
            onPopInvokedWithResult: (didPop, _) {
              if (!didPop) {
                onBack();
              }
            },
            child: page,
          );
  }
}

final class _AppBar extends StatelessWidget {
  const _AppBar({
    required this.title,
    required this.trailing,
    required this.margin,
    required this.onBack,
  });

  final String title;
  final Widget? trailing;
  final double margin;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) => ConstrainedBox(
    constraints: const BoxConstraints(minHeight: 72),
    child: Padding(
      padding: EdgeInsets.symmetric(horizontal: margin),
      child: Row(
        children: [
          if (onBack == null)
            const SizedBox(width: 48)
          else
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
              child:
                  trailing ??
                  SvgPicture.asset(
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
