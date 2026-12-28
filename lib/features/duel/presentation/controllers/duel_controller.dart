import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/duel_providers.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/duel/domain/entities/duel_state.dart';

/// A duel as one account sees it; another account never shares its state.
typedef DuelKey = ({String uid, String duelId});

enum DuelDecision { accept, reject, withdraw }

final class DuelViewState {
  const DuelViewState({
    this.duel,
    this.failure,
    this.isLoading = false,
    this.pending,
  });

  final DuelState? duel;
  final AppFailure? failure;
  final bool isLoading;
  final DuelDecision? pending;

  bool get isBusy => isLoading || pending != null;
  bool get isAccessLost => failure?.code.isAccessRefusal ?? false;
}

final duelControllerProvider = NotifierProvider.autoDispose
    .family<DuelController, DuelViewState, DuelKey>(DuelController.new);

/// The state behind the detail and the waiting page. It never opens a
/// question.
final class DuelController extends Notifier<DuelViewState> {
  DuelController(this.key);

  final DuelKey key;

  @override
  DuelViewState build() => const DuelViewState();

  Future<void> load() async {
    if (!state.isBusy) {
      await _load(state.duel);
    }
  }

  /// [known] stays visible while the server cannot be reached.
  Future<void> _load(DuelState? known, {AppFailure? decisionFailure}) async {
    state = DuelViewState(
      duel: known,
      failure: decisionFailure ?? state.failure,
      isLoading: true,
    );
    final result = await ref.read(duelActionsProvider).refresh(key.duelId);
    if (!ref.mounted) {
      return;
    }
    state = switch (result) {
      Success(:final value) => DuelViewState(
        duel: value,
        failure: decisionFailure,
      ),
      Failure(:final error) => DuelViewState(
        duel: error.code.isConnectionProblem ? known : null,
        failure: error,
      ),
    };
  }

  Future<void> decide(DuelDecision decision) async {
    if (state.isBusy) {
      return;
    }
    final before = state.duel;
    final actions = ref.read(duelActionsProvider);
    state = DuelViewState(duel: before, pending: decision);
    final result = await switch (decision) {
      DuelDecision.accept => actions.respond(key.duelId, isAccepted: true),
      DuelDecision.reject => actions.respond(key.duelId, isAccepted: false),
      DuelDecision.withdraw => actions.withdraw(key.duelId),
    };
    if (!ref.mounted) {
      return;
    }
    switch (result) {
      // The earlier actions no longer apply, so only a new state is shown.
      case Success():
        await _load(null);
      case Failure(:final error) when error.code.isOutcomeUnknown:
        state = DuelViewState(duel: before, failure: error);
      case Failure(:final error):
        await _load(before, decisionFailure: error);
    }
  }
}
