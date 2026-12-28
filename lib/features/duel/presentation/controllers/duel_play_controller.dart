import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/duel_providers.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/duel/domain/entities/duel_state.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_controller.dart';

enum DuelPlayPhase {
  loading,
  answering,
  submitting,

  /// The server has the answer and the next question is on its way.
  locked,

  /// The time has run out here; the server still has to confirm it.
  timeUp,

  /// The server recorded a blank answer and the next question is on its way.
  leftBlank,
}

/// Where the viewer belongs once there is nothing to play here.
enum DuelPlayExit { detail, wait, result }

/// The end of the open question on the device's monotonic clock.
final class QuestionTimer {
  const QuestionTimer({required this.expiresAt, required this.length});

  final Duration expiresAt;

  /// The full time of the question; usually 30 seconds.
  final Duration length;

  Duration remainingAt(Duration now) =>
      now < expiresAt ? expiresAt - now : Duration.zero;

  int secondsAt(Duration now) =>
      (remainingAt(now).inMilliseconds / 1000).ceil();

  /// The part that is left, from 1 down to 0.
  double fractionAt(Duration now) =>
      (remainingAt(now).inMilliseconds / length.inMilliseconds).clamp(0, 1);
}

final class DuelPlayState {
  const DuelPlayState({
    this.phase = DuelPlayPhase.loading,
    this.duel,
    this.selected,
    this.timer,
    this.failure,
    this.exit,
  });

  final DuelPlayPhase phase;

  /// The state that carries the shown question.
  final DuelState? duel;
  final OptionKey? selected;
  final QuestionTimer? timer;

  /// Why nothing goes on by itself; [DuelPlayController.retry] continues.
  final AppFailure? failure;
  final DuelPlayExit? exit;

  bool get isAccessLost => failure?.code.isAccessRefusal ?? false;
  bool get canAnswer => phase == DuelPlayPhase.answering && failure == null;

  DuelPlayState _to(DuelPlayPhase phase, {OptionKey? selected}) =>
      DuelPlayState(
        phase: phase,
        duel: duel,
        selected: selected ?? this.selected,
        timer: timer,
      );

  DuelPlayState _failed(AppFailure failure) => DuelPlayState(
    phase: phase,
    // Without a connection the open question stays, but it is locked.
    duel: failure.code.isOutcomeUnknown ? duel : null,
    selected: selected,
    timer: failure.code.isOutcomeUnknown ? timer : null,
    failure: failure,
  );
}

final duelPlayControllerProvider = NotifierProvider.autoDispose
    .family<DuelPlayController, DuelPlayState, DuelKey>(DuelPlayController.new);

/// Plays the viewer's own questions one after the other. The server decides
/// about every deadline; the timer here only shows it and asks in time.
final class DuelPlayController extends Notifier<DuelPlayState> {
  DuelPlayController(this.key);

  final DuelKey key;

  Timer? _expiry;
  bool _isBusy = false;

  /// Whether to load again when the running request has ended.
  bool _loadsAgain = false;

  Duration get _now => ref.read(duelClockProvider)();

  @override
  DuelPlayState build() {
    ref.onDispose(() => _expiry?.cancel());
    return const DuelPlayState();
  }

  /// Shows the server's state and opens the next question if none is open.
  Future<void> load() => _exclusively(_refresh);

  /// Sends [option] at once; a second choice is ignored.
  Future<void> answer(OptionKey option) async {
    final timer = state.timer;
    if (state.canAnswer &&
        !_isBusy &&
        timer != null &&
        timer.remainingAt(_now) > Duration.zero) {
      await _exclusively(() => _submit(option));
    }
  }

  /// Repeats the unanswered request, or asks for the state when it is too
  /// late for that.
  Future<void> retry() async {
    final selected = state.selected;
    final isInTime =
        (state.timer?.remainingAt(_now) ?? Duration.zero) > Duration.zero;
    await _exclusively(
      state.phase == DuelPlayPhase.submitting && selected != null && isInTime
          ? () => _submit(selected)
          : _refresh,
    );
  }

  Future<void> _exclusively(Future<void> Function() body) async {
    if (state.exit != null) {
      return;
    }
    if (_isBusy) {
      _loadsAgain = true;
      return;
    }
    _isBusy = true;
    await body();
    _isBusy = false;
    if (ref.mounted && _loadsAgain) {
      _loadsAgain = false;
      await _exclusively(_refresh);
    }
  }

