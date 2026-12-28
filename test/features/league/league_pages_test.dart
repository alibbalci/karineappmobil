import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_lobby_page.dart';
import 'package:karine_app/features/league/domain/entities/league.dart';

import '../auth/auth_fakes.dart';
import '../home/home_fakes.dart';
import 'league_fakes.dart';

const _pendingText = 'Lig grubun hazırlanıyor.';
const _closingText = 'Dönem kapanıyor. Yeni haftanın sıralaması hazırlanıyor.';
const _promotionLine = 'Terfi hattı · İlk 3 (LP > 0)';
const _demotionLine = 'Düşme hattı · Son 2';
const _smallGroupText =
    'Bu grupta en az 6 oyuncu olana kadar '
    'terfi veya düşme hattı uygulanmaz.';

Future<AppHarness> _open(
  WidgetTester tester,
  String location, {
  void Function(FakeLeagueRepository league)? script,
  Size size = const Size(390, 844),
  double textScale = 1,
}) async {
  final harness = AppHarness(signedIn: sessionA);
  harness.repository.access = accessOf(SessionState.ready);
  harness.home.result = Success(overviewOf(card: readyCard()));
  script?.call(harness.league);
  await harness.pump(tester, size: size, textScale: textScale);
  AppHarness.router(tester).go(location);
  await settle(tester);
  return harness;
}

/// Shows [overview] in a fresh app.
Future<AppHarness> _show(WidgetTester tester, LeagueOverview overview) => _open(
  tester,
  '/league',
  script: (league) => league.overviews = [Success(overview)],
);

double _top(WidgetTester tester, String text) =>
    tester.getTopLeft(find.text(text)).dy;

void _changeLifecycle(WidgetTester tester, List<AppLifecycleState> states) {
  for (final state in states) {
    tester.binding.handleAppLifecycleStateChanged(state);
  }
}

