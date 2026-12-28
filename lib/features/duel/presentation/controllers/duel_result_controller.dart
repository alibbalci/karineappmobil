import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/duel_providers.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_controller.dart';

final class DuelResultState {
  const DuelResultState({
    this.result,
    this.review,
    this.historyItem,
    this.failure,
    this.reviewFailure,
    this.isLoading = false,
  });

  final DuelResult? result;

  /// The own locked answers; null until known or for a cancelled duel.
  final List<ReviewedDuelAnswer>? review;

  /// Names the opponent and the course; null for an old duel.
  final DuelHistoryItem? historyItem;
  final AppFailure? failure;
  final AppFailure? reviewFailure;
  final bool isLoading;

  bool get isAccessLost =>
      (failure?.code.isAccessRefusal ?? false) ||
      (reviewFailure?.code.isAccessRefusal ?? false);

  /// Whether the duel still runs, so nothing of it may be shown here.
  bool get isNotReady => failure?.code == AppErrorCode.resultNotReady;

  ReviewedDuelAnswer? answerAt(int questionIndex) {
    for (final answer in review ?? const <ReviewedDuelAnswer>[]) {
      if (answer.questionIndex == questionIndex) {
        return answer;
      }
    }
    return null;
  }
}

final duelResultControllerProvider = NotifierProvider.autoDispose
    .family<DuelResultController, DuelResultState, DuelKey>(
      DuelResultController.new,
    );

/// The decision behind the result page and its question reviews.
final class DuelResultController extends Notifier<DuelResultState> {
  DuelResultController(this.key);

  final DuelKey key;

  @override
  DuelResultState build() => const DuelResultState();

  Future<void> load() async {
    if (state.isLoading) {
      return;
    }
    final before = state;
    state = DuelResultState(
      result: before.result,
      review: before.review,
      historyItem: before.historyItem,
      isLoading: true,
    );
    final repository = ref.read(duelRepositoryProvider);
    final result = await repository.getResult(key.duelId);
    if (!ref.mounted) {
      return;
    }
    switch (result) {
      case Failure(:final error):
        // A decision stays true without a connection; any other refusal may
        // mean that its content must not be shown any more.
        final isOffline = error.code.isConnectionProblem;
        state = DuelResultState(
          result: isOffline ? before.result : null,
          review: isOffline ? before.review : null,
          historyItem: isOffline ? before.historyItem : null,
          failure: error,
        );
      case Success(value: final decision):
        final (review, history) = await (
          decision.canReview
              ? repository.getReview(key.duelId)
              : Future<Result<List<ReviewedDuelAnswer>>?>.value(),
          repository.getHistory(null),
        ).wait;
        if (!ref.mounted) {
          return;
        }
        state = DuelResultState(
          result: decision,
          review: switch (review) {
            Success(:final value) => value,
            Failure(:final error) when error.code.isConnectionProblem =>
              before.review,
            _ => null,
          },
          reviewFailure: switch (review) {
            Failure(:final error) => error,
            _ => null,
          },
          historyItem: switch (history) {
            Success(:final value) => _itemOf(value) ?? before.historyItem,
            Failure() => before.historyItem,
          },
        );
    }
  }

  DuelHistoryItem? _itemOf(DuelHistoryPage page) {
    for (final item in page.items) {
      if (item.duelId == key.duelId) {
        return item;
      }
    }
    return null;
  }
}
