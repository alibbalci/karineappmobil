import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/league_providers.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/league/domain/entities/league.dart';

final class LeagueState {
  const LeagueState({
    this.uid,
    this.overview,
    this.receivedAt = Duration.zero,
    this.failure,
    this.isLoading = false,
  });

  /// The account that [overview] belongs to; null before the first load.
  final String? uid;
  final LeagueOverview? overview;

  /// When [overview] arrived, on the device's monotonic clock.
  final Duration receivedAt;

  /// The result of the last finished load; null when it succeeded.
  final AppFailure? failure;
  final bool isLoading;

  bool get isOffline => failure?.code.isConnectionProblem ?? false;
  bool get isAccessLost => failure?.code.isAccessRefusal ?? false;

  /// The rest of the shown week at the monotonic time [now], never below
  /// zero. Changing the device's date does not change it.
  Duration remainingAt(Duration now) {
    final overview = this.overview;
    if (overview == null) {
      return Duration.zero;
    }
    final remaining =
        overview.season.endsAt.difference(overview.serverTime) -
        (now - receivedAt);
    return remaining.isNegative ? Duration.zero : remaining;
  }
}

final leagueControllerProvider =
    NotifierProvider<LeagueController, LeagueState>(LeagueController.new);

/// Holds the league of one account in memory only.
final class LeagueController extends Notifier<LeagueState> {
  Future<void>? _running;

  /// Grows whenever the account changes; an older answer is dropped.
  int _generation = 0;

  @override
  LeagueState build() => const LeagueState();

  /// Loads the league of [uid] and asks for a missing membership.
  Future<void> load(String uid) =>
      _share(uid, () => ref.read(leagueActionsProvider).open(uid));

  /// Asks for the membership that the server has just reported as missing.
  Future<void> enroll(String uid) =>
      _share(uid, () => ref.read(leagueActionsProvider).ensure(uid));

  void clear() {
    _generation++;
    _running = null;
    state = const LeagueState();
  }

  /// At most one request runs; a later caller waits for the same answer.
  Future<void> _share(
    String uid,
    Future<Result<LeagueOverview>> Function() send,
  ) {
    if (state.uid != uid) {
      clear();
    }
    return _running ??= _load(uid, send);
  }

  Future<void> _load(
    String uid,
    Future<Result<LeagueOverview>> Function() send,
  ) async {
    final generation = _generation;
    final before = state;
    state = LeagueState(
      uid: uid,
      overview: before.overview,
      receivedAt: before.receivedAt,
      failure: before.failure,
      isLoading: true,
    );
    final result = await send();
    if (!ref.mounted || generation != _generation) {
      return;
    }
    _running = null;
    state = switch (result) {
      Success(:final value) => LeagueState(
        uid: uid,
        overview: value,
        receivedAt: ref.read(leagueClockProvider)(),
      ),
      Failure(:final error) => LeagueState(
        uid: uid,
        overview: error.code.isAccessRefusal ? null : before.overview,
        receivedAt: before.receivedAt,
        failure: error,
      ),
    };
  }
}
