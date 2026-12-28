import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/duel_providers.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/duel/domain/entities/ranked_queue.dart';

enum RankedQueueTask { load, join, leave }

final class RankedQueueState {
  const RankedQueueState({this.queue, this.failure, this.pending});

  /// Null before the first answer.
  final RankedQueue? queue;

  /// The result of the last finished request; null when it succeeded.
  final AppFailure? failure;
  final RankedQueueTask? pending;

  bool get isAccessLost => failure?.code.isAccessRefusal ?? false;
}

final rankedQueueControllerProvider = NotifierProvider.autoDispose
    .family<RankedQueueController, RankedQueueState, String>(
      RankedQueueController.new,
    );

/// The search of the account [uid] for a ranked opponent. The server keeps
/// it, so it goes on without this controller.
final class RankedQueueController extends Notifier<RankedQueueState> {
  RankedQueueController(this.uid);

  final String uid;

  @override
  RankedQueueState build() => const RankedQueueState();

  Future<void> load() => _run(
    RankedQueueTask.load,
    () => ref.read(duelRepositoryProvider).getQueue(),
  );

  Future<void> join(String courseId) => _run(
    RankedQueueTask.join,
    () => ref.read(duelActionsProvider).joinQueue(uid: uid, courseId: courseId),
  );

  /// Ends the shown search. If a match was faster, that match is shown.
  Future<void> leave() async {
    final request = state.queue?.request;
    if (request == null) {
      return;
    }
    await _run(
      RankedQueueTask.leave,
      () => ref.read(duelActionsProvider).leaveQueue(request.requestId),
    );
    final code = ref.mounted ? state.failure?.code : null;
    if (code == AppErrorCode.queueAlreadyMatched ||
        code == AppErrorCode.invalidState) {
      await load();
    }
  }

  Future<void> _run(
    RankedQueueTask task,
    Future<Result<RankedQueue>> Function() send,
  ) async {
    if (state.pending != null) {
      return;
    }
    final before = state;
    state = RankedQueueState(
      queue: before.queue,
      failure: before.failure,
      pending: task,
    );
    final result = await send();
    if (!ref.mounted) {
      return;
    }
    state = switch (result) {
      Success(:final value) => RankedQueueState(queue: value),
      Failure(:final error) => RankedQueueState(
        queue: error.code.isAccessRefusal ? null : before.queue,
        failure: error,
      ),
    };
  }
}