  Future<void> _refresh({bool mayOpen = true}) async {
    final result = await ref.read(duelActionsProvider).refresh(key.duelId);
    if (!ref.mounted) {
      return;
    }
    switch (result) {
      case Success(:final value):
        await _apply(value, mayOpen: mayOpen);
      case Failure(:final error):
        _fail(error);
    }
  }

  Future<void> _apply(DuelState duel, {required bool mayOpen}) async {
    if (duel.isTerminal) {
      return _leave(DuelPlayExit.result);
    }
    if (duel.isCompleted) {
      return _leave(DuelPlayExit.wait);
    }
    final isPaused = duel.phase == QuestionPhase.open && duel.question == null;
    if (isPaused || !(duel.item?.canStartOrResume ?? false)) {
      return _leave(DuelPlayExit.detail);
    }
    if (duel.phase == QuestionPhase.open) {
      return _show(duel, duel.window!);
    }
    if (!mayOpen || duel.phase == QuestionPhase.expired) {
      return _fail(AppFailure(AppErrorCode.unexpected));
    }
    if (state.phase == DuelPlayPhase.timeUp) {
      state = state._to(DuelPlayPhase.leftBlank);
    }
    await _open(duel.currentIndex);
  }

  void _show(DuelState duel, QuestionWindow window) {
    final remaining = window.deadlineAt.difference(duel.serverTime);
    // An unanswered lock request may still arrive, so only that same choice
    // can be sent again for this question.
    final isUnsettled =
        state.phase == DuelPlayPhase.submitting &&
        state.failure != null &&
        state.duel?.currentIndex == duel.currentIndex;
    state = DuelPlayState(
      phase: isUnsettled ? DuelPlayPhase.submitting : DuelPlayPhase.answering,
      duel: duel,
      selected: isUnsettled ? state.selected : null,
      failure: isUnsettled ? state.failure : null,
      timer: QuestionTimer(expiresAt: _now + remaining, length: window.length),
    );
    _expiry?.cancel();
    _expiry = Timer(remaining, _onExpired);
  }

  void _onExpired() {
    if (_isBusy) {
      _loadsAgain = true;
      return;
    }
    // An unanswered lock request may have been in time after all.
    state = state._to(
      state.phase == DuelPlayPhase.submitting
          ? DuelPlayPhase.loading
          : DuelPlayPhase.timeUp,
    );
    unawaited(load());
  }

  Future<void> _open(int questionIndex) async {
    final result = await ref
        .read(duelActionsProvider)
        .open(key.duelId, questionIndex);
    if (!ref.mounted) {
      return;
    }
    switch (result) {
      case Success(:final value):
        await _apply(value, mayOpen: false);
      case Failure(:final error)
          when error.code.isOutcomeUnknown || error.code.isAccessRefusal:
        _fail(error);
      // Something changed meanwhile; the state tells what.
      case Failure():
        await _refresh(mayOpen: false);
    }
  }

  Future<void> _submit(OptionKey option) async {
    final duel = state.duel!;
    state = state._to(DuelPlayPhase.submitting, selected: option);
    final result = await ref
        .read(duelActionsProvider)
        .submit(
          key.duelId,
          questionIndex: duel.currentIndex,
          question: duel.question!,
          selected: option,
        );
    if (!ref.mounted) {
      return;
    }
    switch (result) {
      case Success(:final value):
        _expiry?.cancel();
        _loadsAgain = false;
        state = state._to(DuelPlayPhase.locked);
        final next = value.nextQuestionIndex;
        await (next == null ? _refresh() : _open(next));
      case Failure(:final error)
          when error.code.isOutcomeUnknown || error.code.isAccessRefusal:
        _fail(error);
      // Too late or already answered: only the server's state counts.
      case Failure(:final error):
        state = DuelPlayState(
          phase: error.code == AppErrorCode.questionTimeExpired
              ? DuelPlayPhase.timeUp
              : DuelPlayPhase.loading,
          duel: duel,
          timer: state.timer,
        );
        await _refresh();
    }
  }

  void _fail(AppFailure failure) {
    state = state._failed(failure);
    if (state.timer == null) {
      _expiry?.cancel();
    }
  }

  void _leave(DuelPlayExit exit) {
    _expiry?.cancel();
    state = DuelPlayState(phase: state.phase, exit: exit);
  }
}
