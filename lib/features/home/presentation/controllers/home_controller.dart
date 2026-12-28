import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/home_providers.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/home/domain/entities/home_overview.dart';

final class HomeState {
  const HomeState({
    this.uid,
    this.overview,
    this.failure,
    this.isLoading = false,
  });

  /// The account that [overview] belongs to; null before the first load.
  final String? uid;
  final HomeOverview? overview;

  /// The result of the last finished load; null when it succeeded.
  final AppFailure? failure;
  final bool isLoading;

  bool get isOffline => failure?.code.isConnectionProblem ?? false;

  /// Whether the server refused the account, so access must be checked.
  bool get isAccessLost => failure?.code.isAccessRefusal ?? false;
}

final homeControllerProvider = NotifierProvider<HomeController, HomeState>(
  HomeController.new,
);

/// Holds the summary of one account in memory only.
final class HomeController extends Notifier<HomeState> {
  Future<void>? _running;

  /// Grows whenever the account changes; an older answer is dropped.
  int _generation = 0;

  /// A count that arrived while a load was running, so it is the newer one.
  int? _newerUnreadCount;

  @override
  HomeState build() => const HomeState();

  /// Loads or refreshes the summary of [uid]; a running load is shared.
  Future<void> load(String uid) {
    if (state.uid != uid) {
      clear();
    }
    return _running ??= _load(uid);
  }

  /// Loads again for the current account, if there is one.
  Future<void> refresh() async {
    if (state.uid case final uid?) {
      await load(uid);
    }
  }

  /// Takes over the unread count that the server gave with another answer.
  void applyUnreadCount(String uid, int unreadCount) {
    final overview = state.overview;
    if (state.uid != uid) {
      return;
    }
    if (state.isLoading) {
      _newerUnreadCount = unreadCount;
    }
    if (overview != null && overview.unreadNotificationCount != unreadCount) {
      state = HomeState(
        uid: uid,
        overview: overview.withUnreadCount(unreadCount),
        failure: state.failure,
        isLoading: state.isLoading,
      );
    }
  }

  void clear() {
    _generation++;
    _running = null;
    state = const HomeState();
  }

  Future<void> _load(String uid) async {
    final generation = _generation;
    _newerUnreadCount = null;
    state = HomeState(
      uid: uid,
      overview: state.overview,
      failure: state.failure,
      isLoading: true,
    );
    final result = await ref.read(getHomeOverviewProvider)();
    if (!ref.mounted || generation != _generation) {
      return;
    }
    _running = null;
    switch (result) {
      case Success(value: final overview):
        state = HomeState(
          uid: uid,
          overview: switch (_newerUnreadCount) {
            final count? => overview.withUnreadCount(count),
            null => overview,
          },
        );
      case Failure(:final error):
        final failed = HomeState(uid: uid, failure: error);
        state = failed.isAccessLost
            ? failed
            : HomeState(uid: uid, overview: state.overview, failure: error);
    }
  }
}
