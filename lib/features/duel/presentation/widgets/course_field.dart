import 'package:flutter/material.dart';

import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_invite_controller.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/dark_feedback.dart';
import 'package:karine_app/shared/widgets/dark_surfaces.dart';

/// The course of a new duel; both kinds of duel share the choice.
final class CourseField extends StatelessWidget {
  const CourseField({
    super.key,
    required this.state,
    required this.onSelect,
    required this.onReload,
  });

  final DuelInviteState state;
  final ValueChanged<String> onSelect;
  final Future<void> Function() onReload;

  @override
  Widget build(BuildContext context) {
    final courses = state.courses;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const FieldLabel('Ders'),
        const SizedBox(height: 6),
        if (courses == null)
          state.coursesFailure == null
              ? const DarkSkeleton(blockHeights: [48])
              : Row(
                  children: [
                    const Expanded(
                      child: DarkNotice(
                        text: 'Dersler yüklenemedi.',
                        isError: true,
                      ),
                    ),
                    TextButton(
                      onPressed: onReload,
                      child: const Text('Tekrar dene'),
                    ),
                  ],
                )
        else if (courses.isEmpty)
          const DarkDetail('Henüz aktif ders yok.')
        else
          _CourseSelect(
            courses: courses,
            selected: state.course?.courseId,
            onSelect: state.pending == DuelInviteTask.send ? null : onSelect,
          ),
        if (state.course case DuelCourse(hasEnoughQuestions: false)) ...[
          const SizedBox(height: 8),
          const DarkNotice(
            text: 'Bu derste düello için en az 5 uygun soru gerekli.',
          ),
        ],
      ],
    );
  }
}

final class _CourseSelect extends StatelessWidget {
  const _CourseSelect({
    required this.courses,
    required this.selected,
    required this.onSelect,
  });

  final List<DuelCourse> courses;
  final String? selected;
  final ValueChanged<String>? onSelect;

  @override
  Widget build(BuildContext context) {
    final onSelect = this.onSelect;
    return Semantics(
      label: 'Ders',
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: KarineColors.darkSurface,
          border: Border.all(color: KarineColors.darkOutline),
          borderRadius: BorderRadius.circular(12),
        ),
        child: DropdownButtonHideUnderline(
          child: DropdownButton<String>(
            value: selected,
            isExpanded: true,
            // Lets a long name grow over several lines.
            itemHeight: null,
            padding: const EdgeInsets.symmetric(horizontal: 14),
            borderRadius: BorderRadius.circular(12),
            dropdownColor: KarineColors.darkSurface,
            style: Theme.of(context).textTheme.bodyLarge,
            iconEnabledColor: KarineColors.linen,
            hint: _entry('Ders seç'),
            onChanged: onSelect == null ? null : (id) => onSelect(id!),
            items: [
              for (final course in courses)
                DropdownMenuItem(
                  value: course.courseId,
                  child: _entry(course.name),
                ),
            ],
          ),
        ),
      ),
    );
  }

  static Widget _entry(String text) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 12),
    child: Text(text),
  );
}

/// The visible name of a field that has its own semantic label.
final class FieldLabel extends StatelessWidget {
  const FieldLabel(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: Text(text, style: Theme.of(context).textTheme.labelMedium),
  );
}
