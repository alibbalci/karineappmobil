import 'package:flutter/material.dart';

import 'package:karine_app/features/practice/domain/entities/practice_review.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_review_controller.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_session_controller.dart';
import 'package:karine_app/features/practice/presentation/widgets/practice_feedback.dart';
import 'package:karine_app/features/practice/presentation/widgets/question_view.dart';
import 'package:karine_app/features/practice/presentation/widgets/review_loader.dart';
import 'package:karine_app/shared/widgets/light_feedback.dart';
import 'package:karine_app/shared/widgets/light_frame.dart';

/// UI-PRACTICE-004: one recorded answer, without any way to change it.
final class PracticeReviewPage extends StatelessWidget {
  const PracticeReviewPage({
    super.key,
    required this.sessionKey,
    required this.questionIndex,
    required this.courseNameOf,
    required this.onBack,
    required this.onStillActive,
    required this.onAccessLost,
  });

  final PracticeSessionKey sessionKey;

  /// Zero-based; it may name a position that does not exist.
  final int questionIndex;
  final String? Function(String courseId) courseNameOf;
  final VoidCallback onBack;
  final VoidCallback onStillActive;
  final VoidCallback onAccessLost;

  @override
  Widget build(BuildContext context) => ReviewLoader(
    sessionKey: sessionKey,
    onStillActive: onStillActive,
    onAccessLost: onAccessLost,
    builder: (context, state, reload) => LightFrame(
      title: 'Soru incelemesi',
      onBack: onBack,
      child: _content(state, reload),
    ),
  );

  Widget _content(PracticeReviewState state, VoidCallback reload) {
    final review = state.review;
    if (review == null) {
      final failure = state.failure;
      return failure == null || state.isStillActive
          ? const LightSkeleton()
          : LightMessage(
              text: practiceFailureText(failure),
              actionLabel: 'Tekrar dene',
              onAction: reload,
              secondaryLabel: 'Sonuca dön',
              onSecondary: onBack,
            );
    }
    final summary = review.item.summary;
    final answer = review.answerAt(questionIndex);
    if (answer is AvailableAnswer) {
      return QuestionView(
        courseName: courseNameOf(summary.courseId),
        summary: summary,
        questionIndex: questionIndex,
        question: answer.question,
        lockedAnswer: answer.lockedAnswer,
      );
    }
    return LightMessage(
      text:
          answer is WithdrawnAnswer ||
              summary.excludedIndexes.contains(questionIndex)
          ? 'İçerik geri çekildi. Bu soru değerlendirme dışı bırakıldı.'
          : questionIndex < summary.actualCount
          ? 'Bu soru cevaplanmadı.'
          : 'Bu oturumda böyle bir soru yok.',
      actionLabel: 'Sonuca dön',
      onAction: onBack,
    );
  }
}
