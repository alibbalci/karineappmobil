import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/auth_session.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_detail_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_lobby_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_result_page.dart';
import 'package:karine_app/features/home/presentation/pages/home_page.dart';
import 'package:karine_app/features/league/domain/entities/league.dart';
import 'package:karine_app/features/league/presentation/pages/league_history_page.dart';
import 'package:karine_app/features/league/presentation/pages/league_page.dart';
import 'package:karine_app/features/notifications/domain/entities/app_notification.dart';
import 'package:karine_app/features/notifications/presentation/pages/announcement_page.dart';
import 'package:karine_app/features/notifications/presentation/pages/notifications_page.dart';
import 'package:karine_app/features/notifications/presentation/widgets/notification_row.dart';
import 'package:karine_app/features/profile/presentation/pages/profile_page.dart';
import 'package:karine_app/shared/widgets/karine_bottom_nav.dart';
import 'package:karine_app/shared/widgets/light_feedback.dart';

import '../auth/auth_fakes.dart';
import '../duel/duel_fakes.dart';
import '../home/home_fakes.dart';
import '../league/league_fakes.dart';
import 'notification_fakes.dart';

const _markAll = 'Tümünü okundu işaretle';

/// Opens the list from the bell of Home in the real app of a ready account.
Future<AppHarness> _open(
  WidgetTester tester,
  List<Result<NotificationPage>> pages, {
  void Function(AppHarness harness)? script,
  int homeUnread = 0,
  Size size = const Size(390, 844),
  double textScale = 1,
}) async {
  final harness = AppHarness(signedIn: sessionA);
  harness.repository.access = accessOf(SessionState.ready);
  // A missing league membership would use the first operation ID.
  harness.home.result = Success(
    overviewOf(unread: homeUnread, card: readyCard()),
  );
  harness.notifications.pages = pages;
  script?.call(harness);
  await harness.pump(tester, size: size, textScale: textScale);
  await tester.tap(find.byIcon(Icons.notifications_none));
  await settle(tester);
  return harness;
}

bool _canMarkAll(WidgetTester tester) => tester
    .widget<TextButton>(
      find.ancestor(of: find.text(_markAll), matching: find.byType(TextButton)),
    )
    .enabled;

NotificationRow _row(WidgetTester tester, int index) =>
    tester.widget<NotificationRow>(find.byKey(ValueKey(noticeId(index))));

Future<void> _resume(WidgetTester tester) async {
  for (final state in [
    ...[AppLifecycleState.inactive, AppLifecycleState.hidden],
    ...[AppLifecycleState.paused, AppLifecycleState.hidden],
    ...[AppLifecycleState.inactive, AppLifecycleState.resumed],
  ]) {
    tester.binding.handleAppLifecycleStateChanged(state);
  }
  await settle(tester);
}

