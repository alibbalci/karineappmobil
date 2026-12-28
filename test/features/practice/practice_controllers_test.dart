import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/app/di/auth_providers.dart';
import 'package:karine_app/app/di/practice_providers.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/practice/domain/entities/practice_session.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_review_controller.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_session_controller.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_setup_controller.dart';

import '../home/home_fakes.dart';
import 'practice_fakes.dart';

Failure<T> _failed<T>(AppErrorCode code, {String? activeSessionId}) =>
    Failure(AppFailure(code, activeSessionId: activeSessionId));

void main() {
  late FakePracticeRepository repository;
  late ProviderContainer container;

  setUp(() {
    var operations = 0;
    repository = FakePracticeRepository();
    container = ProviderContainer(
      overrides: [
        practiceRepositoryProvider.overrideWithValue(repository),
        operationIdProvider.overrideWithValue(() => 'op-${++operations}'),
      ],
    );
    addTearDown(container.dispose);
  });

  group('setup', () {
    late ProviderSubscription<PracticeSetupState> subscription;
    PracticeSetupState state() => subscription.read();
    PracticeSetupController controller() =>
        container.read(practiceSetupControllerProvider('uid-a').notifier);

    setUp(() {
      subscription = container.listen(
        practiceSetupControllerProvider('uid-a'),
        (_, _) {},
      );
    });

    // UI-PRACTICE-TC-001, TC-PRACTICE-001
    test('preselects only a listed course', () async {
      await controller().load(preselectedCourseId: 'missing');
      expect(state().course, isNull);
      expect(state().canStart, isFalse);

      await controller().load(preselectedCourseId: 'anayasa-hukuku');
      expect(state().course?.name, 'Anayasa Hukuku');
      expect(state().topicId, isNull);
      expect(state().requestedCount, 5);
      expect(state().questionCount, 12);
      expect(state().canStart, isTrue);
    });

    test('another course resets the topic', () async {
      await controller().load(preselectedCourseId: 'anayasa-hukuku');
      controller().selectTopic('topic-1');
      controller().selectRequestedCount(10);
      expect(state().questionCount, 3);
      await controller().selectCourse('medeni hukuk&1');
      expect(state().topicId, isNull);
      expect(state().requestedCount, 10);
      expect(state().questionCount, 0);
      expect(state().canStart, isFalse);
      expect(await controller().start(), isNull);
      expect(repository.count('start'), 0);
    });

    // UI-PRACTICE-TC-001
    test('drops the late topics of an earlier course', () async {
      await controller().load();
      final late = repository.gate = Completer();
      final first = controller().selectCourse('anayasa-hukuku');
      repository.gate = null;
      await controller().selectCourse('medeni hukuk&1');
      late.complete();
      await first;
      expect(state().courseId, 'medeni hukuk&1');
      expect(state().questionCount, 0);
      expect(state().isLoading, isFalse);
    });

    test('a refresh keeps the selection', () async {
      await controller().load(preselectedCourseId: 'anayasa-hukuku');
      controller().selectTopic('topic-2');
      await controller().load();
      expect(state().topicId, 'topic-2');
      expect(state().courseId, 'anayasa-hukuku');
    });

    test('starts once and sends exactly the selection', () async {
      await controller().load(preselectedCourseId: 'anayasa-hukuku');
      controller().selectTopic('topic-1');
      final gate = repository.gate = Completer();
      final start = controller().start();
      expect(state().isSending, isTrue);
      expect(await controller().start(), isNull);
      controller().selectRequestedCount(10);
      gate.complete();
      expect(await start, practiceIdA);
      expect(repository.calls.last, 'start anayasa-hukuku topic-1 5 op-1');
      expect(repository.count('start'), 1);
    });

    // API-PRACTICE-TC-019
    test('repeats an uncertain start with the same ID', () async {
      await controller().load(preselectedCourseId: 'anayasa-hukuku');
      repository.started = _failed(AppErrorCode.timeout);
      expect(await controller().start(), isNull);
      expect(state().isStartUncertain, isTrue);
      controller().selectRequestedCount(10);
      controller().selectTopic('topic-1');
      await controller().selectCourse('medeni hukuk&1');
      expect(state().courseId, 'anayasa-hukuku');

      repository.started = Success(sessionOf());
      expect(await controller().start(), practiceIdA);
      final starts = repository.calls.where((call) => call.startsWith('start'));
      expect(starts, List.filled(2, 'start anayasa-hukuku null 5 op-1'));
    });

    test('a new visit never repeats an old start', () async {
      await controller().load(preselectedCourseId: 'anayasa-hukuku');
      repository.started = _failed(AppErrorCode.timeout);
      await controller().start();
      subscription.close();
      await container.pump();
      subscription = container.listen(
        practiceSetupControllerProvider('uid-a'),
        (_, _) {},
      );
      expect(state().isStartUncertain, isFalse);
      await controller().load(preselectedCourseId: 'anayasa-hukuku');
      await controller().start();
      expect(repository.calls.last, endsWith('op-2'));
    });

    // UI-PRACTICE-TC-004
    test('ends the running session and starts nothing by itself', () async {
      await controller().load(preselectedCourseId: 'anayasa-hukuku');
      repository.started = _failed(
        AppErrorCode.activePracticeExists,
        activeSessionId: practiceIdA,
      );
      expect(await controller().start(), isNull);
      expect(state().failure?.activeSessionId, practiceIdA);
      expect(await controller().abandon(practiceIdA), isTrue);
      expect(state().wasAbandoned, isTrue);
      expect(state().courseId, 'anayasa-hukuku');
      expect(repository.count('start'), 1);

      repository.abandoned = _failed(AppErrorCode.invalidState);
      expect(await controller().abandon(practiceIdA), isFalse);
      expect(state().failure?.code, AppErrorCode.invalidState);
    });

    test('loads the catalog again when it was out of date', () async {
      await controller().load(preselectedCourseId: 'anayasa-hukuku');
      repository
        ..started = _failed(AppErrorCode.noEligibleQuestions)
        ..topics['anayasa-hukuku'] = _failed(AppErrorCode.networkUnavailable);
      await controller().start();
      await pumpEventQueue();
      expect(repository.count('courses'), 2);
      expect(state().topics, isNull);
      expect(state().canStart, isFalse);
    });

    test('a refused account keeps nothing', () async {
      await controller().load(preselectedCourseId: 'anayasa-hukuku');
      repository.started = _failed(AppErrorCode.accountSuspended);
      await controller().start();
      expect(state().isAccessLost, isTrue);
      expect(state().courses, isNull);
    });
  });

  group('session', () {
    const key = (uid: 'uid-a', sessionId: practiceIdA);
    late ProviderSubscription<PracticeSessionState> subscription;
    PracticeSessionState state() => subscription.read();
    PracticeSessionController controller() =>
        container.read(practiceSessionControllerProvider(key).notifier);

    setUp(() async {
      subscription = container.listen(
        practiceSessionControllerProvider(key),
        (_, _) {},
      );
      await controller().load();
    });

    // UI-PRACTICE-TC-006/007
    test('a choice stays local until it is locked', () async {
      await controller().lock();
      expect(repository.count('submit'), 0);
      controller()
        ..select(OptionKey.b)
        ..select(OptionKey.a)
        ..select(OptionKey.a);
      expect(state().selected, OptionKey.a);
      expect(state().session!.isOpen, isTrue);

      final gate = repository.gate = Completer();
      final lock = controller().lock();
      expect(state().pending, PracticeRequest.answer);
      expect(state().session!.lockedAnswer, isNull);
      controller().select(OptionKey.b);
      await controller().lock();
      await controller().leaveBlank();
      await controller().load();
      gate.complete();
      await lock;
      expect(repository.count('submit'), 1);
      expect(repository.calls.last, 'submit 0 A op-1');
      expect(state().session!.lockedAnswer!.result, AnswerResult.correct);
      expect(state().session!.summary.counts.correct, 1);

      controller().select(OptionKey.b);
      await controller().lock();
      expect(state().selected, isNull);
      expect(repository.count('submit'), 1);
    });

    test('blank sends no option even after a choice', () async {
      repository.submitted = Success(submittedOf(null));
      controller().select(OptionKey.c);
      await controller().leaveBlank();
      expect(repository.calls.last, 'submit 0 null op-1');
      expect(state().session!.lockedAnswer!.result, AnswerResult.blank);
    });

    // TC-PRACTICE-033
    test('repeats an uncertain answer with the same ID and option', () async {
      repository.submitted = _failed(AppErrorCode.networkUnavailable);
      controller().select(OptionKey.a);
      await controller().lock();
      expect(state().uncertain, PracticeRequest.answer);
      expect(state().session!.lockedAnswer, isNull);
      controller().select(OptionKey.b);
      await controller().leaveBlank();
      expect(state().selected, OptionKey.a);

      // The question is still open on the server, so it stays uncertain.
      await controller().load();
      expect(state().uncertain, PracticeRequest.answer);

      repository.submitted = Success(submittedOf(OptionKey.a));
      await controller().retry();
      final submits = repository.calls.where(
        (call) => call.startsWith('submit'),
      );
      expect(submits, List.filled(2, 'submit 0 A op-1'));
      expect(state().uncertain, isNull);
      expect(state().session!.lockedAnswer, isNotNull);
    });

    test('shows an uncertain answer that had arrived', () async {
      repository
        ..submitted = _failed(AppErrorCode.timeout)
        ..session = Success(sessionOf(locked: lockedOf(OptionKey.a)));
      controller().select(OptionKey.a);
      await controller().lock();
      await controller().load();
      expect(state().uncertain, isNull);
      expect(state().failure, isNull);
      expect(state().session!.lockedAnswer, isNotNull);
    });

    // UI-PRACTICE-TC-020
    test('shows the answer that another device has locked', () async {
      repository
        ..submitted = _failed(AppErrorCode.answerAlreadyLocked)
        ..session = Success(sessionOf(locked: lockedOf(OptionKey.b)));
      controller().select(OptionKey.a);
      await controller().lock();
      expect(state().session!.lockedAnswer!.selected, OptionKey.b);
      expect(state().wasReplaced, isTrue);
      expect(state().selected, isNull);
      expect(state().failure, isNull);
    });

    test('advances only a locked question and clears the choice', () async {
      await controller().advance();
      expect(repository.count('advance'), 0);
      controller().select(OptionKey.a);
      await controller().lock();
      repository.advanced = _failed(AppErrorCode.temporarilyUnavailable);
      await controller().advance();
      expect(state().uncertain, PracticeRequest.advance);
      repository.advanced = Success(sessionOf(index: 1));
      await controller().retry();
      expect(repository.calls.sublist(repository.calls.length - 2), [
        'advance 0 op-2',
        'advance 0 op-2',
      ]);
      expect(state().session!.currentIndex, 1);
      expect(state().session!.isOpen, isTrue);
      expect(state().selected, isNull);
    });

    // UI-PRACTICE-TC-011
    test('two taps on the last step finish the session once', () async {
      repository.session = Success(
        sessionOf(index: 2, locked: lockedOf(OptionKey.a)),
      );
      await controller().load();
      repository.advanced = Success(endedOf(PracticeStatus.completed));
      await Future.wait([controller().advance(), controller().advance()]);
      await controller().advance();
      expect(repository.count('advance'), 1);
      expect(state().session!.isActive, isFalse);
    });

    test('a refresh keeps the choice of the same open question', () async {
      controller().select(OptionKey.d);
      await controller().load();
      expect(state().selected, OptionKey.d);
      repository.session = Success(sessionOf(index: 1));
      await controller().load();
      expect(state().selected, isNull);
    });

    // UI-PRACTICE-TC-025
    test('removes everything that may not be shown any more', () async {
      for (final code in [
        AppErrorCode.contentWithdrawn,
        AppErrorCode.accessDenied,
        AppErrorCode.resourceNotFound,
        AppErrorCode.accountSuspended,
      ]) {
        repository.session = Success(sessionOf());
        await controller().load();
        expect(state().session, isNotNull);
        repository.session = _failed(code);
        await controller().load();
        expect(state().session, isNull, reason: code.name);
        expect(state().failure?.code, code);
      }
      expect(state().isAccessLost, isTrue);
    });

    test('an answer after the page has closed changes nothing', () async {
      controller().select(OptionKey.a);
      final gate = repository.gate = Completer();
      final lock = controller().lock();
      subscription.close();
      await container.pump();
      gate.complete();
      await lock;
      final other = container.listen(
        practiceSessionControllerProvider((
          uid: 'uid-b',
          sessionId: practiceIdA,
        )),
        (_, _) {},
      );
      expect(other.read().session, isNull);
    });
  });

  group('review', () {
    const key = (uid: 'uid-a', sessionId: practiceIdA);

    test('keeps a loaded result only without a connection', () async {
      final subscription = container.listen(
        practiceReviewControllerProvider(key),
        (_, _) {},
      );
      final controller = container.read(
        practiceReviewControllerProvider(key).notifier,
      );
      await Future.wait([controller.load(), controller.load()]);
      expect(repository.count('review'), 1);
      expect(subscription.read().review, isNotNull);

      repository.review = _failed(AppErrorCode.networkUnavailable);
      await controller.load();
      expect(subscription.read().review, isNotNull);

      repository.review = _failed(AppErrorCode.invalidState);
      await controller.load();
      expect(subscription.read().review, isNull);
      expect(subscription.read().isStillActive, isTrue);
    });
  });

  test('the history is read page by page', () async {
    final result = await container.read(getPracticeHistoryProvider)(
      cursor: practiceIdA,
    );
    expect(result, isA<Success<Object>>());
    expect(repository.calls, ['history $practiceIdA']);
  });
}
