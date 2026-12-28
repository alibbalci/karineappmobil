import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

/// The honest stand-in of a screen whose own task has not come yet.
final class FeaturePreviewPage extends StatelessWidget {
  const FeaturePreviewPage({
    super.key,
    required this.title,
    this.dark = false,
    this.courseName,
    this.onBack,
    this.action,
  });

  final String title;
  final bool dark;

  /// The preselected course of `/practice`.
  final String? courseName;

  /// Set for a page without the bottom navigation.
  final VoidCallback? onBack;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final color = dark ? KarineColors.linen : KarineColors.onSurface;
    final onBack = this.onBack;
    final page = AnnotatedRegion<SystemUiOverlayStyle>(
      value: dark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
      child: Material(
        color: dark ? KarineColors.darkBase : KarineColors.background,
        child: SafeArea(
          bottom: false,
          child: SingleChildScrollView(
            padding: EdgeInsets.fromLTRB(
              18,
              12,
              18,
              24 + MediaQuery.paddingOf(context).bottom,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (onBack != null)
                  Align(
                    alignment: Alignment.centerLeft,
                    child: IconButton(
                      onPressed: onBack,
                      tooltip: 'Geri',
                      color: color,
                      icon: const Icon(Icons.arrow_back),
                    ),
                  ),
                const SizedBox(height: 12),
                Semantics(
                  header: true,
                  child: Text(
                    title,
                    style: textTheme.headlineMedium?.copyWith(color: color),
                  ),
                ),
                const SizedBox(height: 12),
                if (courseName case final name?) ...[
                  Text(
                    'Seçilen ders: $name',
                    style: textTheme.titleMedium?.copyWith(color: color),
                  ),
                  const SizedBox(height: 8),
                ],
                Text(
                  'Bu bölüm henüz hazırlanıyor.',
                  style: textTheme.bodyLarge?.copyWith(
                    color: dark ? KarineColors.darkMuted : KarineColors.muted,
                  ),
                ),
                if (action case final action?) ...[
                  const SizedBox(height: 28),
                  action,
                ],
              ],
            ),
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
