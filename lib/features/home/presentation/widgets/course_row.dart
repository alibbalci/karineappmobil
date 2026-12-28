import 'package:flutter/material.dart';

import 'package:karine_app/features/home/domain/entities/home_overview.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// Tile and icon colors; they repeat by position and carry no meaning.
const _tileColors = [
  (KarineColors.successSurface, KarineColors.successText),
  (KarineColors.errorSurface, KarineColors.bronze),
  (KarineColors.linen, KarineColors.letterText),
];

/// One course with the progress numbers of the server.
final class CourseRow extends StatelessWidget {
  const CourseRow({
    super.key,
    required this.course,
    required this.position,
    required this.onOpen,
  });

  final HomeCourse course;
  final int position;
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final (tileColor, iconColor) = _tileColors[position % _tileColors.length];
    final isLarge = MediaQuery.textScalerOf(context).scale(10) > 13;
    final isEmpty = course.eligibleQuestionCount == 0;
    final count = Text(
      '${course.distinctAnsweredCount}/${course.eligibleQuestionCount}',
      style: textTheme.labelMedium?.copyWith(color: KarineColors.muted),
    );
    return Semantics(
      container: true,
      button: true,
      enabled: onOpen != null,
      onTap: onOpen,
      excludeSemantics: true,
      label:
          '${course.name}: ${course.distinctAnsweredCount} / '
          '${course.eligibleQuestionCount}, yüzde ${course.progressPercent}'
          '${isEmpty ? '. $_emptyText' : ''}',
      child: InkWell(
        onTap: onOpen,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          child: Row(
            children: [
              Container(
                width: 38,
                height: 38,
                decoration: BoxDecoration(
                  color: tileColor,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(Icons.account_balance, size: 21, color: iconColor),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(course.name, style: textTheme.titleMedium),
                    const SizedBox(height: 7),
                    LinearProgressIndicator(
                      value: course.progressPercent / 100,
                      minHeight: 5,
                      borderRadius: BorderRadius.circular(3),
                      color: KarineColors.successText,
                      backgroundColor: KarineColors.outline,
                    ),
                    if (isLarge) ...[const SizedBox(height: 5), count],
                    if (isEmpty) ...[
                      const SizedBox(height: 5),
                      Text(
                        _emptyText,
                        style: textTheme.bodyMedium?.copyWith(
                          color: KarineColors.muted,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              if (!isLarge) ...[const SizedBox(width: 12), count],
            ],
          ),
        ),
      ),
    );
  }
}

const _emptyText = 'Bu derste henüz soru yok.';
