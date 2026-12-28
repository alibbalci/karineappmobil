import 'package:flutter/material.dart';

import 'package:karine_app/features/duel/presentation/widgets/duel_surfaces.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// The course and the stem of one question.
final class DuelQuestionCard extends StatelessWidget {
  const DuelQuestionCard({
    super.key,
    required this.courseName,
    required this.stem,
  });

  /// Null when the course is no longer listed.
  final String? courseName;
  final String stem;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return DuelCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (courseName case final name?) ...[
            Text(
              name,
              style: textTheme.labelMedium?.copyWith(
                fontSize: 13,
                color: KarineColors.peach,
              ),
            ),
            const SizedBox(height: 8),
          ],
          Semantics(
            header: true,
            child: Text(
              stem,
              style: textTheme.headlineMedium?.copyWith(
                fontSize: 22,
                height: 1.33,
                letterSpacing: -0.6,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
