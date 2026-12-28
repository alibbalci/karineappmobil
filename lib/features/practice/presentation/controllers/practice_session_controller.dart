import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/practice_providers.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/practice/domain/entities/practice_session.dart';

/// One session of one account, so no state survives a change of either.
typedef PracticeSessionKey = ({String uid, String sessionId});

/// What has been sent to the server.
enum PracticeRequest { answer, blank, advance }

final class PracticeSessionState {
  const PracticeSessionState({
    this.session,
    this.selected,
    this.failure,
    this.isLoading = false,
    this.pending,
    this.uncertain,
    this.wasReplaced = false,
  });

  final PracticeSession? session;

  /// The local choice for the open question; never an answer by itself.
  final OptionKey? selected;
  final AppFailure? failure;
  final bool isLoading;

  /// The request on its way.
  final PracticeRequest? pending;

  /// A request whose outcome is unknown. Only itself may be repeated.
  final PracticeRequest? uncertain;

  /// Whether another device was ahead, so its state is shown instead.
  final bool wasReplaced;

  bool get isAccessLost => failure?.code.isAccessRefusal ?? false;
  bool get canAct =>
      session != null && !isLoading && pending == null && uncertain == null;
}

final practiceSessionControllerProvider = NotifierProvider.autoDispose
    .family<
      PracticeSessionController,
      PracticeSessionState,
      PracticeSessionKey
    >(PracticeSessionController.new);

final class PracticeSessionController extends Notifier<PracticeSessionState> {
  PracticeSessionController(this.key);

  final PracticeSessionKey key;

  @override
  PracticeSessionState build() => const PracticeSessionState();

  /// Asks the server for the true state; a running request is not disturbed.
  Future<void> load() async {
    final before = state;
    if (before.isLoading || before.pending != null) {
      return;
    }
    state = PracticeSessionState(
      session: before.session,
      selected: before.selected,
      failure: before.failure,
      isLoading: true,
      uncertain: before.uncertain,
    );
    final result = await ref.read(getPracticeSessionProvider)(key.sessionId);
    if (!ref.mounted) {
      return;
    }
    switch (result) {
      case Success(value: final session):
        final isSameQuestion =
            session.isOpen &&
            session.currentIndex == before.session?.currentIndex;
        // An uncertain request that has not arrived yet may still do so.
        final isStillUncertain =
            isSameQuestion && before.uncertain != null ||
            before.uncertain == PracticeRequest.advance &&
                session.isActive &&
                session.currentIndex == before.session?.currentIndex;
        state = PracticeSessionState(
          session: session,
          selected: isSameQuestion ? before.selected : null,
          failure: isStillUncertain ? before.failure : null,
          uncertain: isStillUncertain ? before.uncertain : null,
        );
      case Failure(:final error):
        _fail(error, uncertain: before.uncertain);
    }
  }

  void select(OptionKey option) {
    if (state.canAct && state.session!.isOpen) {
      state = PracticeSessionState(session: state.session, selected: option);
    }
  }

  /// Locks the selected option.
  Future<void> lock() async {
    if (state.canAct && state.session!.isOpen && state.selected != null) {
      await _submit(PracticeRequest.answer);
    }
  }

  /// Locks the question without an option.
  Future<void> leaveBlank() async {
    if (state.canAct && state.session!.isOpen) {
      await _submit(PracticeRequest.blank);
    }
  }

  Future<void> advance() async {
    if (state.canAct && state.session!.lockedAnswer != null) {
      await _advance();
    }
  }

  /// Repeats the uncertain request, or loads the session again.
  Future<void> retry() async {
    if (state.isLoading || state.pending != null) {
      return;
    }
    await switch (state.uncertain) {
      final PracticeRequest request when request != PracticeRequest.advance =>
        _submit(request),
      PracticeRequest.advance => _advance(),
      _ => load(),
    };
  }

  Future<void> _submit(PracticeRequest request) async {
    final session = state.session!;
    final selected = state.selected;
    state = PracticeSessionState(
      session: session,
      selected: selected,
      pending: request,
    );
    final result = await ref.read(submitPracticeAnswerProvider)(
      sessionId: key.sessionId,
      questionIndex: session.currentIndex,
      question: session.question!,
      selected: request == PracticeRequest.answer ? selected : null,
    );
    if (!ref.mounted) {
      return;
    }
    switch (result) {
      case Success(value: final submitted):
        state = PracticeSessionState(session: session.withAnswer(submitted));
      case Failure(:final error):
        await _failRequest(request, error);
    }
  }

  Future<void> _advance() async {
    final session = state.session!;
    state = PracticeSessionState(
      session: session,
      pending: PracticeRequest.advance,
    );
    final result = await ref.read(advancePracticeQuestionProvider)(
      sessionId: key.sessionId,
      fromQuestionIndex: session.currentIndex,
    );
    if (!ref.mounted) {
      return;
    }
    switch (result) {
      case Success(value: final next):
        state = PracticeSessionState(session: next);
      case Failure(:final error):
        await _failRequest(PracticeRequest.advance, error);
    }
  }

  Future<void> _failRequest(PracticeRequest request, AppFailure error) async {
    final isUnknown = error.code.isOutcomeUnknown;
    _fail(error, uncertain: isUnknown ? request : null);
    // The server is ahead of this device, for example after a lock that was
    // accepted elsewhere. Its state replaces the shown one.
    if (error.code == AppErrorCode.answerAlreadyLocked ||
        error.code == AppErrorCode.invalidState) {
      await load();
      if (ref.mounted && state.session != null && state.failure == null) {
        state = PracticeSessionState(session: state.session, wasReplaced: true);
      }
    }
  }

  void _fail(AppFailure error, {PracticeRequest? uncertain}) {
    final mustClear =
        error.code.isAccessRefusal ||
        switch (error.code) {
          AppErrorCode.contentWithdrawn ||
          AppErrorCode.accessDenied ||
          AppErrorCode.resourceNotFound => true,
          _ => false,
        };
    state = mustClear
        ? PracticeSessionState(failure: error)
        : PracticeSessionState(
            session: state.session,
            selected: state.selected,
            failure: error,
            uncertain: uncertain,
          );
  }
}
