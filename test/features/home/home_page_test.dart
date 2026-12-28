import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/app/di/home_providers.dart';
import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/home/domain/entities/home_overview.dart';
import 'package:karine_app/features/home/presentation/pages/home_page.dart';
import 'package:karine_app/features/home/presentation/widgets/continue_card.dart';
import 'package:karine_app/features/home/presentation/widgets/course_row.dart';
import 'package:karine_app/features/home/presentation/widgets/duel_hero.dart';
import 'package:karine_app/features/home/presentation/widgets/home_skeleton.dart';
import 'package:karine_app/features/home/presentation/widgets/practice_card.dart';
import 'package:karine_app/shared/theme/karine_theme.dart';
import 'package:karine_app/shared/widgets/karine_bottom_nav.dart';

import 'home_fakes.dart';

/// Home inside the real navigation bar; [opened] records every callback.
final class _HomeHarness {
  final repository = FakeHomeRepository();
  final List<String> opened = [];

  Future<void> pump(
    WidgetTester tester, {
    HomeOverview? overview,
    Size size = const Size(390, 844),
    double textScale = 1,
  }) async {
    if (overview != null) {
      repository.result = Success(overview);
    }
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = size;
    tester.platformDispatcher.textScaleFactorTestValue = textScale;
    addTearDown(tester.view.reset);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await tester.pumpWidget(
      ProviderScope(
        key: UniqueKey(),
        overrides: [homeRepositoryProvider.overrideWithValue(repository)],
        child: MaterialApp(
          theme: KarineTheme.light,
          home: Scaffold(
            extendBody: true,
            body: HomePage(
              uid: 'uid-a',
              onOpenNotifications: () => opened.add('notifications'),
              onOpenDuel: () => opened.add('duel'),
              onOpenPractice: () => opened.add('practice'),
              onOpenCourse: (id) => opened.add('course $id'),
              onContinuePractice: (id) => opened.add('session $id'),
            ),
            bottomNavigationBar: KarineBottomNav(
              selectedIndex: 0,
              onSelect: (index) => opened.add('tab $index'),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  void fail(AppErrorCode code) => repository.result = Failure(AppFailure(code));
}

Finder _inPage(String text) =>
    find.descendant(of: find.byType(HomePage), matching: find.text(text));

Future<void> _tapShown(WidgetTester tester, Finder finder) async {
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
  await tester.tap(finder);
  await tester.pump();
}

void main() {
  // UI-HOME-TC-001/002
  testWidgets('greets the user and counts unread notifications', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    final harness = _HomeHarness();
    await harness.pump(tester, overview: overviewOf(unread: 2));
    expect(find.text('Merhaba, Ada.'), findsOneWidget);
    expect(find.text('Bugün hangi dosyayı açıyoruz?'), findsOneWidget);
    expect(find.text('2'), findsOneWidget);
    final bell = find.bySemanticsLabel('Bildirimler, 2 okunmamış');
    expect(bell, findsOneWidget);
    expect(tester.getSize(bell).shortestSide, greaterThanOrEqualTo(48));
    await tester.tap(find.byIcon(Icons.notifications_none));
    expect(harness.opened, ['notifications']);

    // UI-NOTIF-TC-002
    for (final (unread, text) in [(99, '99'), (100, '99+')]) {
      await harness.pump(tester, overview: overviewOf(unread: unread));
      expect(find.text(text), findsOneWidget);
      expect(
        find.bySemanticsLabel('Bildirimler, $unread okunmamış'),
        findsOneWidget,
      );
    }

    await harness.pump(tester, overview: overviewOf());
    expect(find.text('0'), findsNothing);
    expect(find.bySemanticsLabel('Bildirimler'), findsOneWidget);
    semantics.dispose();
  });

  // UI-HOME-TC-003/004/007, TC-HOME-005
  testWidgets('lists every course with the progress of the server', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    final harness = _HomeHarness();
    await harness.pump(tester);
    final rows = tester.widgetList<CourseRow>(find.byType(CourseRow));
    expect([for (final row in rows) row.course], [courseA, courseB]);
    expect(find.text('50/200'), findsOneWidget);
    expect(find.text('0/0'), findsOneWidget);
    expect(find.text('Bu derste henüz soru yok.'), findsOneWidget);
    final bars = tester.widgetList<LinearProgressIndicator>(
      find.byType(LinearProgressIndicator),
    );
    expect([for (final bar in bars) bar.value], [0.25, 0]);
    expect(
      find.bySemanticsLabel('Anayasa Hukuku: 50 / 200, yüzde 25'),
      findsOneWidget,
    );

    await _tapShown(tester, find.text('Medeni Hukuk'));
    await _tapShown(tester, find.text('Tüm konular'));
    expect(harness.opened, ['course ${courseB.courseId}', 'practice']);
    semantics.dispose();
  });

  // UI-HOME-TC-005, TC-HOME-019
  testWidgets('says that there is no active course', (tester) async {
    await _HomeHarness().pump(tester, overview: overviewOf(courses: const []));
    expect(find.text('Henüz aktif ders yok.'), findsOneWidget);
    expect(find.byType(DuelHero), findsOneWidget);
    expect(find.byType(PracticeCard), findsOneWidget);
  });

  // UI-HOME-TC-006, TC-HOME-006
  testWidgets('continues only an active session', (tester) async {
    final harness = _HomeHarness();
    await harness.pump(tester);
    expect(find.text('Devam et'), findsNothing);

    await harness.pump(tester, overview: overviewOf(practice: practiceA));
    expect(find.text('Anayasa Hukuku · 3. soru'), findsOneWidget);
    await _tapShown(tester, find.byType(ContinueCard));
    expect(harness.opened, ['session $practiceIdA']);

    await harness.pump(
      tester,
      overview: overviewOf(practice: practiceA, courses: const [courseB]),
    );
    expect(find.text('Kaldığın soruya dön'), findsOneWidget);
  });

  // UI-HOME-TC-008/009, TC-HOME-011/012/014
  testWidgets('shows standing, zone and invitations of the server', (
    tester,
  ) async {
    final harness = _HomeHarness();
    for (final (zone, text) in [
      (PromotionZone.inZone, 'Terfi hattındasın'),
      (PromotionZone.outOfZone, 'Terfi hattının dışındasın'),
      (PromotionZone.notApplicable, 'Bu dönem terfi hattı yok'),
    ]) {
      await harness.pump(
        tester,
        overview: overviewOf(card: readyCard(zone: zone)),
      );
      expect(find.text('2. sıra · 7 LP'), findsOneWidget);
      expect(find.text(text), findsOneWidget);
    }
    expect(find.text('5 soru · Her soru 30 sn'), findsOneWidget);
    await _tapShown(tester, find.text('Düello lobisine git'));

    await harness.pump(
      tester,
      overview: overviewOf(card: readyCard(invites: 2)),
    );
    await _tapShown(tester, find.text('2 tebligat · Düelloya git'));
    expect(harness.opened, ['duel', 'duel']);

    for (final (tier, name) in [
      (LeagueTier.sulh, 'Sulh Ligi'),
      (LeagueTier.asliye, 'Asliye Ligi'),
      (LeagueTier.istinaf, 'İstinaf Ligi'),
      (LeagueTier.yargitay, 'Yargıtay Ligi'),
      (LeagueTier.genelKurul, 'Genel Kurul Ligi'),
    ]) {
      await harness.pump(
        tester,
        overview: overviewOf(card: readyCard(tier: tier)),
      );
      expect(find.text(name), findsOneWidget);
    }
  });

  // UI-HOME-TC-010
  testWidgets('invents no rank while the membership is pending', (
    tester,
  ) async {
    await _HomeHarness().pump(
      tester,
      overview: overviewOf(card: pendingCard(invites: 1)),
    );
    expect(find.text('Lig eşleşmen hazırlanıyor.'), findsOneWidget);
    expect(find.textContaining('LP'), findsNothing);
    expect(find.textContaining('sıra'), findsNothing);
    expect(find.textContaining('Ligi'), findsNothing);
    expect(find.text('1 tebligat · Düelloya git'), findsOneWidget);
  });

  // UI-HOME-TC-011, TC-HOME-016/017/018
  testWidgets('shows a skeleton, then the error, then the data', (
    tester,
  ) async {
    final harness = _HomeHarness();
    final gate = harness.repository.gate = Completer();
    await harness.pump(tester);
    expect(find.byType(HomeSkeleton), findsOneWidget);
    expect(find.textContaining('Merhaba'), findsNothing);
    expect(find.text('Devam et'), findsNothing);

    gate.complete(Failure(AppFailure(AppErrorCode.internalError)));
    await tester.pumpAndSettle();
    expect(find.text('Ana sayfa yüklenemedi.'), findsOneWidget);
    expect(find.byType(DuelHero), findsNothing);
    expect(find.byType(CourseRow), findsNothing);

    harness.repository.gate = null;
    await tester.tap(find.text('Tekrar dene'));
    await tester.pumpAndSettle();
    expect(find.text('Merhaba, Ada.'), findsOneWidget);
    expect(harness.repository.calls, 2);
  });

  // UI-HOME-TC-015
  testWidgets('pulling down refreshes with an honest notice', (tester) async {
    final harness = _HomeHarness();
    await harness.pump(tester);
    final gate = harness.repository.gate = Completer();
    await tester.fling(find.text('Merhaba, Ada.'), const Offset(0, 400), 1000);
    await tester.pump(const Duration(seconds: 1));
    await tester.pump(const Duration(seconds: 1));
    expect(harness.repository.calls, 2);
    expect(find.text('Merhaba, Ada.'), findsOneWidget);
    expect(
      find.text('Gösterilen bilgiler güncel olmayabilir.'),
      findsOneWidget,
    );

    gate.complete(Success(overviewOf(unread: 4)));
    await tester.pumpAndSettle();
    expect(find.text('4'), findsOneWidget);
    expect(find.textContaining('güncel olmayabilir'), findsNothing);
  });

  // UI-HOME-TC-012, TC-HOME-021/023
  testWidgets('starts nothing without a connection', (tester) async {
    final harness = _HomeHarness()..fail(AppErrorCode.networkUnavailable);
    await harness.pump(tester);
    expect(
      find.text('Çevrimdışıyken gösterilecek kayıtlı bilgi yok.'),
      findsOneWidget,
    );
    expect(find.byType(DuelHero), findsNothing);

    harness.repository.result = Success(overviewOf(practice: practiceA));
    await tester.tap(find.text('Tekrar dene'));
    await tester.pumpAndSettle();
    harness.fail(AppErrorCode.timeout);
    await tester.fling(find.text('Merhaba, Ada.'), const Offset(0, 400), 1000);
    await tester.pumpAndSettle();
    expect(
      find.text(
        'İnternet bağlantısı yok. Gösterilen bilgiler güncel olmayabilir.',
      ),
      findsOneWidget,
    );
    expect(
      find.text('Bu oturuma devam etmek için internet bağlantısı gerekiyor.'),
      findsOneWidget,
    );
    for (final finder in [
      find.text('Düello lobisine git'),
      find.byType(PracticeCard),
      find.byType(ContinueCard),
      find.text('Anayasa Hukuku'),
      find.text('Tüm konular'),
    ]) {
      await _tapShown(tester, finder);
    }
    expect(harness.opened, isEmpty);
  });

  // UI-HOME-TC-014
  testWidgets('fits a narrow viewport with doubled text', (tester) async {
    const size = Size(320, 568);
    const longCourse = HomeCourse(
      courseId: 'uzun',
      name: 'Milletlerarası Özel Hukuk ve Usul Hukuku',
      displayOrder: 3,
      eligibleQuestionCount: 1200,
      distinctAnsweredCount: 1100,
      progressPercent: 91,
    );
    for (final scale in [1.0, 1.3, 2.0]) {
      final harness = _HomeHarness();
      await harness.pump(
        tester,
        size: size,
        textScale: scale,
        overview: overviewOf(
          firstName: 'Abdurrahmangazi Mehmet',
          unread: 12,
          practice: practiceA,
          courses: const [courseA, courseB, longCourse],
          card: readyCard(tier: LeagueTier.genelKurul, invites: 12),
        ),
      );
      expect(tester.takeException(), isNull, reason: '$scale');
      final navTop = tester.getRect(find.byType(KarineBottomNav)).top;
      for (final finder in [
        find.text('12 tebligat · Düelloya git'),
        find.text('Ders ve konu seç'),
        find.text('Anayasa Hukuku · 3. soru'),
        find.text('Tüm konular'),
        find.text(longCourse.name),
        find.text('1100/1200'),
      ]) {
        await tester.ensureVisible(finder);
        await tester.pumpAndSettle();
        final rect = tester.getRect(finder);
        expect(rect.left, greaterThanOrEqualTo(0), reason: '$scale $finder');
        expect(rect.right, lessThanOrEqualTo(320), reason: '$scale $finder');
      }
      // The end of the page can be scrolled clear of the navigation.
      await tester.drag(find.byType(HomePage), const Offset(0, -4000));
      await tester.pumpAndSettle();
      expect(
        tester.getRect(find.byType(CourseRow).last).bottom,
        lessThanOrEqualTo(navTop),
        reason: '$scale',
      );
      expect(tester.takeException(), isNull, reason: '$scale');
    }
  });

  testWidgets('uses only the local art and no overlap with the text', (
    tester,
  ) async {
    await _HomeHarness().pump(tester, overview: overviewOf(card: readyCard()));
    final assets = [
      for (final image in tester.widgetList<Image>(find.byType(Image)))
        (image.image as AssetImage).assetName,
    ];
    expect(assets, ['assets/art/gavel.png', 'assets/art/items-sprite.png']);
    final gavel = tester.getRect(
      find.descendant(of: find.byType(DuelHero), matching: find.byType(Image)),
    );
    for (final text in [
      'Düello',
      '5 soru · Her soru 30 sn',
      '2. sıra · 7 LP',
    ]) {
      expect(gavel.overlaps(tester.getRect(_inPage(text))), isFalse);
    }
  });

  testWidgets('the navigation names, selects and opens five tabs', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    final harness = _HomeHarness();
    await harness.pump(tester);
    final names = ['Ana sayfa', 'Soru çöz', 'Düello', 'Lig', 'Profil'];
    for (final (index, name) in names.indexed) {
      final tab = find.descendant(
        of: find.byType(KarineBottomNav),
        matching: find.bySemanticsLabel(name),
      );
      expect(
        tester.getSemantics(tab),
        isSemantics(
          label: name,
          isButton: true,
          hasSelectedState: true,
          isSelected: index == 0,
          hasTapAction: true,
        ),
      );
      expect(tester.getSize(tab).shortestSide, greaterThanOrEqualTo(48));
      await tester.tap(tab);
    }
    expect(harness.opened, [
      for (var index = 0; index < 5; index++) 'tab $index',
    ]);
    semantics.dispose();
  });
}
