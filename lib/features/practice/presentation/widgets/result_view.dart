import 'package:flutter/material.dart';

import 'package:karine_app/features/practice/domain/entities/practice_review.dart';
import 'package:karine_app/features/practice/domain/entities/practice_session.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// The recap card and the list of all positions of a finished session.
final class ResultView extends StatelessWidget {
  const ResultView({
    super.key,
    required this.courseName,
    required this.review,
    required this.onOpenAnswer,
  });

  /// Null when the course is no longer listed.
  final String? courseName;
  final PracticeReview review;
  final ValueChanged<int> onOpenAnswer;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      _Recap(courseName: courseName, item: review.item),
      const SizedBox(height: 22),
      Semantics(
        header: true,
        child: Text(
          'Soru dökümü',
          style: Theme.of(context).textTheme.titleMedium?.copyWith(
            fontSize: 19,
            fontVariations: const [FontVariation('wght', 800)],
          ),
        ),
      ),
      const SizedBox(height: 10),
      for (var index = 0; index < review.item.summary.actualCount; index++) ...[
        _AnswerRow(
          questionIndex: index,
          answer: review.answerAt(index),
          isExcluded: review.item.summary.excludedIndexes.contains(index),
          onOpen: () => onOpenAnswer(index),
        ),
        const SizedBox(height: 8),
      ],
    ],
  );
}

final class _Recap extends StatelessWidget {
  const _Recap({required this.courseName, required this.item});

  final String? courseName;
  final PracticeHistoryItem item;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final summary = item.summary;
    final counts = summary.counts;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 20),
      decoration: BoxDecoration(
        color: KarineColors.softSurface,
        borderRadius: BorderRadius.circular(23),
      ),
      child: Column(
        children: [
          if (summary.status == PracticeStatus.completed) ...[
            _Ring(correct: counts.correct, evaluated: summary.evaluatedCount),
            const SizedBox(height: 14),
          ],
          Semantics(
            header: true,
            child: Text(
              switch (summary.status) {
                PracticeStatus.completed => 'Oturum tamamlandı',
                PracticeStatus.cancelled => 'Oturum iptal edildi',
                _ => 'Oturum tamamlanmadı',
              },
              textAlign: TextAlign.center,
              style: textTheme.headlineMedium?.copyWith(
                fontSize: 23,
                letterSpacing: -0.8,
              ),
            ),
          ),
          const SizedBox(height: 6),
          for (final line in _details())
            Padding(
              padding: const EdgeInsets.only(top: 2),
              child: Text(
                line,
                textAlign: TextAlign.center,
                style: textTheme.bodyMedium?.copyWith(
                  color: KarineColors.muted,
                ),
              ),
            ),
          if (summary.status != PracticeStatus.cancelled) ...[
            const SizedBox(height: 14),
            Wrap(
              alignment: WrapAlignment.center,
              spacing: 18,
              runSpacing: 8,
              children: [
                _ResultLabel(AnswerResult.correct, '${counts.correct} doğru'),
                _ResultLabel(AnswerResult.wrong, '${counts.wrong} yanlış'),
                _ResultLabel(AnswerResult.blank, '${counts.blank} boş'),
              ],
            ),
          ],
        ],
      ),
    );
  }

  List<String> _details() {
    final summary = item.summary;
    final excludedCount = summary.excludedIndexes.length;
    return [
      ?courseName,
      if (item.accuracyPercent case final percent?) '%$percent başarı',
      if (summary.status == PracticeStatus.abandoned)
        '${summary.actualCount} sorudan ${summary.counts.answered} '
            'soru cevaplandı',
      ?switch (summary.cancellationReason) {
        CancellationReason.contentWithdrawn =>
          'Sorular geri çekildiği için bu oturum değerlendirilmedi.',
        CancellationReason.accountSuspended =>
          'Hesap askıya alındığı için bu oturum değerlendirilmedi.',
        null => null,
      },
      if (excludedCount > 0) '$excludedCount soru değerlendirme dışı',
    ];
  }
}

final class _Ring extends StatelessWidget {
  const _Ring({required this.correct, required this.evaluated});

  final int correct;
  final int evaluated;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    label: '$evaluated sorudan $correct doğru',
    excludeSemantics: true,
    child: SizedBox.square(
      dimension: 112,
      child: Stack(
        fit: StackFit.expand,
        children: [
          CircularProgressIndicator(
            value: correct / evaluated,
            strokeWidth: 9,
            strokeAlign: BorderSide.strokeAlignInside,
            color: KarineColors.primary,
            backgroundColor: KarineColors.successSurface,
          ),
          Padding(
            padding: const EdgeInsets.all(9),
            child: DecoratedBox(
              decoration: const BoxDecoration(
                shape: BoxShape.circle,
                color: KarineColors.surface,
              ),
              child: Center(
                child: Padding(
                  padding: const EdgeInsets.all(8),
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(
                      '$correct/$evaluated',
                      style: Theme.of(context).textTheme.headlineMedium
                          ?.copyWith(fontSize: 26),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    ),
  );
}

final class _AnswerRow extends StatelessWidget {
  const _AnswerRow({
    required this.questionIndex,
    required this.answer,
    required this.isExcluded,
    required this.onOpen,
  });

  final int questionIndex;
  final ReviewedAnswer? answer;
  final bool isExcluded;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final result = switch (answer) {
      AvailableAnswer(:final lockedAnswer) => lockedAnswer.result,
      _ => null,
    };
    return Semantics(
      container: true,
      button: result != null,
      child: Material(
        color: KarineColors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: KarineColors.outline),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: result == null ? null : onOpen,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 53),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              child: Row(
                children: [
                  Expanded(
                    child: Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 12,
                      runSpacing: 4,
                      children: [
                        Text(
                          '${questionIndex + 1}. soru',
                          style: textTheme.labelMedium,
                        ),
                        if (result != null)
                          _ResultLabel(result, switch (result) {
                            AnswerResult.correct => 'Doğru',
                            AnswerResult.wrong => 'Yanlış',
                            AnswerResult.blank => 'Boş',
                          })
                        else
                          Text(
                            isExcluded || answer is WithdrawnAnswer
                                ? 'İçerik geri çekildi'
                                : 'Cevaplanmadı',
                            style: textTheme.bodyMedium?.copyWith(
                              color: KarineColors.muted,
                            ),
                          ),
                      ],
                    ),
                  ),
                  if (result != null) ...[
                    const SizedBox(width: 8),
                    const Icon(
                      Icons.chevron_right,
                      size: 20,
                      color: KarineColors.primary,
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

final class _ResultLabel extends StatelessWidget {
  const _ResultLabel(this.result, this.text);

  final AnswerResult result;
  final String text;

  @override
  Widget build(BuildContext context) {
    final (icon, color) = switch (result) {
      AnswerResult.correct => (Icons.check, KarineColors.successText),
      AnswerResult.wrong => (Icons.close, KarineColors.errorText),
      AnswerResult.blank => (Icons.remove, KarineColors.muted),
    };
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 18, color: color),
        const SizedBox(width: 5),
        Flexible(
          child: Text(
            text,
            style: Theme.of(context).textTheme.labelMedium
                ?.copyWith(color: color),
          ),
        ),
      ],
    );
  }
}
