import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/theme/karine_theme.dart';

/// Announces a message above the actions or inside a form.
final class DuelNotice extends StatelessWidget {
  const DuelNotice({super.key, required this.text, this.isError = false});

  final String text;
  final bool isError;

  @override
  Widget build(BuildContext context) {
    final color = isError ? KarineColors.peach : KarineColors.darkMuted;
    return Semantics(
      container: true,
      liveRegion: true,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            isError ? Icons.error_outline : Icons.info_outline,
            size: 19,
            color: color,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              style: Theme.of(context).textTheme.bodyMedium
                  ?.copyWith(color: color),
            ),
          ),
        ],
      ),
    );
  }
}

/// Fills a screen or a section that has nothing else to show.
final class DuelMessage extends StatelessWidget {
  const DuelMessage({
    super.key,
    required this.text,
    required this.actionLabel,
    required this.onAction,
    this.secondaryLabel,
    this.onSecondary,
  });

  final String text;
  final String actionLabel;

  /// Null while the action is already running.
  final VoidCallback? onAction;
  final String? secondaryLabel;
  final VoidCallback? onSecondary;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 40),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          container: true,
          liveRegion: true,
          child: Text(
            text,
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.titleMedium,
          ),
        ),
        const SizedBox(height: 18),
        FilledButton(onPressed: onAction, child: Text(actionLabel)),
        if (secondaryLabel case final label?) ...[
          const SizedBox(height: 10),
          OutlinedButton(onPressed: onSecondary, child: Text(label)),
        ],
      ],
    ),
  );
}

/// Empty shapes while the first answer is on its way.
final class DuelSkeleton extends StatelessWidget {
  const DuelSkeleton({super.key, required this.blockHeights});

  final List<double> blockHeights;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    label: 'Yükleniyor',
    liveRegion: true,
    child: Column(
      children: [
        for (final height in blockHeights)
          Container(
            height: height,
            margin: const EdgeInsets.only(bottom: 12),
            decoration: BoxDecoration(
              color: KarineColors.darkSurface,
              borderRadius: BorderRadius.circular(height < 30 ? 8 : 16),
            ),
          ),
      ],
    ),
  );
}

/// The spinner of a button whose request is on its way.
final class DuelSpinner extends StatelessWidget {
  const DuelSpinner({super.key});

  @override
  Widget build(BuildContext context) => const SizedBox.square(
    dimension: 18,
    child: CircularProgressIndicator(
      strokeWidth: 2,
      color: KarineColors.darkMuted,
    ),
  );
}

/// Asks before a step that cannot be taken back.
Future<bool> confirmDuelStep(
  BuildContext context, {
  required String title,
  String? text,
  required String confirmLabel,
  required String cancelLabel,
}) async =>
    await showDialog<bool>(
      context: context,
      builder: (context) => Theme(
        data: KarineTheme.dark,
        child: AlertDialog(
          scrollable: true,
          title: Text(title),
          content: text == null ? null : Text(text),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: Text(cancelLabel),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: Text(confirmLabel),
            ),
          ],
        ),
      ),
    ) ??
    false;
