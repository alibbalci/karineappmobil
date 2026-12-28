import 'package:flutter/material.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// The safe Turkish text of a failure; it never carries server details.
String practiceFailureText(AppFailure failure) => switch (failure.code) {
  AppErrorCode.networkUnavailable ||
  AppErrorCode.timeout => 'Devam etmek için internete bağlan.',
  AppErrorCode.noEligibleQuestions =>
    'Bu kapsamda henüz çözülebilecek soru yok.',
  AppErrorCode.activePracticeExists => 'Devam eden bir oturumun var.',
  AppErrorCode.contentWithdrawn =>
    'Bu soru değerlendirme dışı bırakıldı. Güncel oturumu yenile.',
  AppErrorCode.accessDenied ||
  AppErrorCode.resourceNotFound => 'Bu içeriğe artık ulaşılamıyor.',
  AppErrorCode.rateLimited =>
    'Kısa sürede çok fazla deneme yapıldı. Biraz sonra tekrar dene.',
  _ => 'İşlem tamamlanamadı. Lütfen tekrar dene.',
};

/// Announces a message above the actions or inside a form.
final class PracticeNotice extends StatelessWidget {
  const PracticeNotice({super.key, required this.text, this.isError = false});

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
final class PracticeMessage extends StatelessWidget {
  const PracticeMessage({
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
final class PracticeSkeleton extends StatelessWidget {
  const PracticeSkeleton({super.key, this.blockHeights = _question});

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
final class PracticeSpinner extends StatelessWidget {
  const PracticeSpinner({super.key});

  @override
  Widget build(BuildContext context) => const SizedBox.square(
    dimension: 18,
    child: CircularProgressIndicator(strokeWidth: 2, color: KarineColors.muted),
  );
}
