import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/league_providers.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/league/domain/entities/league.dart';

final class LeagueHistoryState {
  const LeagueHistoryState({
    this.history,
    this.failure,
    this.isLoading = false,
  });

  /// Null before the first answer.
  final LeagueHistory? history;

  /// The result of the last finished load; null when it succeeded.
  final AppFailure? failure;
  final bool isLoading;

  bool get isAccessLost => failure?.code.isAccessRefusal ?? false;
}

final leagueHistoryControllerProvider = NotifierProvider.autoDispose
    .family<LeagueHistoryController, LeagueHistoryState, String>(
      LeagueHistoryController.new,
    );

/// The closed weeks of the account [uid].
final class LeagueHistoryController extends Notifier<LeagueHistoryState> {
  LeagueHistoryController(this.uid);

  final String uid;

  @override
  LeagueHistoryState build() => const LeagueHistoryState();

  /// Loads the first page again; a running load is not repeated.
  Future<void> load() => _load(isMore: false);

  Future<void> loadMore() => _load(isMore: true);

  Future<void> _load({required bool isMore}) async {
    final before = state.history;
    final cursor = isMore ? before?.nextCursor : null;
    if (state.isLoading || (isMore && cursor == null)) {
      return;
    }
    state = LeagueHistoryState(
      history: before,
      failure: state.failure,
      isLoading: true,
    );
    final result = await ref.read(leagueRepositoryProvider).getHistory(cursor);
    if (!ref.mounted) {
      return;
    }
    state = switch (result) {
      Success(:final value) => LeagueHistoryState(
        history: isMore ? before!.followedBy(value) : value,
      ),
      // Closed weeks never change, so the known ones stay.
      Failure(:final error) => LeagueHistoryState(
        history: error.code.isAccessRefusal ? null : before,
        failure: error,
      ),
    };
  }
}
