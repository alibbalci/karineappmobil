import 'package:flutter/material.dart';

import 'package:karine_app/features/practice/domain/entities/practice_session.dart';
import 'package:karine_app/features/practice/presentation/widgets/option_card.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// One question with its options and, once locked, its solution.
final class QuestionView extends StatelessWidget {
  const QuestionView({
    super.key,
    required this.courseName,
    required this.summary,
    required this.questionIndex,
    required this.question,
    required this.lockedAnswer,
    this.selected,
    this.onSelect,
  });

  /// Null when the course is no longer listed.
  final String? courseName;
  final PracticeSummary summary;
  final int questionIndex;
  final PracticeQuestion question;
  final LockedAnswer? lockedAnswer;

  /// The local choice of an open question.
  final OptionKey? selected;

  /// Null while the options may not be changed.
  final ValueChanged<OptionKey>? onSelect;

  OptionMark _markOf(OptionKey key) {
    final locked = lockedAnswer;
    if (locked == null) {
      return key == selected ? OptionMark.selected : OptionMark.none;
    }
    if (key == locked.correct) {
      return OptionMark.correct;
    }
    return key == locked.selected ? OptionMark.wrong : OptionMark.none;
  }

  @override
  Widget build(BuildContext context) {
    final onSelect = lockedAnswer == null ? this.onSelect : null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _Position(
          courseName: courseName,
          questionIndex: questionIndex,
          actualCount: summary.actualCount,
        ),
        const SizedBox(height: 10),
        _Steps(summary: summary, questionIndex: questionIndex),
        const SizedBox(height: 20),
        Semantics(
          header: true,
          child: Text(
            question.stem,
            style: Theme.of(context).textTheme.headlineMedium
                ?.copyWith(fontSize: 22, height: 1.33, letterSpacing: -0.6),
          ),
        ),
        const SizedBox(height: 18),
        for (final option in question.options) ...[
          OptionCard(
            option: option,
            mark: _markOf(option.key),
            onSelect: onSelect == null ? null : () => onSelect(option.key),
          ),
          const SizedBox(height: 8),
        ],
        const SizedBox(height: 4),
        if (lockedAnswer case final locked?) ...[
          _Explanation(answer: locked),
          const SizedBox(height: 12),
        ],
        _AiCard(isLocked: lockedAnswer != null),
      ],
    );
  }
}

final class _Position extends StatelessWidget {
  const _Position({
    required this.courseName,
    required this.questionIndex,
    required this.actualCount,
  });

  final String? courseName;
  final int questionIndex;
  final int actualCount;

  @override
  Widget build(BuildContext context) {
    final style = Theme.of(context).textTheme.labelMedium
        ?.copyWith(fontSize: 13);
    final name = courseName ?? 'Soru çöz';
    return Row(
      children: [
        Expanded(
          child: Text(
            _upperCase(name),
            semanticsLabel: name,
            style: style?.copyWith(letterSpacing: 1.2),
          ),
        ),
        const SizedBox(width: 10),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
          decoration: BoxDecoration(
            color: KarineColors.softSurface,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Text(
            '${questionIndex + 1} / $actualCount',
            semanticsLabel: '$actualCount sorudan ${questionIndex + 1}.',
            style: style,
          ),
        ),
      ],
    );
  }

  /// Dart maps i to I, but its Turkish capital is İ.
  static String _upperCase(String text) =>
      text.replaceAll('i', 'İ').toUpperCase();
}

/// One segment for each question; an excluded one is only a thin line.
final class _Steps extends StatelessWidget {
  const _Steps({required this.summary, required this.questionIndex});

  final PracticeSummary summary;
  final int questionIndex;

  @override
  Widget build(BuildContext context) {
    final excluded = summary.excludedIndexes.toList()..sort();
    return Semantics(
      label: [
        for (final index in excluded) '${index + 1}. soru değerlendirme dışı',
      ].join(', '),
      child: SizedBox(
        height: 4,
        child: Row(
          children: [
            for (var index = 0; index < summary.actualCount; index++) ...[
              if (index > 0) const SizedBox(width: 5),
              Expanded(
                child: Container(
                  height: excluded.contains(index) ? 1 : 4,
                  decoration: BoxDecoration(
                    color: excluded.contains(index)
                        ? KarineColors.bronze
                        : index <= questionIndex
                        ? KarineColors.primary
                        : KarineColors.outline,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// The approved explanation, exactly as the server released it.
final class _Explanation extends StatelessWidget {
  const _Explanation({required this.answer});

  final LockedAnswer answer;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final (title, icon, surface, outline, color) = switch (answer.result) {
      AnswerResult.correct => (
        'Doğru cevap',
        Icons.check_circle_outline,
        KarineColors.successSurface,
        KarineColors.successOutline,
        KarineColors.successText,
      ),
      AnswerResult.wrong => (
        'Yanlış cevap',
        Icons.cancel_outlined,
        KarineColors.errorSurface,
        KarineColors.errorOutline,
        KarineColors.errorText,
      ),
      AnswerResult.blank => (
        'Boş bırakıldı',
        Icons.remove_circle_outline,
        KarineColors.softSurface,
        KarineColors.outline,
        KarineColors.onSurface,
      ),
    };
    return Semantics(
      container: true,
      liveRegion: true,
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: surface,
          border: Border.all(color: outline),
          borderRadius: BorderRadius.circular(19),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _IconTitle(icon: icon, title: title, color: color),
            const SizedBox(height: 8),
            Text(
              answer.explanation,
              style: textTheme.bodyLarge?.copyWith(fontSize: 15),
            ),
            for (final source in answer.sources)
              Padding(
                padding: const EdgeInsets.only(top: 10),
                child: Text(
                  'Kaynak: ${source.name} · ${source.version}',
                  style: textTheme.labelMedium?.copyWith(
                    fontSize: 13,
                    color: KarineColors.successText,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// AI explanations have their own task, so this card offers nothing yet.
final class _AiCard extends StatelessWidget {
  const _AiCard({required this.isLocked});

  final bool isLocked;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    child: Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: KarineColors.surface,
        border: Border.all(color: KarineColors.outline),
        borderRadius: BorderRadius.circular(19),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _IconTitle(
            icon: isLocked ? Icons.auto_awesome_outlined : Icons.lock_outline,
            title: 'Yapay zekâya sor',
            color: KarineColors.onSurface,
            iconColor: KarineColors.bronze,
          ),
          const SizedBox(height: 4),
          Text(
            isLocked
                ? 'Yapay zekâ açıklaması henüz kullanılamıyor.'
                : 'Cevabını kilitleyince açılır.',
            style: Theme.of(context).textTheme.bodyMedium
                ?.copyWith(color: KarineColors.muted),
          ),
        ],
      ),
    ),
  );
}

final class _IconTitle extends StatelessWidget {
  const _IconTitle({
    required this.icon,
    required this.title,
    required this.color,
    this.iconColor,
  });

  final IconData icon;
  final String title;
  final Color color;
  final Color? iconColor;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Icon(icon, size: 21, color: iconColor ?? color),
      const SizedBox(width: 8),
      Expanded(
        child: Text(
          title,
          style: Theme.of(context).textTheme.titleMedium
              ?.copyWith(color: color),
        ),
      ),
    ],
  );
}