void main() {
  group('list', () {
    // UI-NOTIF-TC-003
    testWidgets('shows the texts, dates and what is unread', (tester) async {
      final semantics = tester.ensureSemantics();
      await _open(tester, [
        Success(
          pageOf([
            noticeOf(0, title: 'Yeni düello daveti', body: 'bora davet etti.'),
            noticeOf(60, title: 'Yeni rozet', isRead: true),
          ]),
        ),
      ]);
      expect(find.byType(NotificationsPage), findsOneWidget);
      expect(find.byType(KarineBottomNav), findsNothing);
      expect(find.text('Bildirimler'), findsOneWidget);
      expect(find.text('15.01.2026 12:00'), findsOneWidget);
      expect(find.text('15.01.2026 11:00'), findsOneWidget);
      expect(
        find.bySemanticsLabel(RegExp('Yeni düello daveti[^]*Okunmadı')),
        findsOneWidget,
      );
      expect(find.bySemanticsLabel(RegExp('Okunmadı')), findsOneWidget);
      expect(
        tester.getTopLeft(find.text('Yeni düello daveti')).dy,
        lessThan(tester.getTopLeft(find.text('Yeni rozet')).dy),
      );
      await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
      await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
      await expectLater(tester, meetsGuideline(textContrastGuideline));
      semantics.dispose();
    });

    // UI-NOTIF-TC-017
    testWidgets('tells loading, empty, failed and offline apart', (
      tester,
    ) async {
      final harness = await _open(tester, [
        notificationFailed(AppErrorCode.internalError),
        Success(pageOf(const [])),
        Success(pageOf([noticeOf(1)])),
        notificationFailed(AppErrorCode.networkUnavailable),
      ]);
      expect(find.text('Bildirimlerin yüklenemedi.'), findsOneWidget);
      expect(find.text('Henüz bildirimin yok.'), findsNothing);
      final gate = harness.notifications.gate = Completer();
      await tester.tap(find.text('Tekrar dene'));
      await tester.pump();
      expect(find.byType(LightSkeleton), findsOneWidget);
      gate.complete();
      harness.notifications.gate = null;
      await settle(tester);
      expect(find.text('Henüz bildirimin yok.'), findsOneWidget);
      expect(_canMarkAll(tester), isFalse);

      await _resume(tester);
      expect(find.text('Bildirim 1'), findsOneWidget);
      expect(_canMarkAll(tester), isTrue);
      await _resume(tester);
      expect(find.text('Bildirimlerin güncel olmayabilir.'), findsOneWidget);
      expect(find.text('Bildirim 1'), findsOneWidget);
      expect(_canMarkAll(tester), isFalse);
      expect(_row(tester, 1).onOpen, isNull);
    });

    testWidgets('loads more, keeps the rows and retries in place', (
      tester,
    ) async {
      final harness = await _open(tester, [
        Success(pageOf([noticeOf(1)], nextCursor: 'c')),
        notificationFailed(AppErrorCode.internalError),
        Success(pageOf([noticeOf(2)])),
      ]);
      await tapText(tester, 'Daha fazla göster');
      expect(find.text('Bildirim 1'), findsOneWidget);
      await tapText(tester, 'Tekrar dene');
      expect(find.text('Bildirim 2'), findsOneWidget);
      expect(find.text('Daha fazla göster'), findsNothing);
      expect(harness.notifications.calls, ['page first', 'page c', 'page c']);
    });

    // UI-NOTIF-TC-018
    testWidgets('fits a small screen with large text', (tester) async {
      await _open(
        tester,
        [
          Success(
            pageOf([
              for (var index = 0; index < 8; index++)
                noticeOf(
                  index,
                  title: 'Düellonu tamamlamayı unutma',
                  body: 'Düellonun bitişine bir saatten az kaldı. ' * 5,
                ),
            ], nextCursor: 'c'),
          ),
        ],
        size: const Size(320, 640),
        textScale: 2,
      );
      expect(tester.takeException(), isNull);
      await tester.ensureVisible(find.text('Daha fazla göster'));
      expect(tester.takeException(), isNull);
    });
  });

  group('mark all', () {
    // UI-NOTIF-TC-007
    testWidgets('says that it runs and keeps what is still unread', (
      tester,
    ) async {
      final harness = await _open(tester, [
        Success(pageOf([noticeOf(1)], unread: 201)),
        Success(pageOf([noticeOf(2), noticeOf(1, isRead: true)])),
      ]);
      final gate = harness.notifications.gate = Completer();
      harness.notifications.bulks = [
        bulkOf(isDone: false, unread: 2),
        bulkOf(isDone: true, unread: 1),
      ];
      await tester.tap(find.text(_markAll));
      await tester.pump();
      expect(find.text('Bildirimler işaretleniyor…'), findsOneWidget);
      expect(_canMarkAll(tester), isFalse);
      expect(_row(tester, 1).notification.isRead, isFalse);
      gate.complete();
      await settle(tester);
      expect(find.text('Bildirimler işaretleniyor…'), findsNothing);
      expect(_row(tester, 1).notification.isRead, isTrue);
      expect(_row(tester, 2).notification.isRead, isFalse);
      expect(_canMarkAll(tester), isTrue);
    });

    testWidgets('offers to go on or to try again', (tester) async {
      final harness = await _open(tester, [
        Success(pageOf([noticeOf(1)], unread: 1500)),
      ]);
      harness.notifications.bulks = [bulkOf(isDone: false, unread: 500)];
      await tapText(tester, _markAll);
      expect(harness.notifications.count('bulk'), 5);
      harness.notifications.bulks = [
        notificationFailed(AppErrorCode.timeout),
        bulkOf(isDone: true, unread: 0),
      ];
      await tapText(tester, 'Devam et');
      expect(find.text('Bildirimler işaretlenemedi.'), findsOneWidget);
      await tapText(tester, 'Tekrar dene');
      expect(find.text('Bildirimler işaretlenemedi.'), findsNothing);
      expect(
        harness.notifications.count('bulk ${AppHarness.operationId(1)}'),
        7,
      );
    });
  });

  group('row', () {
    final duel = [
      Success(pageOf([noticeOf(1), noticeOf(2)])),
    ];

    // UI-NOTIF-TC-001/002/004
    testWidgets('reads, opens the duel and lowers the count of Home', (
      tester,
    ) async {
      final harness = await _open(
        tester,
        [
          Success(pageOf([noticeOf(1), noticeOf(2)], unread: 120)),
          Success(
            pageOf([noticeOf(1, isRead: true), noticeOf(2)], unread: 119),
          ),
        ],
        homeUnread: 120,
        script: (harness) {
          harness.notifications
            ..reads = [readWith(119)]
            ..targets = [const Success(DuelTarget(duelIdA))];
        },
      );
      await tapText(tester, 'Bildirim 1');
      expect(find.byType(DuelDetailPage), findsOneWidget);
      expect(AppHarness.location(tester), '/duel/$duelIdA');
      // Nothing is accepted or started by looking at it.
      expect(harness.duel.calls.any((call) => call.contains('respond')), false);
      await tester.binding.handlePopRoute();
      await settle(tester);
      expect(find.byType(NotificationsPage), findsOneWidget);

      // Home knows the new count before its own answer arrives.
      harness.home.gate = Completer();
      await tester.tap(find.byTooltip('Geri'));
      await tester.pump(const Duration(seconds: 1));
      await tester.pump(const Duration(seconds: 1));
      expect(find.byType(HomePage), findsOneWidget);
      expect(find.text('99+'), findsOneWidget);
      final semantics = tester.ensureSemantics();
      await tester.pump();
      expect(
        find.bySemanticsLabel('Bildirimler, 119 okunmamış'),
        findsOneWidget,
      );
      semantics.dispose();
    });

    testWidgets('a result opens the verdict and leads back here', (
      tester,
    ) async {
      await _open(
        tester,
        [
          Success(pageOf([noticeOf(1, kind: NotificationKind.duelResult)])),
        ],
        script: (harness) => harness.notifications.targets = [
          const Success(DuelTarget(duelIdA)),
        ],
      );
      await tapText(tester, 'Bildirim 1');
      expect(find.byType(DuelResultPage), findsOneWidget);
      await tapText(tester, 'Bildirimlere dön');
      expect(find.byType(NotificationsPage), findsOneWidget);
    });

    // UI-NOTIF-TC-006
    testWidgets('an expired invitation leads to the lobby', (tester) async {
      await _open(
        tester,
        duel,
        script: (harness) => harness.notifications.targets = [
          const Success(ExpiredInviteTarget()),
        ],
      );
      await tapText(tester, 'Bildirim 1');
      expect(find.byType(DuelLobbyPage), findsOneWidget);
      expect(find.text('Bu davetin süresi doldu.'), findsOneWidget);
      AppHarness.router(tester).go('/home');
      await settle(tester);
      AppHarness.router(tester).go('/duel');
      await settle(tester);
      expect(find.text('Bu davetin süresi doldu.'), findsNothing);
    });

    // UI-NOTIF-TC-005
    testWidgets('a closed target or a failure stays on the list', (
      tester,
    ) async {
      final harness = await _open(tester, duel);
      await tapText(tester, 'Bildirim 1');
      expect(find.byType(NotificationsPage), findsOneWidget);
      expect(
        find.text('Bu bildirimle ilgili içerik artık kullanılamıyor.'),
        findsOneWidget,
      );
      expect(_row(tester, 1).notification.isRead, isTrue);
      harness.notifications.reads = [
        notificationFailed(AppErrorCode.networkUnavailable),
      ];
      await tapText(tester, 'Bildirim 2');
      expect(find.text('Bildirim açılamadı. Tekrar dene.'), findsOneWidget);
      expect(_row(tester, 2).notification.isRead, isFalse);
    });

    // UI-NOTIF-TC-014
    testWidgets('a promotion marks its own closed week', (tester) async {
      final harness = await _open(
        tester,
        duel,
        script: (harness) {
          harness.notifications.targets = [
            const Success(LeagueWeekTarget('2026-01-05')),
          ];
          harness.league.histories = [
            Success(
              LeagueHistory(
                items: [
                  for (var day = 12; day > 0; day--)
                    closedWeekOf(seasonId: '2025-12-${day + 10}'),
                  closedWeekOf(
                    tier: LeagueTier.sulh,
                    transition: LeagueTransition.promoted,
                  ),
                ],
                nextCursor: null,
              ),
            ),
          ];
        },
      );
      await tapText(tester, 'Bildirim 1');
      expect(find.byType(LeagueHistoryPage), findsOneWidget);
      expect(
        tester.getBottomLeft(find.text('Sulh Ligi → Asliye Ligi')).dy,
        lessThan(844),
      );
      await tester.tap(find.byTooltip('Geri'));
      await settle(tester);
      expect(find.byType(NotificationsPage), findsOneWidget);

      harness.league.histories = [
        Success(LeagueHistory(items: const [], nextCursor: null)),
      ];
      await tapText(tester, 'Bildirim 2');
      expect(find.byType(LeaguePage), findsOneWidget);
    });

    testWidgets('titles and badges open their part of the profile', (
      tester,
    ) async {
      await _open(
        tester,
        duel,
        size: const Size(390, 560),
        script: (harness) => harness.notifications.targets = [
          const Success(TitlesTarget()),
          const Success(BadgesTarget()),
        ],
      );
      for (final (row, heading) in [
        ('Bildirim 1', 'Unvan yolculuğu'),
        ('Bildirim 2', 'Rozetler'),
      ]) {
        await tapText(tester, row);
        expect(find.byType(ProfilePage), findsOneWidget);
        final top = tester.getTopLeft(find.text(heading)).dy;
        expect(top, inInclusiveRange(60, 200), reason: heading);
        AppHarness.router(tester).go('/notifications');
        await settle(tester);
      }
      AppHarness.router(tester).go('/profile');
      await settle(tester);
      expect(tester.getTopLeft(find.text('Ada Test')).dy, greaterThan(60));
    });

    testWidgets('another account sees neither the list nor its target', (
      tester,
    ) async {
      final harness = await _open(
        tester,
        duel,
        script: (harness) => harness.notifications.targets = [
          const Success(DuelTarget(duelIdA)),
        ],
      );
      final gate = harness.notifications.gate = Completer();
      await tester.tap(find.text('Bildirim 1'));
      await tester.pump();
      harness.notifications
        ..gate = null
        ..pages = [
          Success(pageOf([noticeOf(7)])),
        ];
      const other = AuthSession(
        uid: 'uid-b',
        email: 'karine_test_002@example.test',
        emailVerified: true,
      );
      harness.repository
        ..current = other
        ..emit(const Success(other));
      await settle(tester);
      gate.complete();
      await settle(tester);
      expect(find.byType(DuelDetailPage), findsNothing);
      AppHarness.router(tester).go('/notifications');
      await settle(tester);
      expect(find.text('Bildirim 1'), findsNothing);
      expect(find.text('Bildirim 7'), findsOneWidget);
    });
  });

  group('announcement', () {
    final body = List.generate(60, (line) => 'Duyuru satırı $line').join('\n');
    List<Result<NotificationPage>> pages() => [
      Success(
        pageOf([
          noticeOf(
            1,
            kind: NotificationKind.announcement,
            title: 'Bakım duyurusu',
            body: '$body\n<b>https://example.test</b>',
          ),
          noticeOf(2),
        ]),
      ),
    ];
    final location = '/notifications/${noticeId(1)}';

    // UI-NOTIF-TC-015/018
    testWidgets('shows the whole text as plain text', (tester) async {
      final harness = await _open(
        tester,
        pages(),
        size: const Size(320, 640),
        textScale: 2,
        script: (harness) => harness.notifications.targets = [
          const Success(AnnouncementTarget()),
        ],
      );
      await tapText(tester, 'Bakım duyurusu');
      expect(AppHarness.location(tester), location);
      expect(find.byType(AnnouncementPage), findsOneWidget);
      expect(find.text('Duyuru'), findsOneWidget);
      final text = find.textContaining('<b>https://example.test</b>');
      expect(tester.widget<Text>(text).maxLines, isNull);
      expect(tester.takeException(), isNull);
      // Opening asked once and the page itself once more.
      expect(harness.notifications.count('target'), 2);
      await tapText(tester, 'Bildirimlere dön');
      expect(find.byType(NotificationsPage), findsOneWidget);
    });

    // UI-NOTIF-TC-016
    testWidgets('disappears when it is withdrawn', (tester) async {
      final harness = await _open(
        tester,
        pages(),
        script: (harness) => harness.notifications.targets = [
          const Success(AnnouncementTarget()),
        ],
      );
      await tapText(tester, 'Bakım duyurusu');
      harness.notifications.targets = [
        notificationFailed(AppErrorCode.networkUnavailable),
      ];
      await _resume(tester);
      expect(find.textContaining('Duyuru satırı 1'), findsOneWidget);
      expect(find.text('Bildirimlerin güncel olmayabilir.'), findsOneWidget);
      harness.notifications.targets = [const Success(UnavailableTarget())];
      await _resume(tester);
      expect(find.text('Duyuru artık kullanılamıyor.'), findsOneWidget);
      expect(find.textContaining('Duyuru satırı'), findsNothing);
    });

    testWidgets('a link opens only an announcement of the loaded list', (
      tester,
    ) async {
      final harness = await _open(tester, pages());
      final router = AppHarness.router(tester);
      for (final other in [
        '/notifications/${noticeId(2)}',
        '/notifications/${noticeId(3)}',
      ]) {
        router.go(other);
        await settle(tester);
        expect(AppHarness.location(tester), '/notifications');
        expect(find.byType(AnnouncementPage), findsNothing);
      }
      router.go(location);
      await settle(tester);
      expect(find.text('Duyuru artık kullanılamıyor.'), findsOneWidget);
      await harness.pump(tester);
      AppHarness.router(tester).go(location);
      await settle(tester);
      expect(AppHarness.location(tester), '/notifications');
    });
  });
}
