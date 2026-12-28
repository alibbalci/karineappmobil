import 'package:flutter/material.dart';

import 'package:karine_app/features/practice/presentation/controllers/practice_session_controller.dart';
import 'package:karine_app/features/practice/presentation/widgets/practice_feedback.dart';
import 'package:karine_app/features/practice/presentation/widgets/result_view.dart';
import 'package:karine_app/features/practice/presentation/widgets/review_loader.dart';
import 'package:karine_app/shared/widgets/light_feedback.dart';
import 'package:karine_app/shared/widgets/light_frame.dart';

/// UI-PRACTICE-003, for a session that has ended.
final class PracticeResultPage extends StatelessWidget {
  const PracticeResultPage({
    super.key,
    required this.sessionKey,
    required this.courseNameOf,
    required this.onHome,
    required this.onNewSession,
    required this.backLabel,
    required this.onOpenAnswer,
    required this.onStillActive,
    required this.onAccessLost,
  });

  final PracticeSessionKey sessionKey;
  final String? Function(String courseId) courseNameOf;
  final VoidCallback onHome;

  /// Null while no new work may start.
  final VoidCallback? onNewSession;

  /// Names the page that [onHome] leads to.
  final String backLabel;
  final ValueChanged<int> onOpenAnswer;
  final VoidCallback onStillActive;
  final VoidCallback onAccessLost;

  @override
  Widget build(BuildContext context) => ReviewLoader(
    sessionKey: sessionKey,
    onStillActive: onStillActive,
    onAccessLost: onAccessLost,
    builder: (context, state, reload) {
      final review = state.review;
      final failure = state.failure;
      return LightFrame(
        title: 'Oturum özeti',
        onBack: onHome,
        child: review != null
            ? Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  ResultView(
                    courseName: courseNameOf(review.item.summary.courseId),
                    review: review,
                    onOpenAnswer: onOpenAnswer,
                  ),
                  const SizedBox(height: 14),
                  if (onNewSession != null) ...[
                    FilledButton.icon(
                      onPressed: onNewSession,
                      iconAlignment: IconAlignment.end,
                      icon: const Icon(Icons.arrow_forward, size: 20),
                      label: const Text('Yeni oturum'),
                    ),
                    const SizedBox(height: 10),
                  ],
                  OutlinedButton(onPressed: onHome, child: Text(backLabel)),
                ],
              )
            : failure == null || state.isStillActive
            ? const LightSkeleton(blockHeights: [250, 24, 53, 53, 53])
            : LightMessage(
                text: practiceFailureText(failure),
                actionLabel: 'Tekrar dene',
                onAction: reload,
                secondaryLabel: backLabel,
                onSecondary: onHome,
              ),
      );
    },
  );
}
