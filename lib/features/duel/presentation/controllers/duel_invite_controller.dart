import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/duel_providers.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/usecases/duel_actions.dart';

enum DuelInviteTask { search, send }

final class DuelInviteState {
  const DuelInviteState({
    this.courses,
    this.coursesFailure,
    this.courseId,
    this.username = '',
    this.opponent,
    this.pending,
    this.failure,
  });

  /// Null before the first answer.
  final List<DuelCourse>? courses;
  final AppFailure? coursesFailure;
  final String? courseId;
  final String username;

  /// The account found for exactly [username].
  final DuelOpponent? opponent;
  final DuelInviteTask? pending;

  /// The result of the last search or invitation.
  final AppFailure? failure;

  DuelCourse? get course {
    for (final course in courses ?? const <DuelCourse>[]) {
      if (course.courseId == courseId) {
        return course;
      }
    }
    return null;
  }

  bool get canSearch => pending == null && isDuelUsername(username);
  bool get canSend =>
      pending == null &&
      opponent != null &&
      (course?.hasEnoughQuestions ?? false);
  bool get isAccessLost => failure?.code.isAccessRefusal ?? false;

  DuelInviteState _copy({
    List<DuelCourse>? courses,
    AppFailure? coursesFailure,
    String? courseId,
    DuelOpponent? opponent,
    DuelInviteTask? pending,
    AppFailure? failure,
  }) => DuelInviteState(
    courses: courses ?? this.courses,
    coursesFailure: coursesFailure,
    courseId: courseId ?? this.courseId,
    username: username,
    opponent: opponent ?? this.opponent,
    pending: pending,
    failure: failure,
  );
}

final duelInviteControllerProvider = NotifierProvider.autoDispose
    .family<DuelInviteController, DuelInviteState, String>(
      DuelInviteController.new,
    );

/// The form for a new invitation by the account [uid].
final class DuelInviteController extends Notifier<DuelInviteState> {
  DuelInviteController(this.uid);

  final String uid;

  /// Grows with every new name; the answer for an older one is dropped.
  int _generation = 0;

  @override
  DuelInviteState build() => const DuelInviteState();

  Future<void> loadCourses() async {
    final result = await ref.read(duelCoursesProvider)();
    if (!ref.mounted) {
      return;
    }
    state = switch (result) {
      Success(:final value) => state._copy(
        courses: value,
        pending: state.pending,
        failure: state.failure,
      ),
      Failure(:final error) => state._copy(
        coursesFailure: error,
        pending: state.pending,
        failure: state.failure,
      ),
    };
  }

  void selectCourse(String courseId) {
    if (state.pending != DuelInviteTask.send) {
      state = state._copy(courseId: courseId, pending: state.pending);
    }
  }

  void changeUsername(String username) {
    if (state.pending == DuelInviteTask.send || username == state.username) {
      return;
    }
    _generation++;
    state = DuelInviteState(
      courses: state.courses,
      coursesFailure: state.coursesFailure,
      courseId: state.courseId,
      username: username,
    );
  }

  Future<void> search() async {
    if (!state.canSearch) {
      return;
    }
    final generation = _generation;
    state = state._copy(pending: DuelInviteTask.search);
    final result = await ref
        .read(duelRepositoryProvider)
        .findOpponent(state.username);
    if (!ref.mounted || generation != _generation) {
      return;
    }
    state = switch (result) {
      Success(:final value) => state._copy(opponent: value),
      Failure(:final error) => state._copy(failure: error),
    };
  }

  /// Returns the ID of the new duel, or null with the reason in the state.
  Future<String?> send() async {
    final before = state;
    if (!before.canSend) {
      return null;
    }
    state = before._copy(pending: DuelInviteTask.send);
    final result = await ref
        .read(duelActionsProvider)
        .invite(
          uid: uid,
          opponent: before.opponent!,
          courseId: before.courseId!,
        );
    if (!ref.mounted) {
      return null;
    }
    switch (result) {
      case Success(:final value):
        state = state._copy();
        return value.duelId;
      case Failure(:final error):
        state = state._copy(failure: error);
        return null;
    }
  }
}
