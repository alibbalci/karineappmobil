import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/practice_providers.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/practice/domain/entities/practice_review.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_session_controller.dart';

final class PracticeReviewState {
  const PracticeReviewState({
    this.review,
    this.failure,
    this.isLoading = false,
  });

  final PracticeReview? review;
  final AppFailure? failure;
  final bool isLoading;

  bool get isAccessLost => failure?.code.isAccessRefusal ?? false;

  /// Whether the session still runs, so nothing of it may be reviewed.
  bool get isStillActive => failure?.code == AppErrorCode.invalidState;
}

final practiceReviewControllerProvider = NotifierProvider.autoDispose
    .family<PracticeReviewController, PracticeReviewState, PracticeSessionKey>(
      PracticeReviewController.new,
    );

/// The finished session behind the result and its question reviews.
final class PracticeReviewController extends Notifier<PracticeReviewState> {
  PracticeReviewController(this.key);

  final PracticeSessionKey key;

  @override
  PracticeReviewState build() => const PracticeReviewState();

  Future<void> load() async {
    if (state.isLoading) {
      return;
    }
    final before = state.review;
    state = PracticeReviewState(review: before, isLoading: true);
    final result = await ref.read(getPracticeReviewProvider)(key.sessionId);
    if (!ref.mounted) {
      return;
    }
    state = switch (result) {
      Success(value: final review) => PracticeReviewState(review: review),
      // A finished result stays true without a connection; any other refusal
      // may mean that its content must not be shown any more.
      Failure(:final error) => PracticeReviewState(
        review: error.code.isConnectionProblem ? before : null,
        failure: error,
      ),
    };
  }
}
