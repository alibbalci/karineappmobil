import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/practice_providers.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/practice/domain/entities/practice_catalog.dart';

final class PracticeSetupState {
  const PracticeSetupState({
    this.courses,
    this.courseId,
    this.topics,
    this.topicId,
    this.requestedCount = 5,
    this.failure,
    this.isLoading = false,
    this.isSending = false,
    this.isStartUncertain = false,
    this.wasAbandoned = false,
  });

  /// Null before the first answer.
  final CourseCatalog? courses;
  final String? courseId;

  /// The topics of [courseId]; null until they are known.
  final TopicCatalog? topics;

  /// Null for all topics.
  final String? topicId;
  final int requestedCount;
  final AppFailure? failure;
  final bool isLoading;

  /// Whether a start or an abandon is on its way.
  final bool isSending;

  /// Whether a session may exist already, so only the same request may be
  /// repeated.
  final bool isStartUncertain;

  /// Whether the previous session has just been ended here.
  final bool wasAbandoned;

  PracticeCourse? get course {
    for (final course in courses?.courses ?? const <PracticeCourse>[]) {
      if (course.courseId == courseId) {
        return course;
      }
    }
    return null;
  }

  /// The usable questions of the selection; null while unknown.
  int? get questionCount => topics?.questionCountOf(topicId);

  bool get isAccessLost => failure?.code.isAccessRefusal ?? false;
  bool get canEdit => !isLoading && !isSending && !isStartUncertain;
  bool get canStart => !isLoading && !isSending && (questionCount ?? 0) > 0;
}

final practiceSetupControllerProvider = NotifierProvider.autoDispose
    .family<PracticeSetupController, PracticeSetupState, String>(
      PracticeSetupController.new,
    );

/// The selection of one account; it lives as long as its page.
final class PracticeSetupController extends Notifier<PracticeSetupState> {
  PracticeSetupController(this.uid);

  final String uid;

  /// Grows with every load; an older answer is dropped.
  int _generation = 0;

  @override
  PracticeSetupState build() {
    // An unanswered start of an earlier visit must not bring back a session
    // that has ended since. The server refuses a second running one.
    ref.read(startPracticeSessionProvider).forget();
    return const PracticeSetupState();
  }

  /// Loads the courses again and then the topics of the selected course, or
  /// of [preselectedCourseId] if the server still lists it.
  Future<void> load({String? preselectedCourseId}) async {
    if (!state.isSending && !state.isStartUncertain) {
      await _loadCourses(preselectedCourseId ?? state.courseId);
    }
  }

  Future<void> selectCourse(String courseId) async {
    // Another course may be picked while the topics of the last one load.
    if (state.isSending || state.isStartUncertain || state.courses == null) {
      return;
    }
    await _loadTopics(courseId);
  }

  void selectTopic(String? topicId) {
    if (state.canEdit && state.topics != null) {
      state = _selection(topicId: topicId);
    }
  }

  void selectRequestedCount(int requestedCount) {
    if (state.canEdit) {
      state = _selection(
        topicId: state.topicId,
        requestedCount: requestedCount,
      );
    }
  }

  /// Returns the ID of the new session, or null with the reason in the state.
  Future<String?> start() async {
    final before = state;
    final courseId = before.courseId;
    if (!before.canStart || courseId == null) {
      return null;
    }
    state = _selection(
      topicId: before.topicId,
      isSending: true,
      isStartUncertain: before.isStartUncertain,
    );
    final result = await ref.read(startPracticeSessionProvider)(
      uid: uid,
      courseId: courseId,
      topicId: before.topicId,
      requestedCount: before.requestedCount,
    );
    if (!ref.mounted) {
      return null;
    }
    switch (result) {
      case Success(value: final session):
        state = _selection(topicId: state.topicId);
        return session.summary.sessionId;
      case Failure(:final error):
        _failAction(error, isStartUncertain: error.code.isOutcomeUnknown);
        return null;
    }
  }

