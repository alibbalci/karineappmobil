import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/core/config/player_title.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';
import 'package:karine_app/features/duel/domain/entities/ranked_queue.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_detail_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_lobby_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_play_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_result_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_review_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_wait_page.dart';
import 'package:karine_app/features/duel/presentation/pages/ranked_queue_page.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_option_card.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_texts.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_tiles.dart';
import 'package:karine_app/shared/widgets/dark_surfaces.dart';
import 'package:karine_app/shared/widgets/karine_bottom_nav.dart';

import '../auth/auth_fakes.dart';
import 'duel_fakes.dart';

const _detail = '/duel/$duelIdA';
const _play = '$_detail/play';
const _wait = '$_detail/wait';
const _result = '$_detail/result';

Future<AppHarness> _open(
  WidgetTester tester,
  String location, {
  void Function(FakeDuelRepository duel)? script,
  Size size = const Size(390, 844),
  double textScale = 1,
}) async {
  final harness = AppHarness(signedIn: sessionA);
  harness.repository.access = accessOf(SessionState.ready);
  script?.call(harness.duel);
  await harness.pump(tester, size: size, textScale: textScale);
  AppHarness.router(tester).go(location);
  await _settle(tester);
  return harness;
}

/// Shows the pending answers; the running timer would never settle.
Future<void> _settle(WidgetTester tester) async {
  for (var frame = 0; frame < 12; frame++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

Future<void> _tap(WidgetTester tester, Finder finder) async {
  await tester.ensureVisible(finder);
  await _settle(tester);
  await tester.tap(finder);
  await _settle(tester);
}

bool _isEnabled(WidgetTester tester, String label) => tester
    .widget<ButtonStyleButton>(
      find.ancestor(
        of: find.text(label),
        matching: find.bySubtype<ButtonStyleButton>(),
      ),
    )
    .enabled;

List<DuelOptionCard> _options(WidgetTester tester) =>
    tester.widgetList<DuelOptionCard>(find.byType(DuelOptionCard)).toList();

void main() {
  group('lobby', () {
    // UI-DUEL-TC-001
    testWidgets('shows the real records and nothing invented', (tester) async {
      const other = DuelOpponent(
        userId: 'uid-c',
        username: 'cem_test',
        leagueTier: LeagueTier.sulh,
        title: PlayerTitle.trainee,
      );
      final harness = await _open(
        tester,
        '/duel',
        script: (duel) => duel
          ..lobbies = [
            Success(
              lobbyOf(
                incoming: [
                  invitationOf(duelId: duelIdOf(1)),
                  invitationOf(duelId: duelIdOf(2), opponent: other),
                ],
                outgoing: [
                  duelItemOf(
                    duelId: duelIdOf(3),
                    status: DuelStatus.pendingAcceptance,
                  ),
                ],
                active: [
                  duelItemOf(
                    duelId: duelIdOf(4),
                    own: DuelProgress.completed,
                    opponentCompleted: true,
                  ),
                ],
              ),
            ),
          ]
          ..histories = [
            Success(
              historyOf([
                historyItemOf(),
                historyItemOf(
                  duelId: duelIdOf(5),
                  username: null,
                  outcome: null,
                ),
              ], cursor: duelIdOf(5)),
            ),
            Success(historyOf([historyItemOf(duelId: duelIdOf(6))])),
          ],
      );
      expect(find.text('Duruşma sırası'), findsOneWidget);
      expect(find.byType(InvitationCard), findsOneWidget);
      expect(find.byType(DuelItemTile), findsNWidgets(3));
      expect(find.text('Aktif arkadaş düelloları: 2/3'), findsOneWidget);
      expect(find.text('Karşı taraf bekleniyor'), findsOneWidget);
      expect(find.text(unknownOpponent), findsOneWidget);
      expect(find.textContaining('Düello iptal edildi'), findsOneWidget);
      expect(SystemChrome.latestStyle, SystemUiOverlayStyle.light);

      await _tap(tester, find.text('Daha fazla göster'));
      expect(harness.duel.last('history'), 'history ${duelIdOf(5)}');
      expect(find.byType(DuelHistoryTile), findsNWidgets(3));
      expect(find.text('Daha fazla göster'), findsNothing);
      await _tap(tester, find.text('Kararı gör').first);
      expect(AppHarness.location(tester), _result);
    });

    testWidgets('tells empty, failed and unknown apart', (tester) async {
      final harness = await _open(tester, '/duel');
      for (final text in [
        'Henüz gelen tebligat yok.',
        'Aktif düellon yok.',
        'Tamamlanan düellon yok.',
      ]) {
        expect(find.text(text), findsOneWidget, reason: text);
      }

      harness.duel
        ..lobbies = [duelFailed(AppErrorCode.internalError)]
        ..histories = [duelFailed(AppErrorCode.internalError)];
      AppHarness.router(tester).go('/home');
      await _settle(tester);
      AppHarness.router(tester).go('/duel');
      await _settle(tester);
      expect(find.text('Düello lobisi yüklenemedi.'), findsOneWidget);
      expect(find.text('Aktif düellon yok.'), findsNothing);

      harness.duel.lobbies = [Success(lobbyOf())];
      await _tap(tester, find.text('Tekrar dene'));
      expect(find.text('Aktif düellon yok.'), findsOneWidget);
      expect(find.text('Son düellolar yüklenemedi.'), findsOneWidget);
    });

    // UI-DUEL-TC-003/004/006, first part of E2E-TC-004
    testWidgets('invites an exact name and leads to the duel', (tester) async {
      final harness = await _open(
        tester,
        '/duel',
        script: (duel) => duel.states = [
          Success(
            betweenOf(
              0,
              item: duelItemOf(status: DuelStatus.pendingAcceptance),
            ),
          ),
        ],
      );
      expect(_isEnabled(tester, 'Rakibi bul'), isFalse);
      expect(_isEnabled(tester, 'Tebligat gönder'), isFalse);

      await tester.enterText(find.byType(TextField), 'bora_test');
      await _tap(tester, find.text('Rakibi bul'));
      expect(find.text('Sulh Ligi · Stajyer'), findsOneWidget);

      // The field, not its hint, takes the touch.
      await _tap(tester, find.byType(DropdownButton<String>));
      await tester.tap(find.text('Medeni Hukuk').last);
      await _settle(tester);
      expect(
        find.text('Bu derste düello için en az 5 uygun soru gerekli.'),
        findsOneWidget,
      );
      expect(_isEnabled(tester, 'Tebligat gönder'), isFalse);
      await _tap(tester, find.text('Medeni Hukuk'));
      await tester.tap(find.text('Anayasa Hukuku').last);
      await _settle(tester);
      expect(_isEnabled(tester, 'Tebligat gönder'), isTrue);

      await tester.enterText(find.byType(TextField), 'bora_tes');
      await _settle(tester);
      expect(find.text('Sulh Ligi · Stajyer'), findsNothing);
      expect(_isEnabled(tester, 'Tebligat gönder'), isFalse);

      await tester.enterText(find.byType(TextField), 'bora_test');
      await _tap(tester, find.text('Rakibi bul'));
      await _tap(tester, find.text('Tebligat gönder'));
      expect(AppHarness.location(tester), _detail);
      expect(harness.duel.count('create uid-b anayasa-hukuku'), 1);
      expect(harness.duel.count('open'), 0);
    });

    // UI-DUEL-TC-005
    testWidgets('a full lobby and refused searches are explained', (
      tester,
    ) async {
      final harness = await _open(
        tester,
        '/duel',
        script: (duel) => duel
          ..lobbies = [Success(lobbyOf(used: 3))]
          ..opponents = [
            duelFailed(AppErrorCode.opponentUnavailable),
            duelFailed(AppErrorCode.rateLimited, retryAfterSeconds: 42),
            const Success(opponentB),
          ],
      );
      expect(find.text('Aktif arkadaş düelloları: 3/3'), findsOneWidget);
      await tester.enterText(find.byType(TextField), 'bora_test');
      await _tap(tester, find.text('Rakibi bul'));
      expect(
        find.text('Bu kullanıcıyla şu anda düello başlatılamıyor.'),
        findsOneWidget,
      );
      await _tap(tester, find.text('Rakibi bul'));
      expect(find.textContaining('42 saniye sonra'), findsOneWidget);
      await _tap(tester, find.text('Rakibi bul'));
      expect(_isEnabled(tester, 'Tebligat gönder'), isFalse);
      expect(harness.duel.count('create'), 0);
    });
  });

  group('ranked', () {
    // UI-DUEL-TC-002/003/009
    testWidgets('searches only by course and shows the real search', (
      tester,
    ) async {
      final harness = await _open(tester, '/duel');
      await _tap(tester, find.text('Ligden rakip'));
      expect(find.byType(TextField), findsNothing);
      expect(_isEnabled(tester, 'Rakip bul'), isFalse);
      await _tap(tester, find.byType(DropdownButton<String>));
      await tester.tap(find.text('Medeni Hukuk').last);
      await _settle(tester);
      expect(_isEnabled(tester, 'Rakip bul'), isFalse);
      await _tap(tester, find.text('Medeni Hukuk'));
      await tester.tap(find.text('Anayasa Hukuku').last);
      await _settle(tester);
      harness.duel.queues = [Success(queueOf(RankedQueueStatus.waiting))];
      await _tap(tester, find.text('Rakip bul'));
      expect(harness.duel.count('join anayasa-hukuku'), 1);
      expect(AppHarness.location(tester), '/duel/queue');
      expect(find.text('Rakip aranıyor'), findsOneWidget);
      expect(find.text('Anayasa Hukuku · Sulh Ligi'), findsOneWidget);
      expect(
        find.text('Arama için son tarih: 16 Ocak 2026 12.00'),
        findsOneWidget,
      );
      expect(find.text('bora_test'), findsNothing);
    });

    testWidgets('an immediate match is announced before its duel', (
      tester,
    ) async {
      final matched = Success(queueOf(RankedQueueStatus.matched));
      final harness = await _open(
        tester,
        '/duel?mode=ranked',
        script: (duel) => duel
          ..joined = [matched]
          ..queues = [matched],
      );
      await _tap(tester, find.byType(DropdownButton<String>));
      await tester.tap(find.text('Anayasa Hukuku').last);
      await _settle(tester);
      await _tap(tester, find.text('Rakip bul'));
      expect(AppHarness.location(tester), '/duel/queue');
      expect(find.text('Rakip bulundu'), findsOneWidget);
      expect(find.text('Düelloya git'), findsOneWidget);
      expect(harness.duel.count('open'), 0);
    });

    testWidgets('refusals lead to the running duel or explain', (tester) async {
      final harness = await _open(
        tester,
        '/duel?mode=ranked',
        script: (duel) => duel.joined = [
          duelFailed(AppErrorCode.leagueMembershipPending),
          Failure(
            AppFailure(AppErrorCode.activeRankedExists, rankedDuelId: duelIdA),
          ),
        ],
      );
      await _tap(tester, find.byType(DropdownButton<String>));
      await tester.tap(find.text('Anayasa Hukuku').last);
      await _settle(tester);
      final ensured = harness.league.count('ensure');
      await _tap(tester, find.text('Rakip bul'));
      expect(find.byType(DuelLobbyPage), findsOneWidget);
      expect(harness.league.count('ensure'), ensured + 1);
      await _tap(tester, find.text('Rakip bul'));
      expect(AppHarness.location(tester), _detail);
    });

    testWidgets('the lobby leads to a running search or duel', (tester) async {
      final harness = await _open(
        tester,
        '/duel?mode=ranked',
        script: (duel) => duel
          ..queues = [Success(queueOf(RankedQueueStatus.waiting))]
          ..lobbies = [
            Success(lobbyOf(queue: queueOf(RankedQueueStatus.waiting))),
          ],
      );
      expect(find.text('Rakip bul'), findsNothing);
      await _tap(tester, find.text('Eşleşmeyi görüntüle'));
      expect(find.byType(RankedQueuePage), findsOneWidget);

      harness.duel.lobbies = [
        Success(lobbyOf(activeRanked: duelItemOf(type: DuelType.ranked))),
      ];
      AppHarness.router(tester).go('/duel?mode=ranked');
      await _settle(tester);
      expect(find.byType(DuelItemTile), findsOneWidget);
      expect(find.text('Aktif düellon yok.'), findsNothing);
      await _tap(tester, find.text('Lig düellona dön'));
      expect(AppHarness.location(tester), _detail);
    });

    // UI-DUEL-TC-010
    testWidgets('a search goes on without its page and polls only on it', (
      tester,
    ) async {
      final harness = await _open(
        tester,
        '/duel/queue',
        script: (duel) =>
            duel.queues = [Success(queueOf(RankedQueueStatus.waiting))],
      );
      int count() => harness.duel.count('queue');
      expect(count(), 1);
      await tester.pump(const Duration(seconds: 15));
      expect(count(), 2);
      for (final state in [
        ...[AppLifecycleState.inactive, AppLifecycleState.hidden],
        AppLifecycleState.paused,
      ]) {
        tester.binding.handleAppLifecycleStateChanged(state);
      }
      await tester.pump(const Duration(minutes: 1));
      expect(count(), 2);
      for (final state in [
        ...[AppLifecycleState.hidden, AppLifecycleState.inactive],
        AppLifecycleState.resumed,
      ]) {
        tester.binding.handleAppLifecycleStateChanged(state);
      }
      await _settle(tester);
      expect(count(), 3);
      await _tap(tester, find.byTooltip('Geri'));
      expect(find.byType(DuelLobbyPage), findsOneWidget);
      await tester.pump(const Duration(minutes: 1));
      expect(count(), 3);
      expect(harness.duel.count('leave'), 0);
    });

    testWidgets('a match is offered and opens no question', (tester) async {
      final harness = await _open(
        tester,
        '/duel/queue',
        script: (duel) => duel.queues = [
          Success(queueOf(RankedQueueStatus.waiting)),
          Success(queueOf(RankedQueueStatus.matched)),
        ],
      );
      await tester.pump(const Duration(seconds: 15));
      await _settle(tester);
      expect(find.text('Rakip bulundu'), findsOneWidget);
      harness.duel.states = [
        Success(betweenOf(0, item: duelItemOf(type: DuelType.ranked))),
      ];
      await _tap(tester, find.text('Düelloya git'));
      expect(AppHarness.location(tester), _detail);
      expect(find.text('Lig düellosu'), findsOneWidget);
      expect(find.text('Daveti geri çek'), findsNothing);
      expect(harness.duel.count('open'), 0);
    });

    // UI-DUEL-TC-011/012
    testWidgets('a search ends after a question or by its time', (
      tester,
    ) async {
      final harness = await _open(
        tester,
        '/duel/queue',
        script: (duel) =>
            duel.queues = [Success(queueOf(RankedQueueStatus.waiting))],
      );
      await _tap(tester, find.text('Aramayı iptal et'));
      await _tap(tester, find.text('Vazgeç'));
      expect(harness.duel.count('leave'), 0);
      await _tap(tester, find.text('Aramayı iptal et'));
      await _tap(tester, find.text('Aramayı iptal et').last);
      expect(harness.duel.count('leave request-1'), 1);
      expect(find.text('Arama iptal edildi.'), findsOneWidget);

      for (final (queue, text) in [
        (
          queueOf(RankedQueueStatus.expired),
          '24 saat içinde eşleşme bulunamadı.',
        ),
        (RankedQueue.empty, 'Aktif eşleşme talebin yok.'),
      ]) {
        harness.duel.queues = [Success(queue)];
        AppHarness.router(tester).go('/duel');
        await _settle(tester);
        AppHarness.router(tester).go('/duel/queue');
        await _settle(tester);
        expect(find.text(text), findsOneWidget);
        final calls = harness.duel.count('queue');
        await tester.pump(const Duration(minutes: 1));
        expect(harness.duel.count('queue'), calls);
      }
      expect(harness.duel.count('join'), 0);
    });

    // UI-DUEL-TC-022
    testWidgets('a verdict shows the stored points and leads to the league', (
      tester,
    ) async {
      final harness = await _open(tester, '/home');
      for (final (outcome, points) in [
        (DuelOutcome.win, 3),
        (DuelOutcome.draw, 1),
        (DuelOutcome.loss, 0),
      ]) {
        harness.duel
          ..results = [
            Success(
              duelResultOf(
                type: DuelType.ranked,
                outcome: outcome,
                lpDelta: points,
              ),
            ),
          ]
          ..histories = [
            Success(historyOf([historyItemOf(lpDelta: points)])),
          ];
        AppHarness.router(tester).go('/duel');
        await _settle(tester);
        expect(find.textContaining('+$points LP'), findsOneWidget);
        AppHarness.router(tester).go(_result);
        await _settle(tester);
        expect(find.text('+$points LP'), findsOneWidget);
        expect(find.textContaining('Lig puanı değişmez'), findsNothing);
      }
      await _tap(tester, find.text('Lige git'));
      expect(AppHarness.location(tester), '/league');
    });

    // UI-DUEL-TC-028
    testWidgets('fits a small screen with large text', (tester) async {
      final harness = await _open(
        tester,
        '/duel?mode=ranked',
        size: const Size(320, 568),
        textScale: 2,
        script: (duel) => duel.results = [
          Success(duelResultOf(type: DuelType.ranked, lpDelta: 3)),
        ],
      );
      expect(tester.takeException(), isNull);
      for (final status in RankedQueueStatus.values) {
        harness.duel.queues = [Success(queueOf(status))];
        AppHarness.router(tester).go('/duel');
        await _settle(tester);
        AppHarness.router(tester).go('/duel/queue');
        await _settle(tester);
        expect(tester.takeException(), isNull, reason: status.name);
      }
      AppHarness.router(tester).go(_result);
      await _settle(tester);
      expect(find.text('+3 LP'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });

  testWidgets('the raised tab never covers the end of the lobby', (
    tester,
  ) async {
    await _open(tester, '/duel', size: const Size(390, 700));
    final nav = tester.getRect(find.byType(KarineBottomNav));
    final scroll = tester.getRect(
      find
          .descendant(
            of: find.byType(DuelLobbyPage),
            matching: find.byType(Scrollable),
          )
          .first,
    );
    expect(scroll.bottom, lessThanOrEqualTo(nav.top));
  });

  group('detail', () {
    // UI-DUEL-TC-007
    testWidgets('accepting stays here and starts no question', (tester) async {
      final harness = await _open(
        tester,
        _detail,
        script: (duel) => duel.states = [
          Success(betweenOf(0, item: invitationOf())),
          Success(betweenOf(0)),
        ],
      );
      expect(find.text('Anayasa Hukuku'), findsOneWidget);
      expect(
        find.text('Kabul için son tarih: 16 Ocak 2026 12.00'),
        findsOneWidget,
      );
      expect(find.text('Düelloya başla'), findsNothing);
      await _tap(tester, find.text('Daveti kabul et'));
      expect(AppHarness.location(tester), _detail);
      expect(find.text('Daveti kabul et'), findsNothing);
      expect(
        find.text('Çözüm için son tarih: 16 Ocak 2026 12.00'),
        findsOneWidget,
      );
      expect(harness.duel.count('open'), 0);
      harness.duel.opened = [Success(openOf(0))];
      await _tap(tester, find.text('Düelloya başla'));
      expect(AppHarness.location(tester), _play);
      expect(find.byType(DuelPlayPage), findsOneWidget);
    });

    testWidgets('a full receiver may only reject, after a question', (
      tester,
    ) async {
      final harness = await _open(
        tester,
        _detail,
        script: (duel) => duel.states = [
          Success(betweenOf(0, item: invitationOf(canAccept: false))),
        ],
      );
      expect(_isEnabled(tester, 'Daveti kabul et'), isFalse);
      expect(
        find.text(
          '3 aktif arkadaş düellon var. '
          'Yer açıldığında süre dolmadan kabul edebilirsin.',
        ),
        findsOneWidget,
      );
      await _tap(tester, find.text('Reddet'));
      await _tap(tester, find.text('Vazgeç'));
      expect(harness.duel.count('reject'), 0);
      harness.duel
        ..states = [Success(terminalOf(DuelStatus.cancelled))]
        ..results = [Success(cancelledOf(DuelCancellation.inviteRejected))];
      await _tap(tester, find.text('Reddet'));
      await _tap(tester, find.text('Reddet').last);
      expect(harness.duel.count('reject'), 1);
      expect(AppHarness.location(tester), _result);
      expect(find.text('Davet reddedildi.'), findsOneWidget);
    });

    // UI-DUEL-TC-006/008
    testWidgets('only a pending own invitation can be withdrawn', (
      tester,
    ) async {
      final harness = await _open(
        tester,
        _detail,
        script: (duel) => duel.states = [
          Success(
            betweenOf(
              0,
              item: duelItemOf(status: DuelStatus.pendingAcceptance),
            ),
          ),
        ],
      );
      expect(_isEnabled(tester, 'Düelloya başla'), isTrue);
      await _tap(tester, find.text('Daveti geri çek'));
      expect(find.byType(AlertDialog), findsOneWidget);
      harness.duel.states = [Success(betweenOf(2))];
      await _tap(tester, find.text('Geri çek'));
      expect(harness.duel.count('withdraw'), 1);
      expect(find.text('Daveti geri çek'), findsNothing);
    });

    testWidgets('a finished side leads to waiting and back to the lobby', (
      tester,
    ) async {
      await _open(
        tester,
        _detail,
        script: (duel) => duel.states = [Success(completedOf())],
      );
      await _tap(tester, find.text('Karşı tarafı bekle'));
      expect(AppHarness.location(tester), _wait);
      await _tap(tester, find.text('Lobiye dön'));
      expect(find.byType(DuelLobbyPage), findsOneWidget);
    });

    testWidgets('a foreign duel shows nothing of it', (tester) async {
      await _open(
        tester,
        _detail,
        script: (duel) =>
            duel.states = [duelFailed(AppErrorCode.resourceNotFound)],
      );
      expect(find.text('Bu içeriğe artık ulaşılamıyor.'), findsOneWidget);
      expect(find.text('bora_test'), findsNothing);
      await tester.binding.handlePopRoute();
      await _settle(tester);
      expect(AppHarness.location(tester), '/duel');
    });
  });

  group('play', () {
    // UI-DUEL-TC-014/016/020
    testWidgets('counts down, warns and stays neutral', (tester) async {
      final semantics = tester.ensureSemantics();
      final harness = await _open(
        tester,
        _play,
        script: (duel) => duel
          ..states = [Success(openOf(0)), Success(expiredOf(0))]
          ..opened = [Success(openOf(1))],
      );
      expect(find.text('Düello sorusu 1'), findsOneWidget);
      expect(find.text('1 / 5'), findsOneWidget);
      expect(find.text('30'), findsOneWidget);
      expect(find.bySemanticsLabel('Süre işliyor'), findsOneWidget);
      expect(find.bySemanticsLabel('Süre azalıyor'), findsNothing);
      await tester.pump(const Duration(seconds: 20));
      expect(find.text('10'), findsOneWidget);
      expect(find.bySemanticsLabel('Süre azalıyor'), findsOneWidget);
      expect(
        tester.getRect(find.byType(Gavel)).top,
        greaterThan(tester.getRect(find.text('Süre azalıyor')).bottom + 5),
      );

      harness.duel.gate = Completer();
      await tester.pump(const Duration(seconds: 10));
      expect(find.text('0'), findsOneWidget);
      expect(find.text('Süre doldu.'), findsOneWidget);
      expect(_options(tester).every((card) => card.onSelect == null), isTrue);
      harness.duel.gate!.complete();
      await _settle(tester);
      expect(find.text('2 / 5'), findsOneWidget);
      expect(find.textContaining('doğru'), findsNothing);
      expect(find.textContaining('Yapay zekâ'), findsNothing);
      semantics.dispose();
    });

    testWidgets('one tap locks without telling what was right', (tester) async {
      final harness = await _open(
        tester,
        _play,
        script: (duel) => duel.states = [Success(openOf(0))],
      );
      harness.duel.gate = Completer();
      await _tap(tester, find.text('Seçenek B'));
      expect(find.text('Cevap gönderiliyor…'), findsOneWidget);
      expect(_options(tester)[1].mark, DuelOptionMark.selected);
      expect(_options(tester).every((card) => card.onSelect == null), isTrue);
      final next = Completer<void>();
      harness.duel.gate!.complete();
      harness.duel
        ..gate = next
        ..opened = [Success(openOf(1))];
      await _settle(tester);
      expect(find.text('Cevap kilitlendi'), findsOneWidget);
      expect(_options(tester).map((card) => card.mark).toSet(), {
        DuelOptionMark.none,
        DuelOptionMark.selected,
      });
      next.complete();
      await _settle(tester);
      expect(find.text('Düello sorusu 2'), findsOneWidget);
    });

    // UI-DUEL-TC-018
    testWidgets('a lost connection locks nothing and says so', (tester) async {
      final harness = await _open(
        tester,
        _play,
        script: (duel) => duel
          ..states = [Success(openOf(0))]
          ..locks = [duelFailed(AppErrorCode.networkUnavailable), null]
          ..opened = [Success(openOf(1))],
      );
      await _tap(tester, find.text('Seçenek A'));
      expect(
        find.text(
          'Bağlantı kesildi. Açık sorunun süresi işlemeye devam ediyor.',
        ),
        findsOneWidget,
      );
      expect(find.text('Cevap kilitlendi'), findsNothing);
      expect(_options(tester).every((card) => card.onSelect == null), isTrue);
      await _tap(tester, find.text('Tekrar dene'));
      expect(harness.duel.count('submit 0 A'), 2);
      expect(find.text('Düello sorusu 2'), findsOneWidget);
    });

    // UI-DUEL-TC-019
    testWidgets('leaving warns and gives nothing up', (tester) async {
      final harness = await _open(
        tester,
        _play,
        script: (duel) => duel.states = [Success(openOf(0))],
      );
      await tester.binding.handlePopRoute();
      await _settle(tester);
      expect(
        find.text(
          'Lobiye dönersen açık sorunun süresi durmaz. '
          'Süre dolmadan yeniden bağlanabilirsin.',
        ),
        findsOneWidget,
      );
      await _tap(tester, find.text('Düelloda kal'));
      expect(AppHarness.location(tester), _play);
      final calls = harness.duel.calls.length;
      await _tap(tester, find.byTooltip('Geri'));
      await tester.tap(find.text('Lobiye dön'));
      await _settle(tester);
      expect(AppHarness.location(tester), '/duel');
      expect(
        harness.duel.calls
            .skip(calls)
            .every(
              (call) => call.startsWith('lobby') || call.startsWith('history'),
            ),
        isTrue,
      );
    });

    // UI-DUEL-TC-028
    testWidgets('long texts stay reachable on a small screen', (tester) async {
      final long = 'Uzunşıkmetniçekoslovakyalılaştıramadıklarımızdan ' * 6;
      await _open(
        tester,
        _play,
        size: const Size(320, 568),
        textScale: 2,
        script: (duel) => duel.states = [
          Success(
            openOf(
              0,
              question: duelQuestionOf(0, stem: long, optionText: long),
            ),
          ),
        ],
      );
      expect(tester.takeException(), isNull);
      expect(find.text('30'), findsOneWidget);
      await tester.ensureVisible(find.byType(DuelOptionCard).last);
      await _settle(tester);
      expect(tester.takeException(), isNull);
      for (final element in find.byType(DuelOptionCard).evaluate()) {
        expect(element.size!.height, greaterThanOrEqualTo(57));
      }
    });
  });

  // UI-DUEL-TC-021
  testWidgets('waiting polls only while visible and tells no score', (
    tester,
  ) async {
    final harness = await _open(
      tester,
      _wait,
      script: (duel) => duel.states = [
        Success(completedOf(status: DuelStatus.pendingAcceptance)),
      ],
    );
    int count() => harness.duel.count('state');
    expect(find.text('Düellonu tamamladın'), findsOneWidget);
    expect(find.text('Davetin kabul edilmesi bekleniyor.'), findsOneWidget);
    expect(find.textContaining('doğru'), findsNothing);
    expect(count(), 1);
    harness.duel.states = [Success(completedOf())];
    await tester.pump(const Duration(seconds: 15));
    await _settle(tester);
    expect(count(), 2);
    expect(find.text('Karşı tarafın tamamlaması bekleniyor.'), findsOneWidget);

    for (final state in [
      ...[AppLifecycleState.inactive, AppLifecycleState.hidden],
      AppLifecycleState.paused,
    ]) {
      tester.binding.handleAppLifecycleStateChanged(state);
    }
    await tester.pump(const Duration(seconds: 60));
    expect(count(), 2);
    for (final state in [
      ...[AppLifecycleState.hidden, AppLifecycleState.inactive],
      AppLifecycleState.resumed,
    ]) {
      tester.binding.handleAppLifecycleStateChanged(state);
    }
    await _settle(tester);
    expect(count(), 3);

    harness.duel.states = [duelFailed(AppErrorCode.networkUnavailable)];
    await _tap(tester, find.text('Durumu yenile'));
    expect(find.text('Karar şu anda kontrol edilemiyor.'), findsOneWidget);
    harness.duel.states = [Success(completedOf(opponentCompleted: true))];
    await _tap(tester, find.text('Durumu yenile'));
    expect(find.text('Karar hazırlanıyor.'), findsOneWidget);
    harness.duel.states = [Success(terminalOf())];
    await tester.pump(const Duration(seconds: 15));
    await _settle(tester);
    expect(AppHarness.location(tester), _result);
    final calls = count();
    await tester.pump(const Duration(seconds: 60));
    expect(count(), calls);
  });

  testWidgets('waiting is only for a finished side', (tester) async {
    await _open(tester, _wait);
    expect(AppHarness.location(tester), _detail);
    expect(find.byType(DuelWaitPage), findsNothing);
  });

  group('result', () {
    // UI-DUEL-TC-023/026
    testWidgets('shows both totals and only own answers', (tester) async {
      await _open(
        tester,
        _result,
        script: (duel) => duel.histories = [
          Success(historyOf([historyItemOf()])),
        ],
      );
      for (final text in [
        ...['Lehine karar!', '4 : 2', '4 doğru', '2 doğru', 'bora_test'],
        ...['Arkadaş düellosu · Lig puanı değişmez', 'Senin cevapların'],
        'Anayasa Hukuku · 5 soru',
      ]) {
        expect(find.text(text), findsOneWidget, reason: text);
      }
      expect(find.text('Doğru'), findsNWidgets(4));
      await _tap(tester, find.text('5. soru'));
      expect(AppHarness.location(tester), '$_detail/review/4');
      expect(_options(tester).map((card) => card.mark).take(2), [
        DuelOptionMark.correct,
        DuelOptionMark.wrong,
      ]);
      for (final text in [
        ...['Yanlış cevap', 'Onaylı açıklama', 'Kaynak: Anayasa m. 13 · v1'],
        'Yapay zekâ açıklaması henüz kullanılamıyor.',
      ]) {
        expect(find.text(text), findsOneWidget, reason: text);
      }
      expect(_options(tester).every((card) => card.onSelect == null), isTrue);
      await _tap(tester, find.text('Karara dön'));
      await _tap(tester, find.text('Açıklamalarla incele'));
      expect(AppHarness.location(tester), '$_detail/review/0');
    });

    testWidgets('names every verdict as the server decided it', (tester) async {
      final harness = await _open(tester, _result);
      for (final (outcome, resolution, title) in [
        (DuelOutcome.draw, DuelResolution.normal, 'Uzlaşma'),
        (DuelOutcome.loss, DuelResolution.normal, 'Aleyhine karar'),
        (DuelOutcome.win, DuelResolution.forfeit, 'Hükmen kazandın'),
        (DuelOutcome.loss, DuelResolution.forfeit, 'Hükmen kaybettin'),
      ]) {
        harness.duel.results = [
          Success(
            duelResultOf(
              outcome: outcome,
              resolution: resolution,
              opponent: duelScoreOf(1, 1),
            ),
          ),
        ];
        AppHarness.router(tester).go('/duel');
        await _settle(tester);
        AppHarness.router(tester).go(_result);
        await _settle(tester);
        expect(find.text(title), findsOneWidget);
        // UI-DUEL-TC-024: questions never opened are not counted as blank.
        expect(find.text('2/5 soru'), findsOneWidget);
        expect(
          find.text(
            'Çözüm süresi sonunda yalnız bir taraf düelloyu tamamladı.',
          ),
          resolution == DuelResolution.forfeit ? findsOneWidget : findsNothing,
        );
      }
    });

    // UI-DUEL-TC-025/027
    testWidgets('a cancelled duel has no score and no review', (tester) async {
      final harness = await _open(
        tester,
        _result,
        script: (duel) => duel.results = [
          Success(cancelledOf(DuelCancellation.contentWithdrawn)),
        ],
      );
      expect(find.text('Düello iptal edildi'), findsOneWidget);
      expect(find.text('Lig puanı değişmedi'), findsOneWidget);
      expect(find.text('Açıklamalarla incele'), findsNothing);
      expect(find.textContaining(' : '), findsNothing);
      expect(harness.duel.count('review'), 0);
      AppHarness.router(tester).go('$_detail/review/0');
      await _settle(tester);
      expect(find.byType(DuelReviewPage), findsOneWidget);
      expect(find.byType(DuelOptionCard), findsNothing);
      expect(
        find.text('Bu soru için gösterilecek bir cevabın yok.'),
        findsOneWidget,
      );
    });

    testWidgets('an account state of the opponent stays private', (
      tester,
    ) async {
      await _open(
        tester,
        _result,
        script: (duel) => duel.results = [
          Success(cancelledOf(DuelCancellation.accountSuspended)),
        ],
      );
      expect(find.text('Düello tamamlanamadı.'), findsOneWidget);
    });

    testWidgets('a withdrawn answer and a gone opponent stay unknown', (
      tester,
    ) async {
      await _open(
        tester,
        _result,
        script: (duel) => duel
          ..results = [Success(duelResultOf(isOpponentGone: true))]
          ..reviews = [
            Success([const WithdrawnDuelAnswer(0), reviewedOf(1, null)]),
          ],
      );
      expect(find.text('4 : –'), findsOneWidget);
      expect(find.text(unknownOpponent), findsOneWidget);
      expect(find.text('Sonuç bilgisi yok'), findsOneWidget);
      expect(find.text('İçerik geri çekildi'), findsOneWidget);
      await _tap(tester, find.text('1. soru'));
      expect(AppHarness.location(tester), _result);
      await _tap(tester, find.text('Açıklamalarla incele'));
      expect(AppHarness.location(tester), '$_detail/review/1');
      expect(find.text('Süre doldu · Boş bırakıldı'), findsOneWidget);
    });

    testWidgets('a running duel leads back to its detail', (tester) async {
      final harness = await _open(
        tester,
        _result,
        script: (duel) =>
            duel.results = [duelFailed(AppErrorCode.resultNotReady)],
      );
      expect(find.byType(DuelDetailPage), findsOneWidget);
      expect(harness.duel.count('open'), 0);
      AppHarness.router(tester).go('$_detail/review/0');
      await _settle(tester);
      expect(find.byType(DuelDetailPage), findsOneWidget);
      expect(find.byType(DuelResultPage), findsNothing);
    });
  });

  testWidgets('every page fits a small screen with large text', (tester) async {
    final harness = await _open(
      tester,
      '/duel',
      size: const Size(320, 568),
      textScale: 2,
      script: (duel) => duel
        ..lobbies = [
          Success(
            lobbyOf(
              incoming: [
                invitationOf(),
                invitationOf(duelId: duelIdOf(2)),
              ],
              active: [duelItemOf(duelId: duelIdOf(3))],
            ),
          ),
        ]
        ..histories = [
          Success(historyOf([historyItemOf()])),
        ],
    );
    expect(tester.takeException(), isNull);
    harness.duel.states = [Success(betweenOf(0, item: invitationOf()))];
    for (final location in [_detail, _result, '$_detail/review/4']) {
      AppHarness.router(tester).go(location);
      await _settle(tester);
      expect(AppHarness.location(tester), location);
      expect(tester.takeException(), isNull, reason: location);
    }
    harness.duel.states = [Success(completedOf())];
    AppHarness.router(tester).go(_wait);
    await _settle(tester);
    expect(tester.takeException(), isNull);
  });
}
