import 'package:flutter/material.dart';

import 'package:karine_app/features/practice/domain/entities/practice_catalog.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_setup_controller.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// The course, the topic and the number of questions.
final class SetupForm extends StatelessWidget {
  const SetupForm({
    super.key,
    required this.state,
    required this.onSelectCourse,
    required this.onSelectTopic,
    required this.onSelectCount,
  });

  final PracticeSetupState state;
  final ValueChanged<String> onSelectCourse;
  final ValueChanged<String?> onSelectTopic;
  final ValueChanged<int> onSelectCount;

  @override
  Widget build(BuildContext context) {
    final courses = state.courses?.courses ?? const <PracticeCourse>[];
    final topics = state.topics;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: KarineColors.surface,
        border: Border.all(color: KarineColors.outline),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _Select<String>(
            label: 'Ders',
            hint: 'Ders seç',
            value: state.course?.courseId,
            items: [
              for (final course in courses) (course.courseId, course.name),
            ],
            // Another course may replace one whose topics still load.
            onChanged: state.isSending || state.isStartUncertain
                ? null
                : (courseId) => onSelectCourse(courseId!),
          ),
          const SizedBox(height: 16),
          _Select<String?>(
            label: 'Konu',
            hint: 'Tüm konular',
            value: state.topicId,
            items: [
              if (topics != null) ...[
                (null, 'Tüm konular'),
                for (final topic in topics.topics) (topic.topicId, topic.name),
              ],
            ],
            onChanged: topics != null && state.canEdit ? onSelectTopic : null,
          ),
          const SizedBox(height: 16),
          _CountSegments(
            selected: state.requestedCount,
            onSelect: state.canEdit ? onSelectCount : null,
          ),
          if (_scopeText() case final text?) ...[
            const SizedBox(height: 16),
            Semantics(
              container: true,
              liveRegion: true,
              child: Text(
                text,
                style: Theme.of(context).textTheme.bodyMedium
                    ?.copyWith(color: KarineColors.muted),
              ),
            ),
          ],
        ],
      ),
    );
  }

  String? _scopeText() {
    final count = state.questionCount;
    if (count == null) {
      return null;
    }
    if (count == 0) {
      return 'Bu kapsamda henüz çözülebilecek soru yok.';
    }
    return count < state.requestedCount
        ? 'Bu kapsamda $count soru var. '
              'Oturum $count soruyla başlatılacak.'
        : 'Bu kapsamda $count soru var.';
  }
}

final class _Select<T> extends StatelessWidget {
  const _Select({
    required this.label,
    required this.hint,
    required this.value,
    required this.items,
    required this.onChanged,
  });

  final String label;
  final String hint;
  final T? value;
  final List<(T, String)> items;
  final ValueChanged<T?>? onChanged;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(label, style: textTheme.labelMedium),
        const SizedBox(height: 7),
        Semantics(
          label: label,
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: KarineColors.surface,
              border: Border.all(color: KarineColors.outline),
              borderRadius: BorderRadius.circular(12),
            ),
            child: DropdownButtonHideUnderline(
              child: DropdownButton<T>(
                value: value,
                isExpanded: true,
                // Lets a long name grow over several lines.
                itemHeight: null,
                padding: const EdgeInsets.symmetric(horizontal: 14),
                borderRadius: BorderRadius.circular(12),
                dropdownColor: KarineColors.surface,
                style: textTheme.bodyLarge,
                iconEnabledColor: KarineColors.primary,
                hint: _entry(hint, textTheme.bodyLarge),
                disabledHint: value == null
                    ? _entry(
                        hint,
                        textTheme.bodyLarge?.copyWith(
                          color: KarineColors.muted,
                        ),
                      )
                    : null,
                items: [
                  for (final (itemValue, text) in items)
                    DropdownMenuItem(value: itemValue, child: _entry(text)),
                ],
                onChanged: onChanged,
              ),
            ),
          ),
        ),
      ],
    );
  }

  static Widget _entry(String text, [TextStyle? style]) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 12),
    child: Text(text, style: style),
  );
}

final class _CountSegments extends StatelessWidget {
  const _CountSegments({required this.selected, required this.onSelect});

  final int selected;
  final ValueChanged<int>? onSelect;

  @override
  Widget build(BuildContext context) {
    final onSelect = this.onSelect;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('Soru sayısı', style: Theme.of(context).textTheme.labelMedium),
        const SizedBox(height: 7),
        Container(
          padding: const EdgeInsets.all(5),
          decoration: BoxDecoration(
            color: KarineColors.softSurface,
            borderRadius: BorderRadius.circular(14),
          ),
          child: Row(
            children: [
              for (final count in const [5, 10])
                Expanded(
                  child: _Segment(
                    label: '$count soru',
                    isSelected: count == selected,
                    onTap: onSelect == null ? null : () => onSelect(count),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

final class _Segment extends StatelessWidget {
  const _Segment({
    required this.label,
    required this.isSelected,
    required this.onTap,
  });

  final String label;
  final bool isSelected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    button: true,
    inMutuallyExclusiveGroup: true,
    selected: isSelected,
    enabled: onTap != null,
    child: Material(
      color: isSelected ? KarineColors.primary : KarineColors.softSurface,
      borderRadius: BorderRadius.circular(10),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(10),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 48),
          child: Center(
            heightFactor: 1,
            child: Padding(
              padding: const EdgeInsets.all(6),
              child: Text(
                label,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.labelMedium?.copyWith(
                  color: isSelected
                      ? KarineColors.surface
                      : KarineColors.onSurface,
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}
