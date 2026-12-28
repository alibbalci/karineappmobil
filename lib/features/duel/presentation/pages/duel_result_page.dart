import 'package:flutter/material.dart';

import 'package:karine_app/features/duel/domain/entities/duel_result.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_result_controller.dart';
import 'package:karine_app/shared/widgets/dark_feedback.dart';
import 'package:karine_app/shared/widgets/dark_frame.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_result_loader.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_texts.dart';
import 'package:karine_app/features/duel/presentation/widgets/verdict_card.dart';

/// UI-DUEL-006, for a duel that has ended.
final class DuelResultPage extends StatelessWidget {
  const DuelResultPage({
    super.key,
    required this.duelKey,
    required this.courseNameOf,
    required this.backLabel,
    required this.onBack,
    required this.onOpenLeague,
    required this.onOpenAnswer,
    required this.onNotReady,
    required this.onAccessLost,
  });

  final DuelKey duelKey;
  final String? Function(String courseId) courseNameOf;

  /// Names the page that [onBack] leads to.
  final String backLabel;
  final VoidCallback onBack;

  /// Null while the league cannot be opened.
  final VoidCallback? onOpenLeague;
  final ValueChanged<int> onOpenAnswer;
  final VoidCallback onNotReady;
  final VoidCallback onAccessLost;

  @override
  Widget build(BuildContext context) => DuelResultLoader(
    duelKey: duelKey,
    onNotReady: onNotReady,
    onAccessLost: onAccessLost,
    builder: (state, reload) => DarkFrame(
      title: 'Karar',
      onBack: onBack,
      builder: (_) => _content(state, reload),
    ),
  );

  Widget _content(DuelResultState state, VoidCallback reload) {
    final result = state.result;
    final failure = state.failure;
    if (result == null) {
      return failure == null || state.isNotReady
          ? const DarkSkeleton(blockHeights: [340, 49, 53, 53])
          : DarkMessage(
              text: duelFailureText(failure),
              actionLabel: 'Tekrar dene',
              onAction: reload,
              secondaryLabel: backLabel,
              onSecondary: onBack,
            );
    }
    final item = state.historyItem;
    final answers = state.review;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        VerdictCard(
          result: result,
          opponentName: item?.opponentUsername ?? unknownOpponent,
          courseName: item == null ? null : courseNameOf(item.courseId),
        ),
        const SizedBox(height: 16),
        if (failure != null) ...[
          DarkNotice(text: duelFailureText(failure), isError: true),
          const SizedBox(height: 12),
        ],
        if (result.canReview) ...[
          if (answers != null) ...[
            if (_firstReviewable(state) case final index?) ...[
              FilledButton.icon(
                onPressed: () => onOpenAnswer(index),
                icon: const Icon(Icons.menu_book_outlined, size: 20),
                label: const Text('Açıklamalarla incele'),
              ),
              const SizedBox(height: 20),
            ],
            if (answers.isNotEmpty)
              OwnAnswers(answers: answers, onOpen: onOpenAnswer),
          ] else if (state.isLoading)
            const DarkSkeleton(blockHeights: [49, 53, 53])
          else ...[
            const DarkNotice(text: 'Cevapların yüklenemedi.', isError: true),
            TextButton(onPressed: reload, child: const Text('Tekrar dene')),
          ],
          const SizedBox(height: 8),
        ],
        if (result.lpDelta != null && onOpenLeague != null) ...[
          OutlinedButton(
            onPressed: onOpenLeague,
            child: const Text('Lige git'),
          ),
          const SizedBox(height: 10),
        ],
        OutlinedButton(onPressed: onBack, child: Text(backLabel)),
      ],
    );
  }
}

/// The first own question whose content may still be shown.
int? _firstReviewable(DuelResultState state) {
  for (final answer in state.review ?? const <ReviewedDuelAnswer>[]) {
    if (answer is AvailableDuelAnswer) {
      return answer.questionIndex;
    }
  }
  return null;
}
