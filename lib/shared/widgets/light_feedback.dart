import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

/// Announces a message above the actions or inside a form.
final class LightNotice extends StatelessWidget {
  const LightNotice({super.key, required this.text, this.isError = false});

  final String text;
  final bool isError;

  @override
  Widget build(BuildContext context) {
    final color = isError ? KarineColors.errorText : KarineColors.muted;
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

/// Fills a screen that has nothing else to show.
final class LightMessage extends StatelessWidget {
  const LightMessage({
    super.key,
    required this.text,
    required this.actionLabel,
    required this.onAction,
    this.secondaryLabel,
    this.onSecondary,
  });

  final String text;
  final String actionLabel;
  final VoidCallback onAction;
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
final class LightSkeleton extends StatelessWidget {
  const LightSkeleton({super.key, this.blockHeights = _question});

  static const _question = [18.0, 4.0, 58.0, 57.0, 57.0, 57.0, 57.0, 57.0];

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
            margin: const EdgeInsets.only(bottom: 10),
            decoration: BoxDecoration(
              color: KarineColors.softSurface,
              borderRadius: BorderRadius.circular(height < 20 ? 8 : 16),
            ),
          ),
      ],
    ),
  );
}

/// The spinner of a button whose request is on its way.
final class LightSpinner extends StatelessWidget {
  const LightSpinner({super.key});

  @override
  Widget build(BuildContext context) => const SizedBox.square(
    dimension: 18,
    child: CircularProgressIndicator(strokeWidth: 2, color: KarineColors.muted),
  );
}

/// Asks before a step that cannot be taken back.
Future<bool> confirmLightStep(
  BuildContext context, {
  required String title,
  required String confirmLabel,
  required String cancelLabel,
}) async =>
    await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        scrollable: true,
        title: Text(title),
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
    ) ??
    false;

/// The end of a list that is loaded page by page. A failure keeps the known
/// part and offers the same step again.
final class LightListEnd extends StatelessWidget {
  const LightListEnd({
    super.key,
    required this.isLoading,
    required this.failureText,
    required this.hasMore,
    required this.onMore,
    required this.onReload,
  });

  final bool isLoading;

  /// Null when the last load succeeded.
  final String? failureText;
  final bool hasMore;
  final VoidCallback onMore;
  final VoidCallback onReload;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      if (failureText case final text?) ...[
        LightNotice(text: text, isError: true),
        TextButton(
          onPressed: isLoading
              ? null
              : hasMore
              ? onMore
              : onReload,
          child: const Text('Tekrar dene'),
        ),
      ] else if (hasMore)
        TextButton(
          onPressed: isLoading ? null : onMore,
          child: Text(isLoading ? 'Yükleniyor…' : 'Daha fazla göster'),
        ),
    ],
  );
}
