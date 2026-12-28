import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/app/di/auth_providers.dart';
import 'package:karine_app/app/di/duel_providers.dart';
import 'package:karine_app/app/di/practice_providers.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_state.dart';
import 'package:karine_app/features/duel/domain/entities/ranked_queue.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_invite_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_lobby_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_play_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_result_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/ranked_queue_controller.dart';

import '../practice/practice_fakes.dart';
import 'duel_fakes.dart';

const _key = (uid: 'uid-a', duelId: duelIdA);

/// Runs [body] on fake time; the monotonic clock follows it.
void _testPlay(
  String name,
  Future<void> Function(
    WidgetTester tester,
    DuelPlayController controller,
    DuelPlayState Function() state,
  )
  body, {
  required void Function(FakeDuelRepository duel) script,
  required FakeDuelRepository Function() repository,
  required List<DuelPlayPhase> phases,
}) => testWidgets(name, (tester) async {
  script(repository());
  final started = tester.binding.clock.now();
  var operations = 0;
  final container = ProviderContainer(
    overrides: [
      duelRepositoryProvider.overrideWithValue(repository()),
      operationIdProvider.overrideWithValue(() => 'op-${++operations}'),
      monotonicClockProvider.overrideWithValue(
        () => tester.binding.clock.now().difference(started),
      ),
    ],
  );
  final subscription = container.listen(
    duelPlayControllerProvider(_key),
    (_, state) => phases.add(state.phase),
  );
  await body(
    tester,
    container.read(duelPlayControllerProvider(_key).notifier),
    subscription.read,
  );
  container.dispose();
});

