import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_invite_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/ranked_queue_controller.dart';
import 'package:karine_app/features/duel/presentation/widgets/course_field.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_texts.dart';
import 'package:karine_app/shared/widgets/dark_feedback.dart';
import 'package:karine_app/shared/widgets/dark_surfaces.dart';

/// The new duel with a player of the same league, whom the server finds. A
/// running search or ranked duel is opened instead.
final class RankedForm extends ConsumerWidget {
  const RankedForm({
    super.key,
    required this.uid,
    required this.lobby,
    required this.isEnabled,
    required this.onOpenDuel,
    required this.onOpenQueue,
    required this.onMembershipPending,
    required this.onRefused,
  });

  final String uid;
  final DuelLobby lobby;

  /// Whether the server can be reached now.
  final bool isEnabled;
  final ValueChanged<String> onOpenDuel;
  final VoidCallback onOpenQueue;

  /// Called when this week's league group does not exist yet.
  final VoidCallback onMembershipPending;

  /// Called when a search was refused, so the lobby may be outdated.
  final VoidCallback onRefused;

  Future<void> _join(BuildContext context, WidgetRef ref, String id) async {
    final provider = rankedQueueControllerProvider(uid);
    await ref.read(provider.notifier).join(id);
    if (!context.mounted) {
      return;
    }
    final state = ref.read(provider);
    final failure = state.failure;
    final duelId = failure == null
        ? state.queue?.matchedDuelId
        : failure.rankedDuelId;
    if (duelId != null) {
      return onOpenDuel(duelId);
    }
    switch (failure?.code) {
      case null || AppErrorCode.queueAlreadyWaiting:
        onOpenQueue();
      case AppErrorCode.leagueMembershipPending:
        onMembershipPending();
      default:
        onRefused();
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (lobby.activeRanked case final duel?) {
      return _running(
        'Aynı anda yalnız bir lig düellon olabilir.',
        'Lig düellona dön',
        () => onOpenDuel(duel.duelId),
      );
    }
    if (lobby.queue.isWaiting) {
      return _running(
        'Aynı ligde ve aynı derste uygun bir oyuncu aranıyor.',
        'Eşleşmeyi görüntüle',
        onOpenQueue,
      );
    }
    final form = ref.watch(duelInviteControllerProvider(uid));
    final controller = ref.read(duelInviteControllerProvider(uid).notifier);
    final state = ref.watch(rankedQueueControllerProvider(uid));
    final isJoining = state.pending == RankedQueueTask.join;
    final course = form.course;
    final canJoin =
        isEnabled &&
        state.pending == null &&
        (course?.hasEnoughQuestions ?? false);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        CourseField(
          state: form,
          onSelect: controller.selectCourse,
          onReload: controller.loadCourses,
        ),
        const SizedBox(height: 14),
        const DarkDetail(
          'Aynı ligde aynı dersi seçen bir oyuncuyla eşleşirsin. '
          'Galibiyet 3, beraberlik 1 lig puanı kazandırır.',
        ),
        if (state.failure case final failure?) ...[
          const SizedBox(height: 14),
          DarkNotice(text: duelFailureText(failure), isError: true),
        ],
        const SizedBox(height: 14),
        FilledButton.icon(
          onPressed: canJoin
              ? () => _join(context, ref, course!.courseId)
              : null,
          icon: isJoining
              ? const DarkSpinner()
              : const Icon(Icons.search, size: 20),
          label: Text(isJoining ? 'Rakip aranıyor…' : 'Rakip bul'),
        ),
      ],
    );
  }

  Widget _running(String text, String label, VoidCallback onPressed) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      DarkDetail(text),
      const SizedBox(height: 14),
      FilledButton(onPressed: onPressed, child: Text(label)),
    ],
  );
}