void main() {
  // UI-LEAGUE-TC-001
  testWidgets('a new member sees the real league, rank and points', (
    tester,
  ) async {
    await _show(
      tester,
      leagueOf(serverTime: t0.subtract(const Duration(minutes: 5))),
    );
    for (final text in [
      ...['Haftalık sıralama', '1. kademe', 'Sulh Ligi', '1. sıra · 0 LP'],
      ...['Dönem sonu · 3g 12sa', '12.01.2026 – 18.01.2026'],
      ...['Lig puanı · 1/8 oyuncu', 'Sen · 1 galibiyet', '0 LP'],
      ...[_smallGroupText, 'Sulh en alt ligdir.'],
    ]) {
      expect(find.text(text), findsOneWidget, reason: text);
    }
  });

  // UI-LEAGUE-TC-003/004/005/009
  testWidgets('shows eight members in the order of the server', (tester) async {
    await _show(
      tester,
      leagueOf(
        tier: LeagueTier.asliye,
        size: 8,
        ownRank: 5,
        lp: 21,
        zone: PromotionZone.outOfZone,
      ),
    );
    final tops = [
      for (var rank = 1; rank <= 8; rank++) _top(tester, 'uye_${8 - rank}'),
    ];
    expect(tops, [...tops]..sort());
    expect(find.text('Lig puanı · 8/8 oyuncu'), findsOneWidget);
    expect(find.text('Sen · 5 galibiyet'), findsOneWidget);
    expect(find.text('Asliye Ligi'), findsOneWidget);
    expect(find.textContaining('Tebrikler'), findsNothing);
  });

  // UI-LEAGUE-TC-005/006/007/008
  testWidgets('draws only the lines that apply to the group', (tester) async {
    for (final (tier, size, hasPromotion, hasDemotion) in [
      (LeagueTier.asliye, 8, true, true),
      (LeagueTier.asliye, 6, true, true),
      (LeagueTier.asliye, 5, false, false),
      (LeagueTier.sulh, 8, true, false),
      (LeagueTier.genelKurul, 8, false, true),
    ]) {
      await _show(tester, leagueOf(tier: tier, size: size));
      final reason = '${tier.name} $size';
      final promotion = find.text(_promotionLine);
      final demotion = find.text(_demotionLine);
      expect(
        promotion,
        hasPromotion ? findsOneWidget : findsNothing,
        reason: reason,
      );
      expect(
        demotion,
        hasDemotion ? findsOneWidget : findsNothing,
        reason: reason,
      );
      if (hasPromotion) {
        final top = _top(tester, _promotionLine);
        expect(top, greaterThan(_top(tester, 'uye_${size - 3}')));
        expect(top, lessThan(_top(tester, 'uye_${size - 4}')));
      }
      if (hasDemotion) {
        final top = _top(tester, _demotionLine);
        expect(top, greaterThan(_top(tester, 'uye_2')));
        expect(top, lessThan(_top(tester, 'uye_1')));
      }
      expect(
        find.text(_smallGroupText),
        size < 6 ? findsOneWidget : findsNothing,
      );
      expect(
        find.text('Genel Kurul en üst ligdir.'),
        tier == LeagueTier.genelKurul ? findsOneWidget : findsNothing,
      );
    }
  });

  // UI-LEAGUE-TC-002
  testWidgets('a pending group shows no number and is asked again', (
    tester,
  ) async {
    final harness = await _open(tester, '/league');
    expect(find.text(_pendingText), findsOneWidget);
    expect(find.textContaining(' LP'), findsNothing);
    expect(find.textContaining('. sıra'), findsNothing);
    expect(find.text('Rakip bul'), findsNothing);

    var calls = harness.league.count('overview');
    await tapText(tester, 'Durumu yenile');
    expect(harness.league.count('overview'), calls + 1);

    // Nothing is asked in the background.
    _changeLifecycle(tester, [
      ...[AppLifecycleState.inactive, AppLifecycleState.hidden],
      AppLifecycleState.paused,
    ]);
    calls = harness.league.calls.length;
    await tester.pump(const Duration(minutes: 1));
    expect(harness.league.calls, hasLength(calls));
    _changeLifecycle(tester, [
      ...[AppLifecycleState.hidden, AppLifecycleState.inactive],
      AppLifecycleState.resumed,
    ]);
    await settle(tester);

    harness.league.overviews = [Success(leagueOf())];
    await tester.pump(const Duration(seconds: 15));
    await settle(tester);
    expect(find.text('1. sıra · 0 LP'), findsOneWidget);
    calls = harness.league.calls.length;
    await tester.pump(const Duration(minutes: 1));
    expect(harness.league.calls, hasLength(calls));
  });

  // UI-LEAGUE-TC-010/011/019
  testWidgets('the end of the week hides the old ranking', (tester) async {
    final harness = await _show(
      tester,
      leagueOf(
        lp: 9,
        serverTime: weekOfT0.endsAt.subtract(const Duration(seconds: 30)),
      ),
    );
    expect(find.text('1. sıra · 9 LP'), findsOneWidget);
    final calls = harness.league.count('overview');
    harness.league.overviews = [Success(pendingLeague(season: nextWeek))];
    harness.now = harness.now.add(const Duration(days: 9));
    await tester.pump(const Duration(seconds: 10));
    expect(harness.league.count('overview'), calls);
    expect(find.textContaining('sn'), findsOneWidget);

    harness.league.overviews = [
      leagueFailed(AppErrorCode.internalError),
      Success(leagueOf(tier: LeagueTier.asliye, season: nextWeek)),
    ];
    await tester.pump(const Duration(seconds: 20));
    await tester.pump();
    expect(harness.league.count('overview'), calls + 1);
    expect(find.text(_closingText), findsOneWidget);
    expect(find.textContaining(' LP'), findsNothing);
    await tester.pump(const Duration(seconds: 15));
    await settle(tester);
    expect(find.text('Asliye Ligi'), findsOneWidget);
    expect(find.text('1. sıra · 0 LP'), findsOneWidget);
    expect(find.text('19.01.2026 – 25.01.2026'), findsOneWidget);
  });

  // UI-LEAGUE-TC-012
  testWidgets('an error invents no ranking', (tester) async {
    final harness = await _open(
      tester,
      '/league',
      script: (league) =>
          league.overviews = [leagueFailed(AppErrorCode.internalError)],
    );
    expect(find.text('Lig bilgileri yüklenemedi.'), findsOneWidget);
    expect(find.textContaining(' LP'), findsNothing);
    harness.league.overviews = [Success(leagueOf(lp: 3))];
    await tapText(tester, 'Tekrar dene');
    expect(find.text('1. sıra · 3 LP'), findsOneWidget);

    harness.league.overviews = [leagueFailed(AppErrorCode.networkUnavailable)];
    AppHarness.router(tester).go('/home');
    await settle(tester);
    AppHarness.router(tester).go('/league');
    await settle(tester);
    expect(find.text('1. sıra · 3 LP'), findsOneWidget);
    expect(
      find.text('İnternet bağlantısı yok. Lig bilgileri güncel olmayabilir.'),
      findsOneWidget,
    );
  });

  // UI-LEAGUE-TC-017
  testWidgets('finding an opponent only opens the ranked form', (tester) async {
    final harness = await _show(tester, leagueOf());
    await tapText(tester, 'Rakip bul');
    expect(find.byType(DuelLobbyPage), findsOneWidget);
    expect(AppHarness.location(tester), '/duel?mode=ranked');
    expect(find.text('Rakip bul'), findsOneWidget);
    expect(harness.duel.count('join'), 0);
  });

  // UI-LEAGUE-TC-013/014
  testWidgets('the history tells what was decided', (tester) async {
    final harness = await _show(tester, leagueOf());
    await tapText(tester, 'Geçmiş dönemler');
    expect(AppHarness.location(tester), '/league/history');
    expect(find.text('Henüz tamamlanmış lig dönemin yok.'), findsOneWidget);
    await tester.binding.handlePopRoute();
    await settle(tester);
    expect(AppHarness.location(tester), '/league');

    harness.league.histories = [
      Success(
        LeagueHistory(
          items: [
            closedWeekOf(
              seasonId: '2026-01-05',
              transition: LeagueTransition.promoted,
              nextTier: LeagueTier.istinaf,
            ),
            closedWeekOf(seasonId: '2025-12-29'),
          ],
          nextCursor: 'next',
        ),
      ),
      leagueFailed(AppErrorCode.internalError),
      Success(
        LeagueHistory(
          items: [
            closedWeekOf(
              seasonId: '2025-12-22',
              transition: LeagueTransition.demoted,
              nextTier: LeagueTier.sulh,
            ),
          ],
          nextCursor: null,
        ),
      ),
    ];
    await tapText(tester, 'Geçmiş dönemler');
    expect(find.text('Terfi ettin'), findsOneWidget);
    expect(find.text('Asliye Ligi → İstinaf Ligi'), findsOneWidget);
    expect(find.text('Liginde kaldın'), findsOneWidget);
    expect(find.text('2. sıra · 9 LP'), findsNWidgets(2));

    await tapText(tester, 'Daha fazla göster');
    expect(find.text('Geçmiş dönemler yüklenemedi.'), findsOneWidget);
    expect(find.text('Terfi ettin'), findsOneWidget);
    await tapText(tester, 'Tekrar dene');
    expect(harness.league.calls.last, 'history next');
    expect(find.text('Bir alt lige düştün'), findsOneWidget);
    expect(find.text('Asliye Ligi → Sulh Ligi'), findsOneWidget);
    expect(find.text('Daha fazla göster'), findsNothing);
  });

  // UI-LEAGUE-TC-018
  testWidgets('both pages fit a small screen with large text', (tester) async {
    await _open(
      tester,
      '/league',
      size: const Size(320, 568),
      textScale: 2,
      script: (league) => league
        ..overviews = [
          Success(
            leagueOf(
              tier: LeagueTier.genelKurul,
              size: 8,
              ownRank: 8,
              username: 'uzun_kullanici_adi',
            ),
          ),
        ]
        ..histories = [
          Success(LeagueHistory(items: [closedWeekOf()], nextCursor: 'next')),
        ],
    );
    expect(tester.takeException(), isNull);
    // The strip shows the own league, which is its last one.
    final current = tester.getRect(find.text('Genel\nKurul'));
    expect(current.right, lessThanOrEqualTo(320));
    await tester.ensureVisible(find.text('Rakip bul'));
    await settle(tester);
    expect(tester.takeException(), isNull);
    AppHarness.router(tester).go('/league/history');
    await settle(tester);
    expect(find.text('Liginde kaldın'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