void main() {
  late FakeDuelRepository repository;

  setUp(() => repository = FakeDuelRepository());

  group('play', () {
    final phases = <DuelPlayPhase>[];
    void testPlay(
      String name,
      void Function(FakeDuelRepository duel) script,
      Future<void> Function(
        WidgetTester tester,
        DuelPlayController controller,
        DuelPlayState Function() state,
      )
      body,
    ) => _testPlay(
      name,
      body,
      script: script,
      repository: () => repository,
      phases: phases,
    );

    // UI-DUEL-TC-017, TC-DUEL-013
    testPlay(
      'opens one question after the other and leaves when done',
      (duel) => duel
        ..states = [Success(betweenOf(3)), Success(completedOf())]
        ..opened = [Success(openOf(3)), Success(openOf(4))],
      (tester, controller, state) async {
        await controller.load();
        expect(state().phase, DuelPlayPhase.answering);
        expect(repository.last('open'), 'open 3 op-1');

        repository.gate = Completer();
        unawaited(controller.answer(OptionKey.b));
        await tester.pump();
        expect(state().phase, DuelPlayPhase.submitting);
        expect(state().selected, OptionKey.b);
        repository.gate!.complete();
        repository.gate = null;
        await tester.pump();
        expect(repository.last('submit'), 'submit 3 B op-2');
        expect(repository.last('open'), 'open 4 op-3');
        expect(state().duel?.currentIndex, 4);
        expect(state().selected, isNull);

        await controller.answer(OptionKey.a);
        expect(state().exit, DuelPlayExit.wait);
        expect(state().duel, isNull);
      },
    );

    testPlay(
      'shows a neutral lock until the next question is there',
      (duel) => duel
        ..states = [Success(openOf(0))]
        ..opened = [Success(openOf(1))],
      (tester, controller, state) async {
        await controller.load();
        phases.clear();
        await controller.answer(OptionKey.c);
        expect(phases, [
          DuelPlayPhase.submitting,
          DuelPlayPhase.locked,
          DuelPlayPhase.answering,
        ]);
        expect(repository.count('state'), 1);
      },
    );

    // UI-DUEL-TC-015
    testPlay(
      'two quick choices send one answer',
      (duel) => duel.states = [Success(openOf(0))],
      (tester, controller, state) async {
        await controller.load();
        repository.gate = Completer();
        unawaited(controller.answer(OptionKey.a));
        unawaited(controller.answer(OptionKey.b));
        await tester.pump();
        expect(repository.count('submit'), 1);
        expect(state().selected, OptionKey.a);
        repository.gate!.complete();
        await tester.pump();
      },
    );

    // UI-DUEL-TC-013: the deadline comes from the server, never a new 30 s.
    testPlay(
      'a return to the open question does not reset its time',
      (duel) => duel.states = [
        Success(openOf(0)),
        Success(openOf(0, secondsLeft: 12)),
      ],
      (tester, controller, state) async {
        await controller.load();
        expect(state().timer?.secondsAt(Duration.zero), 30);
        await tester.pump(const Duration(seconds: 5));
        await controller.load();
        final now = const Duration(seconds: 5);
        expect(state().timer?.secondsAt(now), 12);
        expect(state().timer?.fractionAt(now), closeTo(0.4, 0.001));
        expect(repository.count('open'), 0);
      },
    );

    // UI-DUEL-TC-014
    testPlay(
      'at zero it locks, syncs and goes on without inventing a result',
      (duel) => duel
        ..states = [Success(openOf(0, secondsLeft: 3)), Success(expiredOf(0))]
        ..synced = [Success(betweenOf(1))]
        ..opened = [Success(openOf(1))],
      (tester, controller, state) async {
        await controller.load();
        await tester.pump(const Duration(milliseconds: 2900));
        expect(state().timer?.secondsAt(const Duration(milliseconds: 2900)), 1);
        repository.gate = Completer();
        await tester.pump(const Duration(milliseconds: 100));
        expect(state().phase, DuelPlayPhase.timeUp);
        await controller.answer(OptionKey.a);
        expect(repository.count('submit'), 0);
        repository.gate!.complete();
        await tester.pump();
        expect(repository.calls.sublist(1), [
          'state $duelIdA',
          'sync op-1',
          'open 1 op-2',
        ]);
        expect(state().duel?.currentIndex, 1);
      },
    );

    testPlay(
      'a choice after the last moment is not sent',
      (duel) => duel.states = [Success(openOf(0, secondsLeft: 0, length: 30))],
      (tester, controller, state) async {
        await controller.load();
        await controller.answer(OptionKey.a);
        expect(repository.count('submit'), 0);
      },
    );

    // UI-DUEL-TC-018, PDD-11 2.5
    testPlay(
      'an unanswered lock keeps its choice and its operation ID',
      (duel) => duel
        ..states = [Success(openOf(0)), Success(openOf(0, secondsLeft: 20))]
        ..opened = [Success(openOf(1))]
        ..locks = [duelFailed(AppErrorCode.networkUnavailable), null],
      (tester, controller, state) async {
        await controller.load();
        await controller.answer(OptionKey.b);
        expect(state().failure?.code, AppErrorCode.networkUnavailable);
        expect(state().selected, OptionKey.b);
        expect(state().canAnswer, isFalse);

        // Coming back to the foreground offers no second choice.
        await controller.load();
        expect(state().canAnswer, isFalse);
        await controller.answer(OptionKey.c);
        expect(repository.count('submit'), 1);

        await controller.retry();
        expect(repository.last('submit'), 'submit 0 B op-1');
        expect(repository.count('submit'), 2);
        expect(state().duel?.currentIndex, 1);
      },
    );

    testPlay(
      'an unanswered lock is not repeated after the time is over',
      (duel) => duel
        ..states = [
          Success(openOf(0, secondsLeft: 2)),
          duelFailed(AppErrorCode.networkUnavailable),
          Success(betweenOf(1)),
        ]
        ..opened = [Success(openOf(1))]
        ..locks = [duelFailed(AppErrorCode.timeout)],
      (tester, controller, state) async {
        await controller.load();
        await controller.answer(OptionKey.b);
        await tester.pump(const Duration(seconds: 2));
        expect(state().failure?.code, AppErrorCode.networkUnavailable);
        await controller.retry();
        expect(repository.count('submit'), 1);
        expect(state().duel?.currentIndex, 1);
      },
    );

    testPlay(
      'a refused lock asks the server what is true now',
      (duel) => duel
        ..states = [Success(openOf(0)), Success(betweenOf(1))]
        ..opened = [Success(openOf(1))]
        ..locks = [duelFailed(AppErrorCode.answerAlreadyLocked)],
      (tester, controller, state) async {
        await controller.load();
        await controller.answer(OptionKey.b);
        expect(repository.count('state'), 2);
        expect(state().duel?.currentIndex, 1);
        expect(state().failure, isNull);
      },
    );

    testPlay(
      'a refused opening is asked once more and never loops',
      (duel) => duel.opened = [duelFailed(AppErrorCode.invalidState)],
      (tester, controller, state) async {
        await controller.load();
        expect(repository.count('open'), 1);
        expect(repository.count('state'), 2);
        expect(state().failure, isNotNull);
        expect(state().duel, isNull);
      },
    );

    testPlay(
      'a load during a request runs right after it',
      (duel) => duel.states = [Success(openOf(0))],
      (tester, controller, state) async {
        repository.gate = Completer();
        unawaited(controller.load());
        unawaited(controller.load());
        await tester.pump();
        expect(repository.count('state'), 1);
        repository.gate!.complete();
        await tester.pump();
        expect(repository.count('state'), 2);
      },
    );

    for (final (name, duelState, exit) in [
      ('a decided duel', terminalOf(), DuelPlayExit.result),
      (
        'a cancelled duel',
        terminalOf(DuelStatus.cancelled),
        DuelPlayExit.result,
      ),
      ('a finished side', completedOf(), DuelPlayExit.wait),
      // UI-DUEL-TC-006: the receiver cannot open before accepting.
      (
        'an unaccepted invitation',
        betweenOf(0, item: invitationOf()),
        DuelPlayExit.detail,
      ),
      // PDD-11 11.6: a pending duel is paused during maintenance.
      ('hidden content', openOf(0, isHidden: true), DuelPlayExit.detail),
    ]) {
      testPlay(
        '$name is not played',
        (duel) => duel.states = [Success(duelState)],
        (tester, controller, state) async {
          await controller.load();
          expect(state().exit, exit);
          expect(repository.count('open'), 0);
          await controller.load();
          expect(repository.count('state'), 1);
        },
      );
    }

    testPlay(
      'withdrawn content is settled before anything is shown',
      (duel) => duel
        ..states = [duelFailed(AppErrorCode.contentWithdrawn)]
        ..synced = [Success(terminalOf(DuelStatus.cancelled))],
      (tester, controller, state) async {
        await controller.load();
        expect(repository.count('sync'), 1);
        expect(state().exit, DuelPlayExit.result);
      },
    );

    testPlay(
      'a lost access drops the question',
      (duel) => duel
        ..states = [Success(openOf(0))]
        ..locks = [duelFailed(AppErrorCode.accountSuspended)],
      (tester, controller, state) async {
        await controller.load();
        await controller.answer(OptionKey.a);
        expect(state().isAccessLost, isTrue);
        expect(state().duel, isNull);
      },
    );
  });

  group('other controllers', () {
    late ProviderContainer container;

    setUp(() {
      var operations = 0;
      container = ProviderContainer(
        overrides: [
          duelRepositoryProvider.overrideWithValue(repository),
          practiceRepositoryProvider.overrideWithValue(
            FakePracticeRepository(),
          ),
          operationIdProvider.overrideWithValue(() => 'op-${++operations}'),
        ],
      );
      addTearDown(container.dispose);
    });

    // UI-DUEL-TC-001
    test('the lobby pages without repeating a duel', () async {
      final provider = duelLobbyControllerProvider('uid-a');
      final state = container.listen(provider, (_, _) {}).read;
      final controller = container.read(provider.notifier);
      final items = [
        for (var index = 0; index < 3; index++)
          invitationOf(duelId: duelIdOf(index)),
      ];
      repository.lobbies = [
        Success(lobbyOf(incoming: items.sublist(0, 2), cursor: duelIdOf(1))),
        Success(lobbyOf(incoming: items.sublist(1))),
      ];
      await controller.load();
      await Future.wait([
        controller.loadMoreInvites(),
        controller.loadMoreInvites(),
      ]);
      expect(repository.calls, ['lobby null', 'lobby ${duelIdOf(1)}']);
      expect(state().lobby?.incoming.map((item) => item.duelId), [
        for (final item in items) item.duelId,
      ]);
      await controller.loadMoreInvites();
      expect(repository.count('lobby'), 2);
    });

    test('a failing history never hides the running duels', () async {
      final provider = duelLobbyControllerProvider('uid-a');
      final state = container.listen(provider, (_, _) {}).read;
      final controller = container.read(provider.notifier);
      repository
        ..lobbies = [
          Success(lobbyOf(active: [duelItemOf()])),
        ]
        ..histories = [
          duelFailed(AppErrorCode.internalError),
          Success(
            historyOf([
              historyItemOf(duelId: duelIdOf(0)),
            ], cursor: duelIdOf(0)),
          ),
          Success(
            historyOf([
              historyItemOf(duelId: duelIdOf(0)),
              historyItemOf(duelId: duelIdOf(1)),
            ]),
          ),
        ];
      await Future.wait([controller.load(), controller.loadHistory()]);
      expect(state().lobby?.active, hasLength(1));
      expect(state().failure, isNull);
      expect(state().historyFailure, isNotNull);

      await controller.loadHistory();
      await controller.loadMoreHistory();
      expect(state().history?.items, hasLength(2));
      expect(state().historyFailure, isNull);

      repository.lobbies = [duelFailed(AppErrorCode.networkUnavailable)];
      await controller.load();
      expect(state().lobby?.active, hasLength(1));
      repository.lobbies = [duelFailed(AppErrorCode.sessionInvalid)];
      await controller.load();
      expect(state().lobby, isNull);
      expect(state().isAccessLost, isTrue);
    });

    // UI-DUEL-TC-003/004
    test('an invitation needs the current name and enough questions', () async {
      final provider = duelInviteControllerProvider('uid-a');
      final state = container.listen(provider, (_, _) {}).read;
      final controller = container.read(provider.notifier);
      await controller.loadCourses();
      for (final name in ['ab', 'Bora_test', 'bora test', 'x' * 21]) {
        controller.changeUsername(name);
        expect(state().canSearch, isFalse, reason: name);
      }

      controller.changeUsername('bora_test');
      repository.gate = Completer();
      final search = controller.search();
      controller.changeUsername('bora_test2');
      repository.gate!.complete();
      await search;
      expect(state().opponent, isNull);
      expect(state().pending, isNull);

      controller.changeUsername('bora_test');
      await controller.search();
      expect(state().opponent, opponentB);
      expect(state().canSend, isFalse);
      controller.selectCourse('medeni hukuk&1');
      expect(state().canSend, isFalse);
      expect(await controller.send(), isNull);
      controller.selectCourse('anayasa-hukuku');
      expect(state().canSend, isTrue);
      controller.changeUsername('bora_tes');
      expect(state().opponent, isNull);
      expect(state().canSend, isFalse);
      expect(repository.count('create'), 0);
    });

    test('an unanswered invitation is repeated with the same ID', () async {
      final provider = duelInviteControllerProvider('uid-a');
      final state = container.listen(provider, (_, _) {}).read;
      final controller = container.read(provider.notifier);
      await controller.loadCourses();
      controller
        ..selectCourse('anayasa-hukuku')
        ..changeUsername('bora_test');
      await controller.search();
      repository.created = [
        duelFailed(AppErrorCode.timeout),
        ...repository.created,
      ];
      expect(await controller.send(), isNull);
      expect(state().failure?.code, AppErrorCode.timeout);
      expect(await controller.send(), duelIdA);
      expect(repository.calls.where((call) => call.startsWith('create')), [
        'create uid-b anayasa-hukuku op-1',
        'create uid-b anayasa-hukuku op-1',
      ]);
    });

    // UI-DUEL-TC-007
    test('a decision shows only the state that follows it', () async {
      final provider = duelControllerProvider(_key);
      final state = container.listen(provider, (_, _) {}).read;
      final controller = container.read(provider.notifier);
      repository.states = [
        Success(betweenOf(0, item: invitationOf())),
        Success(betweenOf(0)),
      ];
      await controller.load();
      expect(state().duel?.item?.canAccept, isTrue);
      await Future.wait([
        controller.decide(DuelDecision.accept),
        controller.decide(DuelDecision.accept),
      ]);
      expect(repository.count('accept'), 1);
      expect(state().duel?.item?.canAccept, isFalse);
      expect(state().duel?.phase, QuestionPhase.notStarted);
      expect(repository.count('open'), 0);
    });

    test('a refused decision is explained with the new state', () async {
      final provider = duelControllerProvider(_key);
      final state = container.listen(provider, (_, _) {}).read;
      final controller = container.read(provider.notifier);
      repository
        ..states = [
          Success(betweenOf(0, item: invitationOf())),
          Success(betweenOf(0, item: invitationOf(canAccept: false))),
        ]
        ..decided = [
          duelFailed(AppErrorCode.networkUnavailable),
          duelFailed(AppErrorCode.friendlyLimitReached),
        ];
      await controller.load();
      await controller.decide(DuelDecision.accept);
      expect(repository.count('state'), 1);
      expect(state().duel?.item?.canAccept, isTrue);
      await controller.decide(DuelDecision.accept);
      expect(repository.last('accept'), 'accept $duelIdA op-1');
      expect(state().failure?.code, AppErrorCode.friendlyLimitReached);
      expect(state().duel?.item?.canAccept, isFalse);
    });

    test('an unanswered search is repeated with the same ID', () async {
      final provider = rankedQueueControllerProvider('uid-a');
      final state = container.listen(provider, (_, _) {}).read;
      final controller = container.read(provider.notifier);
      repository.joined = [
        duelFailed(AppErrorCode.timeout),
        ...repository.joined,
      ];
      await controller.join('anayasa-hukuku');
      expect(state().failure?.code, AppErrorCode.timeout);
      await Future.wait([
        controller.join('anayasa-hukuku'),
        controller.join('anayasa-hukuku'),
      ]);
      expect(repository.calls, [
        'join anayasa-hukuku op-1',
        'join anayasa-hukuku op-1',
      ]);
      expect(state().queue?.isWaiting, isTrue);
    });

    // UI-DUEL-TC-011
    test('a match that was faster than the end of a search stays', () async {
      final provider = rankedQueueControllerProvider('uid-a');
      final state = container.listen(provider, (_, _) {}).read;
      final controller = container.read(provider.notifier);
      await controller.leave();
      expect(repository.calls, isEmpty);
      repository
        ..queues = [
          Success(queueOf(RankedQueueStatus.waiting)),
          Success(queueOf(RankedQueueStatus.matched)),
        ]
        ..left = [duelFailed(AppErrorCode.queueAlreadyMatched)];
      await controller.load();
      await controller.leave();
      expect(repository.calls, ['queue', 'leave request-1 op-1', 'queue']);
      expect(state().queue?.matchedDuelId, duelIdA);
      expect(state().failure, isNull);

      repository.queues = [duelFailed(AppErrorCode.networkUnavailable)];
      await controller.load();
      expect(state().queue, isNotNull);
      repository.queues = [duelFailed(AppErrorCode.sessionInvalid)];
      await controller.load();
      expect(state().queue, isNull);
    });

    test('the result is dropped unless only the connection is lost', () async {
      final provider = duelResultControllerProvider(_key);
      final state = container.listen(provider, (_, _) {}).read;
      final controller = container.read(provider.notifier);
      repository.histories = [
        Success(historyOf([historyItemOf()])),
      ];
      await controller.load();
      expect(state().review, hasLength(5));
      expect(state().historyItem?.opponentUsername, 'bora_test');

      repository.results = [duelFailed(AppErrorCode.networkUnavailable)];
      await controller.load();
      expect(state().result, isNotNull);
      repository.results = [duelFailed(AppErrorCode.accessDenied)];
      await controller.load();
      expect(state().result, isNull);
      expect(state().review, isNull);

      repository.calls.clear();
      repository.results = [
        Success(cancelledOf(DuelCancellation.inviteExpired)),
      ];
      await controller.load();
      expect(repository.count('review'), 0);
      repository.results = [duelFailed(AppErrorCode.resultNotReady)];
      await controller.load();
      expect(state().isNotReady, isTrue);
    });
  });
}
