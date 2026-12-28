import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_invite_controller.dart';
import 'package:karine_app/shared/widgets/dark_feedback.dart';
import 'package:karine_app/shared/widgets/dark_surfaces.dart';
import 'package:karine_app/features/duel/presentation/widgets/course_field.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_texts.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// The new duel with a friend: the course, the opponent's exact name and the invitation itself.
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
  late final TextEditingController _username;

  DuelInviteController get _controller =>
      ref.read(duelInviteControllerProvider(widget.uid).notifier);

  @override
  void initState() {
    super.initState();
    final state = ref.read(duelInviteControllerProvider(widget.uid));
    _username = TextEditingController(text: state.username)
      ..addListener(() => _controller.changeUsername(_username.text));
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
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        CourseField(
          state: state,
          onSelect: _controller.selectCourse,
          onReload: _controller.loadCourses,
        ),
        const SizedBox(height: 16),
        const FieldLabel('Arkadaşının kullanıcı adı'),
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
              ? const DarkSpinner()
              : const Icon(Icons.search, size: 20),
          label: Text(isSearching ? 'Aranıyor…' : 'Rakibi bul'),
        ),
        if (state.opponent case final opponent?) ...[
          const SizedBox(height: 14),
          _Opponent(opponent: opponent),
        ],
        if (state.failure case final failure?) ...[
          const SizedBox(height: 14),
          DarkNotice(text: duelFailureText(failure), isError: true),
        ],
        const SizedBox(height: 14),
        DarkDetail(
          'Aktif arkadaş düelloları: ${widget.usedCount}/${widget.limit}',
        ),
        const SizedBox(height: 10),
        FilledButton.icon(
          onPressed: widget.isEnabled && !isFull && state.canSend
              ? _send
              : null,
          icon: isSending
              ? const DarkSpinner()
              : const Icon(Icons.send_outlined, size: 20),
          label: Text(isSending ? 'Tebligat gönderiliyor…' : 'Tebligat gönder'),
        ),
      ],
    );
  }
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
          const DarkAvatar(),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  opponent.username,
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                DarkDetail(
                  '${opponent.leagueTier.fullName} · '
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