  /// Ends another session; true when it has ended and the form stays.
  Future<bool> abandon(String sessionId) async {
    if (state.isSending) {
      return false;
    }
    state = _selection(topicId: state.topicId, isSending: true);
    final result = await ref.read(abandonPracticeSessionProvider)(sessionId);
    if (!ref.mounted) {
      return false;
    }
    switch (result) {
      case Success():
        state = _selection(topicId: state.topicId, wasAbandoned: true);
        return true;
      case Failure(:final error):
        _failAction(error);
        return false;
    }
  }

  /// The [reason] of a reload stays visible after it.
  Future<void> _loadCourses(String? courseId, {AppFailure? reason}) async {
    final before = state;
    final generation = ++_generation;
    state = PracticeSetupState(
      courses: before.courses,
      courseId: before.courseId,
      topics: before.topics,
      topicId: before.topicId,
      requestedCount: before.requestedCount,
      failure: reason,
      isLoading: true,
    );
    final result = await ref.read(getPracticeCatalogProvider).courses();
    if (_isOutdated(generation)) {
      return;
    }
    switch (result) {
      case Failure(:final error):
        _failLoad(error);
      case Success(value: final courses):
        final isListed = courses.courses.any(
          (course) => course.courseId == courseId,
        );
        state = PracticeSetupState(
          courses: courses,
          requestedCount: before.requestedCount,
          failure: reason,
        );
        if (isListed) {
          await _loadTopics(
            courseId!,
            topicId: courseId == before.courseId ? before.topicId : null,
            reason: reason,
          );
        }
    }
  }

  Future<void> _loadTopics(
    String courseId, {
    String? topicId,
    AppFailure? reason,
  }) async {
    final generation = ++_generation;
    final before = state;
    state = PracticeSetupState(
      courses: before.courses,
      courseId: courseId,
      requestedCount: before.requestedCount,
      failure: reason,
      isLoading: true,
    );
    final result = await ref
        .read(getPracticeCatalogProvider)
        .topicsOf(courseId);
    if (_isOutdated(generation)) {
      return;
    }
    switch (result) {
      case Failure(:final error):
        _failLoad(error);
      case Success(value: final topics):
        final isListed = topics.topics.any((topic) => topic.topicId == topicId);
        state = PracticeSetupState(
          courses: before.courses,
          courseId: courseId,
          topics: topics,
          topicId: isListed ? topicId : null,
          requestedCount: before.requestedCount,
          failure: reason,
        );
    }
  }

  bool _isOutdated(int generation) => !ref.mounted || generation != _generation;

  void _failLoad(AppFailure error) {
    // The old counts would allow a start that the server has not confirmed.
    state = error.code.isAccessRefusal
        ? PracticeSetupState(failure: error)
        : PracticeSetupState(
            courses: state.courses,
            courseId: state.courseId,
            requestedCount: state.requestedCount,
            failure: error,
          );
  }

  void _failAction(AppFailure error, {bool isStartUncertain = false}) {
    if (error.code.isAccessRefusal) {
      state = PracticeSetupState(failure: error);
      return;
    }
    state = _selection(
      topicId: state.topicId,
      failure: error,
      isStartUncertain: isStartUncertain,
    );
    // The offered catalog was out of date.
    if (error.code == AppErrorCode.noEligibleQuestions ||
        error.code == AppErrorCode.resourceNotFound) {
      unawaited(_loadCourses(state.courseId, reason: error));
    }
  }

  /// The current form with a new selection and without the last outcome.
  PracticeSetupState _selection({
    required String? topicId,
    int? requestedCount,
    AppFailure? failure,
    bool isSending = false,
    bool isStartUncertain = false,
    bool wasAbandoned = false,
  }) => PracticeSetupState(
    courses: state.courses,
    courseId: state.courseId,
    topics: state.topics,
    topicId: topicId,
    requestedCount: requestedCount ?? state.requestedCount,
    failure: failure,
    isSending: isSending,
    isStartUncertain: isStartUncertain,
    wasAbandoned: wasAbandoned,
  );
}
