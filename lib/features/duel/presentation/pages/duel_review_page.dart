import 'package:flutter/material.dart';

import 'package:karine_app/features/duel/domain/entities/duel_result.dart';
import 'package:karine_app/features/duel/domain/entities/duel_state.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_result_controller.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_feedback.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_frame.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_option_card.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_question_card.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_result_loader.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_surfaces.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_texts.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// UI-DUEL-007: one own locked answer, read-only.
final class DuelReviewPage extends StatelessWidget {
  const DuelReviewPage({
    super.key,
    required this.duelKey,
    required this.questionIndex,
    required this.courseNameOf,
    required this.onBack,
    required this.onNotReady,
    required this.onAccessLost,
  });

  final DuelKey duelKey;
  final int questionIndex;
  final String? Function(String courseId) courseNameOf;
  final VoidCallback onBack;
  final VoidCallback onNotReady;
  final VoidCallback onAccessLost;

  @override
  Widget build(BuildContext context) => DuelResultLoader(
    duelKey: duelKey,
    onNotReady: onNotReady,
    onAccessLost: onAccessLost,
    builder: (state, reload) => DuelFrame(
      title: 'Soru incelemesi',
      subtitle: '${questionIndex + 1}. soru',
      onBack: onBack,
      builder: (_) => _content(state, reload),
    ),
  );

  Widget _content(DuelResultState state, VoidCallback reload) {
    final answer = state.answerAt(questionIndex);
    if (answer is AvailableDuelAnswer) {
      final item = state.historyItem;
      return _Review(
        answer: answer,
        courseName: item == null ? null : courseNameOf(item.courseId),
        onBack: onBack,
      );
    }
    final failure = state.failure ?? state.reviewFailure;
    if (state.isLoading || (state.result == null && failure == null)) {
      return const DuelSkeleton(blockHeights: [110, 57, 57, 57, 57, 57, 120]);
    }
    return failure != null
        ? DuelMessage(
            text: duelFailureText(failure),
            actionLabel: 'Tekrar dene',
            onAction: reload,
            secondaryLabel: 'Karara dön',
            onSecondary: onBack,
          )
        : DuelMessage(
            text: answer is WithdrawnDuelAnswer
                ? 'Bu içerik değerlendirme dışı bırakıldı.'
                : 'Bu soru için gösterilecek bir cevabın yok.',
            actionLabel: 'Karara dön',
            onAction: onBack,
          );
  }
}

final class _Review extends StatelessWidget {
  const _Review({
    required this.answer,
    required this.courseName,
    required this.onBack,
  });

  final AvailableDuelAnswer answer;
  final String? courseName;
  final VoidCallback onBack;

  DuelOptionMark _markOf(OptionKey key) => key == answer.correct
      ? DuelOptionMark.correct
      : key == answer.selected
      ? DuelOptionMark.wrong
      : DuelOptionMark.none;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      DuelQuestionCard(courseName: courseName, stem: answer.question.stem),
      const SizedBox(height: 12),
      for (final option in answer.question.options) ...[
        DuelOptionCard(
          option: option,
          mark: _markOf(option.key),
          onSelect: null,
        ),
        const SizedBox(height: 8),
      ],
      const SizedBox(height: 4),
      _Explanation(answer: answer),
      const SizedBox(height: 12),
      const _AiCard(),
      const SizedBox(height: 16),
      OutlinedButton(onPressed: onBack, child: const Text('Karara dön')),
    ],
  );
}

/// The approved explanation, exactly as the server released it.
final class _Explanation extends StatelessWidget {
  const _Explanation({required this.answer});

  final AvailableDuelAnswer answer;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final (title, icon, color) = switch (answer.result) {
      AnswerResult.correct => (
        'Doğru cevap',
        Icons.check_circle_outline,
        KarineColors.linen,
      ),
      AnswerResult.wrong => (
        'Yanlış cevap',
        Icons.cancel_outlined,
        KarineColors.peach,
      ),
      AnswerResult.blank => (
        'Süre doldu · Boş bırakıldı',
        Icons.timer_off_outlined,
        KarineColors.peach,
      ),
    };
    return DuelCard(
      radius: 19,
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
                style: textTheme.labelMedium?.copyWith(fontSize: 13),
              ),
            ),
        ],
      ),
    );
  }
}

/// AI explanations have their own task, so this card offers nothing yet.
final class _AiCard extends StatelessWidget {
  const _AiCard();

  @override
  Widget build(BuildContext context) => const DuelCard(
    radius: 19,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _IconTitle(
          icon: Icons.auto_awesome_outlined,
          title: 'Yapay zekâya sor',
          color: KarineColors.linen,
        ),
        SizedBox(height: 4),
        DuelDetail('Yapay zekâ açıklaması henüz kullanılamıyor.'),
      ],
    ),
  );
}

final class _IconTitle extends StatelessWidget {
  const _IconTitle({
    required this.icon,
    required this.title,
    required this.color,
  });

  final IconData icon;
  final String title;
  final Color color;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Icon(icon, size: 21, color: color),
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
