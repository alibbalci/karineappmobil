import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/practice_providers.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/practice/domain/entities/practice_review.dart';

final class PracticeHistoryState {
  const PracticeHistoryState({
    this.history,
    this.failure,
    this.isLoading = false,
  });

  /// Null before the first answer.
  final PracticeHistory? history;

  /// The result of the last finished load; null when it succeeded.
  final AppFailure? failure;
  final bool isLoading;

  bool get isAccessLost => failure?.code.isAccessRefusal ?? false;
}

final practiceHistoryControllerProvider = NotifierProvider.autoDispose
    .family<PracticeHistoryController, PracticeHistoryState, String>(
      PracticeHistoryController.new,
    );

/// The finished sessions of the account [uid].
final class PracticeHistoryController extends Notifier<PracticeHistoryState> {
  PracticeHistoryController(this.uid);

  final String uid;

  @override
  PracticeHistoryState build() => const PracticeHistoryState();

  /// Loads the first page again; a running load is not repeated.
  Future<void> load() => _load(isMore: false);

  Future<void> loadMore() => _load(isMore: true);

  Future<void> _load({required bool isMore}) async {
    final before = state.history;
    final cursor = isMore ? before?.nextCursor : null;
    if (state.isLoading || (isMore && cursor == null)) {
      return;
    }
    state = PracticeHistoryState(
      history: before,
      failure: state.failure,
      isLoading: true,
    );
    final result = await ref.read(getPracticeHistoryProvider)(cursor: cursor);
    if (!ref.mounted) {
      return;
    }
    state = switch (result) {
      Success(:final value) => PracticeHistoryState(
        history: isMore ? before!.followedBy(value) : value,
      ),
      Failure(:final error) => PracticeHistoryState(
        history: error.code.isAccessRefusal ? null : before,
        failure: error,
      ),
    };
  }
}
