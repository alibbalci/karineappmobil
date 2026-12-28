import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/profile_providers.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/profile/domain/entities/achievements.dart';
import 'package:karine_app/features/profile/domain/entities/profile_overview.dart';

/// One answer of the server with the state of its newest request.
final class Loadable<T extends Object> {
  const Loadable({this.value, this.failure, this.isLoading = false});

  /// Stays while a later request runs or fails.
  final T? value;

  /// The result of the last finished load; null when it succeeded.
  final AppFailure? failure;
  final bool isLoading;

  bool get isOffline => failure?.code.isConnectionProblem ?? false;

  Loadable<T> get loading =>
      Loadable(value: value, failure: failure, isLoading: true);

  Loadable<T> after(Result<T> result) => switch (result) {
    Success(:final value) => Loadable(value: value),
    Failure(:final error) => Loadable(value: value, failure: error),
  };
}

final class ProfileState {
  const ProfileState({
    this.uid,
    this.overview = const Loadable(),
    this.achievements = const Loadable(),
    this.isSaving = false,
    this.saveFailure,
    this.isAccessLost = false,
  });

  /// The account that everything here belongs to; null before the first load.
  final String? uid;
  final Loadable<ProfileOverview> overview;

  /// Fails on its own, so missing badges never hide the statistics.
  final Loadable<Achievements> achievements;
  final bool isSaving;

  /// Why the last change of the name failed.
  final AppFailure? saveFailure;

  /// Whether the server refused the account; no private data is left then.
  final bool isAccessLost;

  ProfileState _with({
    Loadable<ProfileOverview>? overview,
    Loadable<Achievements>? achievements,
    bool? isSaving,
    AppFailure? Function()? saveFailure,
  }) => ProfileState(
    uid: uid,
    overview: overview ?? this.overview,
    achievements: achievements ?? this.achievements,
    isSaving: isSaving ?? this.isSaving,
    saveFailure: saveFailure == null ? this.saveFailure : saveFailure(),
  );
}

final profileControllerProvider =
    NotifierProvider<ProfileController, ProfileState>(ProfileController.new);

/// Holds the private profile of one account in memory only.
final class ProfileController extends Notifier<ProfileState> {
  Future<void>? _overviewLoad;
  Future<void>? _achievementLoad;

  /// Grows whenever the account changes; an older answer is dropped.
  int _generation = 0;

  /// Grows with every overview request; only the newest answer counts.
  int _overviewRequest = 0;

  @override
  ProfileState build() => const ProfileState();

  /// Loads both parts for [uid]; a running load is shared.
  Future<void> load(String uid) =>
      Future.wait([loadOverview(uid), loadAchievements(uid)]);

  Future<void> loadOverview(String uid) {
    _bind(uid);
    return _overviewLoad ??= _loadOverview();
  }

  Future<void> loadAchievements(String uid) {
    _bind(uid);
    return _achievementLoad ??= _loadAchievements();
  }

  /// Saves the two names; true once the server has them.
  Future<bool> saveName(String uid, ProfileName name) async {
    _bind(uid);
    if (state.isSaving) {
      return false;
    }
    final generation = _generation;
    state = state._with(isSaving: true, saveFailure: () => null);
    final result = await ref.read(updateProfileNameProvider)(uid, name);
    if (!_isCurrent(generation)) {
      return false;
    }
    switch (result) {
      case Success(value: final saved):
        final overview = state.overview;
        state = state._with(
          isSaving: false,
          overview: Loadable(
            value: overview.value?.withName(saved),
            failure: overview.failure,
          ),
        );
        // A request from before the change could still bring the old name.
        _overviewLoad = _loadOverview();
        unawaited(_overviewLoad);
        return true;
      case Failure(:final error):
        if (!_refuse(error)) {
          state = state._with(isSaving: false, saveFailure: () => error);
        }
        return false;
    }
  }

  void forgetSaveFailure() {
    if (state.saveFailure != null) {
      state = state._with(saveFailure: () => null);
    }
  }

  void clear() {
    _reset();
    state = const ProfileState();
  }

  void _reset() {
    _generation++;
    _overviewLoad = null;
    _achievementLoad = null;
  }

  void _bind(String uid) {
    if (state.uid != uid) {
      _reset();
      state = ProfileState(uid: uid);
    }
  }

  bool _isCurrent(int generation) => ref.mounted && generation == _generation;

  /// Drops everything private when the server withdrew the access.
  bool _refuse(AppFailure failure) {
    if (failure.code.isAccessRefusal) {
      _reset();
      state = const ProfileState(isAccessLost: true);
      return true;
    }
    return false;
  }

  Future<void> _loadOverview() async {
    final generation = _generation;
    final request = ++_overviewRequest;
    state = state._with(overview: state.overview.loading);
    final result = await ref.read(profileRepositoryProvider).getOverview();
    if (!_isCurrent(generation) || request != _overviewRequest) {
      return;
    }
    _overviewLoad = null;
    if (result case Failure(:final error) when _refuse(error)) {
      return;
    }
    state = state._with(overview: state.overview.after(result));
  }

  Future<void> _loadAchievements() async {
    final generation = _generation;
    state = state._with(achievements: state.achievements.loading);
    final result = await ref.read(profileRepositoryProvider).getAchievements();
    if (!_isCurrent(generation)) {
      return;
    }
    _achievementLoad = null;
    if (result case Failure(:final error) when _refuse(error)) {
      return;
    }
    state = state._with(achievements: state.achievements.after(result));
  }
}
