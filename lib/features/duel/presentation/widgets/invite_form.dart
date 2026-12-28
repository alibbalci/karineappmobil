import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_invite_controller.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_feedback.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_surfaces.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_texts.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// The course, the opponent's exact name and the invitation itself.
final class InviteForm extends ConsumerStatefulWidget {
  const InviteForm({
    super.key,
    required this.uid,
    required this.usedCount,
    required this.limit,
    required this.isEnabled,
    required this.onInvited,
    required this.onRefused,
  });

  final String uid;
  final int usedCount;
  final int limit;

  /// Whether the server can be reached now.
  final bool isEnabled;
  final ValueChanged<String> onInvited;

  /// Called when an invitation was refused, so the lobby may be outdated.
  final VoidCallback onRefused;

  @override
  ConsumerState<InviteForm> createState() => _InviteFormState();
}

final class _InviteFormState extends ConsumerState<InviteForm> {
  final _username = TextEditingController();

  DuelInviteController get _controller =>
      ref.read(duelInviteControllerProvider(widget.uid).notifier);

  @override
  void initState() {
    super.initState();
    _username.addListener(() => _controller.changeUsername(_username.text));
  }

  @override
  void dispose() {
    _username.dispose();
    super.dispose();
  }

  void _search() {
    FocusManager.instance.primaryFocus?.unfocus();
    unawaited(_controller.search());
  }

  Future<void> _send() async {
    final duelId = await _controller.send();
    if (!mounted) {
      return;
    }
    if (duelId != null) {
      widget.onInvited(duelId);
    } else {
      widget.onRefused();
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(duelInviteControllerProvider(widget.uid));
    final isFull = widget.usedCount >= widget.limit;
    final isSending = state.pending == DuelInviteTask.send;
    final isSearching = state.pending == DuelInviteTask.search;
    return DuelCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const _Modes(),
          const SizedBox(height: 16),
          _Courses(
            state: state,
            onSelect: _controller.selectCourse,
            onReload: _controller.loadCourses,
          ),
          const SizedBox(height: 16),
          const _Label('Arkadaşının kullanıcı adı'),
          const SizedBox(height: 6),
          Semantics(
            label: 'Arkadaşının kullanıcı adı',
            child: TextField(
              controller: _username,
              enabled: !isSending,
              autocorrect: false,
              enableSuggestions: false,
              textInputAction: TextInputAction.search,
              onSubmitted: (_) => _search(),
              decoration: const InputDecoration(
                hintText: 'kullanici_adi',
                helperText: '3–20 küçük harf, rakam veya alt çizgi',
              ),
            ),
          ),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            onPressed: widget.isEnabled && state.canSearch ? _search : null,
            icon: isSearching
                ? const DuelSpinner()
                : const Icon(Icons.search, size: 20),
            label: Text(isSearching ? 'Aranıyor…' : 'Rakibi bul'),
          ),
          if (state.opponent case final opponent?) ...[
            const SizedBox(height: 14),
            _Opponent(opponent: opponent),
          ],
          if (state.failure case final failure?) ...[
            const SizedBox(height: 14),
            DuelNotice(text: duelFailureText(failure), isError: true),
          ],
          const SizedBox(height: 14),
          DuelDetail(
            'Aktif arkadaş düelloları: ${widget.usedCount}/${widget.limit}',
          ),
          const SizedBox(height: 10),
          FilledButton.icon(
            onPressed: widget.isEnabled && !isFull && state.canSend
                ? _send
                : null,
            icon: isSending
                ? const DuelSpinner()
                : const Icon(Icons.send_outlined, size: 20),
            label: Text(
              isSending ? 'Tebligat gönderiliyor…' : 'Tebligat gönder',
            ),
          ),
        ],
      ),
    );
  }
}

/// League duels belong to a later task, so only one mode can be chosen.
final class _Modes extends StatelessWidget {
  const _Modes();

  @override
  Widget build(BuildContext context) => const IntrinsicHeight(
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Expanded(child: _Mode('Arkadaşını davet et', isSelected: true)),
        SizedBox(width: 8),
        Expanded(child: _Mode('Ligden rakip', note: 'Yakında')),
      ],
    ),
  );
}

final class _Mode extends StatelessWidget {
  const _Mode(this.label, {this.note, this.isSelected = false});

  final String label;
  final String? note;
  final bool isSelected;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final color = isSelected ? KarineColors.primary : KarineColors.darkMuted;
    return Semantics(
      container: true,
      inMutuallyExclusiveGroup: true,
      selected: isSelected,
      enabled: isSelected,
      child: Container(
        constraints: const BoxConstraints(minHeight: 48),
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: isSelected ? KarineColors.linen : null,
          borderRadius: BorderRadius.circular(13),
          border: Border.all(
            color: isSelected ? KarineColors.linen : KarineColors.darkOutline,
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              textAlign: TextAlign.center,
              style: textTheme.labelMedium?.copyWith(color: color),
            ),
            if (note case final note?)
              Text(
                note,
                style: textTheme.bodyMedium?.copyWith(
                  fontSize: 13,
                  color: color,
                ),
              ),
          ],
        ),
      ),
    );
  }
}

final class _Courses extends StatelessWidget {
  const _Courses({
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
        const _Label('Ders'),
        const SizedBox(height: 6),
        if (courses == null)
          state.coursesFailure == null
              ? const DuelSkeleton(blockHeights: [48])
              : Row(
                  children: [
                    const Expanded(
                      child: DuelNotice(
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
          const DuelDetail('Henüz aktif ders yok.')
        else
          _CourseSelect(
            courses: courses,
            selected: state.course?.courseId,
            onSelect: state.pending == DuelInviteTask.send ? null : onSelect,
          ),
        if (state.course case DuelCourse(hasEnoughQuestions: false)) ...[
          const SizedBox(height: 8),
          const DuelNotice(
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

final class _Opponent extends StatelessWidget {
  const _Opponent({required this.opponent});

  final DuelOpponent opponent;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    liveRegion: true,
    child: Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: KarineColors.darkSoftSurface,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        children: [
          const DuelAvatar(),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  opponent.username,
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                DuelDetail(
                  '${leagueTierText(opponent.leagueTier)} · '
                  '${playerTitleText(opponent.title)}',
                ),
              ],
            ),
          ),
          const Icon(Icons.check_circle_outline, color: KarineColors.peach),
        ],
      ),
    ),
  );
}

final class _Label extends StatelessWidget {
  const _Label(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: Text(text, style: Theme.of(context).textTheme.labelMedium),
  );
}
