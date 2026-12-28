import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/duel_providers.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';

final class DuelLobbyState {
  const DuelLobbyState({
    this.lobby,
    this.failure,
    this.isLoading = false,
    this.history,
    this.historyFailure,
    this.isHistoryLoading = false,
  });

  final DuelLobby? lobby;

  /// The result of the last finished load; null when it succeeded.
  final AppFailure? failure;
  final bool isLoading;

  /// The finished duels. They fail on their own, so a missing history never
  /// hides a running duel.
  final DuelHistoryPage? history;
  final AppFailure? historyFailure;
  final bool isHistoryLoading;

  bool get isAccessLost =>
      (failure?.code.isAccessRefusal ?? false) ||
      (historyFailure?.code.isAccessRefusal ?? false);

  DuelLobbyState _withLobby({
    DuelLobby? lobby,
    AppFailure? failure,
    bool isLoading = false,
  }) => DuelLobbyState(
    lobby: lobby,
    failure: failure,
    isLoading: isLoading,
    history: history,
    historyFailure: historyFailure,
    isHistoryLoading: isHistoryLoading,
  );

  DuelLobbyState _withHistory({
    DuelHistoryPage? history,
    AppFailure? failure,
    bool isLoading = false,
  }) => DuelLobbyState(
    lobby: lobby,
    failure: this.failure,
    isLoading: this.isLoading,
    history: history,
    historyFailure: failure,
    isHistoryLoading: isLoading,
  );
}

final duelLobbyControllerProvider = NotifierProvider.autoDispose
    .family<DuelLobbyController, DuelLobbyState, String>(
      DuelLobbyController.new,
    );

/// The running and finished duels of the account [uid].
final class DuelLobbyController extends Notifier<DuelLobbyState> {
  DuelLobbyController(this.uid);

  final String uid;

  @override
  DuelLobbyState build() => const DuelLobbyState();

  /// Loads the first page again; a running load is not repeated.
  Future<void> load() => _loadLobby(isMore: false);

  Future<void> loadMoreInvites() => _loadLobby(isMore: true);

  Future<void> loadHistory() => _loadHistory(isMore: false);

  Future<void> loadMoreHistory() => _loadHistory(isMore: true);

  Future<void> _loadLobby({required bool isMore}) async {
    final before = state.lobby;
    final cursor = isMore ? before?.incomingNextCursor : null;
    if (state.isLoading || (isMore && cursor == null)) {
      return;
    }
    state = state._withLobby(
      lobby: before,
      failure: state.failure,
      isLoading: true,
    );
    final result = await ref.read(duelRepositoryProvider).getLobby(cursor);
    if (!ref.mounted) {
      return;
    }
    state = switch (result) {
      Success(:final value) => state._withLobby(
        lobby: isMore ? before!.withMoreIncoming(value) : value,
      ),
      Failure(:final error) => state._withLobby(
        lobby: error.code.isAccessRefusal ? null : before,
        failure: error,
      ),
    };
  }

  Future<void> _loadHistory({required bool isMore}) async {
    final before = state.history;
    final cursor = isMore ? before?.nextCursor : null;
    if (state.isHistoryLoading || (isMore && cursor == null)) {
      return;
    }
    state = state._withHistory(history: before, isLoading: true);
    final result = await ref.read(duelRepositoryProvider).getHistory(cursor);
    if (!ref.mounted) {
      return;
    }
    state = switch (result) {
      Success(:final value) => state._withHistory(
        history: isMore ? before!.followedBy(value) : value,
      ),
      Failure(:final error) => state._withHistory(
        history: error.code.isAccessRefusal ? null : before,
        failure: error,
      ),
    };
  }
}
