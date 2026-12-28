import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/theme/karine_theme.dart';

/// The dark frame of all duel and league pages. Its theme also reaches the
/// dialogs that open from [builder]'s context.
final class DarkFrame extends StatelessWidget {
  const DarkFrame({
    super.key,
    required this.title,
    required this.builder,
    this.subtitle,
    this.trailing,
    this.onBack,
    this.onRefresh,
    this.footer,
    this.scrollController,
  });

  final String title;
  final String? subtitle;
  final Widget? trailing;
  final WidgetBuilder builder;

  /// Null for the page that the bottom navigation opens.
  final VoidCallback? onBack;
  final Future<void> Function()? onRefresh;

  /// Stays below the body, so it never covers content.
  final WidgetBuilder? footer;
  final ScrollController? scrollController;

  @override
  Widget build(BuildContext context) {
    final onBack = this.onBack;
    final page = Theme(
      data: KarineTheme.dark,
      child: AnnotatedRegion<SystemUiOverlayStyle>(
        value: SystemUiOverlayStyle.light,
        child: Material(
          color: KarineColors.darkBase,
          child: DecoratedBox(
            decoration: const BoxDecoration(
              gradient: RadialGradient(
                center: Alignment(0, -0.7),
                radius: 1.45,
                colors: [
                  KarineColors.launchGlow,
                  KarineColors.primary,
                  KarineColors.darkBase,
                ],
                stops: [0, 0.55, 1],
              ),
            ),
            child: Builder(builder: _content),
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

  Widget _content(BuildContext context) {
    final margin = MediaQuery.sizeOf(context).width < 360 ? 16.0 : 18.0;
    final bottom = MediaQuery.paddingOf(context).bottom;
    final footer = this.footer;
    // Large text needs the whole height, so the footer scrolls along.
    final isPinned = MediaQuery.textScalerOf(context).scale(10) <= 13;
    // The raised button of the navigation must never cover a page's action, so
    // a tab page scrolls above it and not behind it.
    final hasNavigation = onBack == null;
    final onRefresh = this.onRefresh;
    final body = SingleChildScrollView(
      controller: scrollController,
      physics: onRefresh == null ? null : const AlwaysScrollableScrollPhysics(),
      padding: EdgeInsets.fromLTRB(
        margin,
        8,
        margin,
        footer == null || !isPinned ? 20 + (hasNavigation ? 0 : bottom) : 16,
      ),
      child: footer == null || isPinned
          ? builder(context)
          : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                builder(context),
                const SizedBox(height: 20),
                footer(context),
              ],
            ),
    );
    return SafeArea(
      bottom: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _AppBar(
            title: title,
            subtitle: subtitle,
            trailing: trailing,
            margin: margin,
            onBack: onBack,
          ),
          Expanded(
            child: onRefresh == null
                ? body
                : RefreshIndicator(onRefresh: onRefresh, child: body),
          ),
          if (footer != null && isPinned)
            Padding(
              padding: EdgeInsets.fromLTRB(margin, 10, margin, 10 + bottom),
              child: footer(context),
            ),
          if (hasNavigation) SizedBox(height: bottom),
        ],
      ),
    );
  }
}

final class _AppBar extends StatelessWidget {
  const _AppBar({
    required this.title,
    required this.subtitle,
    required this.trailing,
    required this.margin,
    required this.onBack,
  });

  final String title;
  final String? subtitle;
  final Widget? trailing;
  final double margin;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return ConstrainedBox(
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
                  backgroundColor: KarineColors.darkSurface,
                  foregroundColor: KarineColors.linen,
                  side: const BorderSide(color: KarineColors.darkOutline),
                ),
                icon: const Icon(Icons.arrow_back, size: 22),
              ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 8),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Semantics(
                      header: true,
                      child: Text(
                        title,
                        textAlign: TextAlign.center,
                        style: textTheme.titleMedium,
                      ),
                    ),
                    if (subtitle case final subtitle?)
                      Text(
                        subtitle,
                        textAlign: TextAlign.center,
                        style: textTheme.bodyMedium?.copyWith(
                          fontSize: 13,
                          color: KarineColors.darkMuted,
                        ),
                      ),
                  ],
                ),
              ),
            ),
            ConstrainedBox(
              constraints: const BoxConstraints(minWidth: 48),
              child: Align(
                alignment: Alignment.centerRight,
                widthFactor: 1,
                child:
                    trailing ??
                    SvgPicture.asset(
                      'assets/brand/mark-small-dark.svg',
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
}
