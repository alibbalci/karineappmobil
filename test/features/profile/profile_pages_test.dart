import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/config/player_title.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';
import 'package:karine_app/features/profile/domain/entities/achievements.dart';
import 'package:karine_app/features/profile/domain/entities/profile_overview.dart';
import 'package:karine_app/shared/widgets/karine_bottom_nav.dart';

import '../auth/auth_fakes.dart';
import '../home/home_fakes.dart';
import 'profile_fakes.dart';

const _answers = AnswerTotals(
  correct: 41,
  wrong: 6,
  blank: 3,
  accuracyPercent: 82,
);
const _friendly = DuelTotals(
  wins: 4,
  draws: 1,
  losses: 2,
  forfeitWins: 1,
  forfeitLosses: 0,
  winRatePercent: 57,
);
const _ranked = DuelTotals(
  wins: 2,
  draws: 0,
  losses: 1,
  forfeitWins: 0,
  forfeitLosses: 1,
  winRatePercent: 67,
);

ProfileOverview _busyProfile() => profileOf(
  practice: _answers,
  friendly: _friendly,
  ranked: _ranked,
  streakDays: 3,
  lastActivityDay: DateTime.utc(2026, 1, 15),
  titleProgress: const TitleProgress(
    current: PlayerTitle.lawyer,
    distinctCorrect: 120,
    next: PlayerTitle.seniorLawyer,
    remaining: 380,
  ),
  courses: const [
    CoursePerformance(
      courseId: 'anayasa-hukuku',
      name: 'Anayasa Hukuku',
      isActive: true,
      answers: _answers,
    ),
    CoursePerformance(
      courseId: 'medeni',
      name: 'Medeni Hukuk',
      isActive: true,
      answers: noAnswers,
    ),
    CoursePerformance(
      courseId: 'eski',
      name: 'Eski Ders',
      isActive: false,
      answers: AnswerTotals(
        correct: 1,
        wrong: 1,
        blank: 0,
        accuracyPercent: 50,
      ),
    ),
  ],
);

/// Opens [location] in the real app of a ready account.
Future<AppHarness> _open(
  WidgetTester tester,
  String location, {
  void Function(FakeProfileRepository profile)? script,
  Size size = const Size(390, 844),
  double textScale = 1,
}) async {
  final harness = AppHarness(signedIn: sessionA);
  harness.repository.access = accessOf(SessionState.ready);
  // A missing league membership would use the first operation ID.
  harness.home.result = Success(overviewOf(card: readyCard()));
  script?.call(harness.profile);
  await harness.pump(tester, size: size, textScale: textScale);
  AppHarness.router(tester).go(location);
  await settle(tester);
  return harness;
}

void _expectTexts(Iterable<String> texts) {
  for (final text in texts) {
    expect(find.text(text), findsWidgets, reason: text);
  }
}

bool _isEnabled(WidgetTester tester, String label) => tester
    .widget<ButtonStyleButton>(
      find.ancestor(
        of: find.text(label),
        matching: find.bySubtype<ButtonStyleButton>(),
      ),
    )
    .enabled;

Future<void> _back(WidgetTester tester) async {
  await tester.tap(find.byTooltip('Geri'));
  await settle(tester);
}

void main() {
  group('profile', () {
    // UI-PROFILE-TC-001
    testWidgets('shows the real identity and numbers', (tester) async {
      await _open(
        tester,
        '/profile',
        script: (profile) => profile.overview = Success(_busyProfile()),
      );
      _expectTexts([
        ...['Ada Test', '@ada_test', 'Avukat', 'Asliye Ligi', 'A'],
        ...['Soru', '50', 'Başarı', '%82', 'Düello', '10'],
        ...['Çalışma serisi', '3 gün', 'Son çalışma: 15.01.2026'],
        '120/500 farklı doğru · 380 kaldı',
        'Uygulama içi öğrenme unvanı',
      ]);
      expect(find.byType(KarineBottomNav), findsOneWidget);
      // The address belongs to the settings only.
      expect(find.textContaining('@example.test'), findsNothing);
      expect(find.byTooltip('Geri'), findsNothing);
    });

    // UI-PROFILE-TC-003
    testWidgets('a new account has zeros and no invented rate', (tester) async {
      await _open(tester, '/profile');
      _expectTexts([
        ...['Stajyer', '0', '—', '0 gün'],
        'Serine başlamak için bir soru cevapla.',
        '0/100 farklı doğru · 100 kaldı',
      ]);
      expect(find.text('%0'), findsNothing);
      expect(find.textContaining('Son çalışma'), findsNothing);
    });

    testWidgets('the highest title has no next step', (tester) async {
      await _open(
        tester,
        '/profile',
        script: (profile) => profile.overview = Success(
          profileOf(
            titleProgress: const TitleProgress(
              current: PlayerTitle.judge,
              distinctCorrect: 1200,
              next: null,
              remaining: null,
            ),
          ),
        ),
      );
      _expectTexts(['Hâkim', 'En yüksek uygulama içi unvana ulaştın']);
      expect(find.textContaining('kaldı'), findsNothing);
      expect(find.bySemanticsLabel('Stajyer, Kazanıldı'), findsOneWidget);
      expect(find.bySemanticsLabel('Hâkim, Şu anki unvanın'), findsOneWidget);
    });

    testWidgets('a badge opens its details', (tester) async {
      await _open(
        tester,
        '/profile',
        script: (profile) => profile.achievements = Success(
          badgesOf(earned: {BadgeCode.firstFile}),
        ),
      );
      expect(find.text('Kazanıldı'), findsOneWidget);
      expect(find.text('3/7'), findsNWidgets(5));
      await tapText(tester, 'Rozet 1');
      // 22.00 UTC is already the next day in Istanbul.
      expect(find.text('Kazanılma zamanı: 16.01.2026 01:00'), findsOneWidget);
      await tapText(tester, 'Kapat');
      await tapText(tester, 'Rozet 6');
      expect(find.text('İlerleme: %42'), findsOneWidget);
      expect(find.textContaining('Kazanılma zamanı'), findsNothing);
    });

    // UI-PROFILE-TC-010
    testWidgets('badges fail without hiding the rest', (tester) async {
      final harness = await _open(
        tester,
        '/profile',
        script: (profile) =>
            profile.achievements = profileFailed(AppErrorCode.internalError),
      );
      _expectTexts(['Ada Test', 'Rozetler yüklenemedi.']);
      expect(find.text('Rozet 1'), findsNothing);
      harness.profile.achievements = Success(badgesOf());
      await tapText(tester, 'Tekrar dene');
      expect(find.text('Rozet 1'), findsOneWidget);
      expect(harness.profile.count('overview'), 1);
    });

    testWidgets('an error can be retried and old values stay', (tester) async {
      final harness = await _open(
        tester,
        '/profile',
        script: (profile) =>
            profile.overview = profileFailed(AppErrorCode.internalError),
      );
      expect(find.text('Profil bilgilerin yüklenemedi.'), findsOneWidget);
      expect(find.text('Ada Test'), findsNothing);
      harness.profile.overview = Success(profileOf());
      await tapText(tester, 'Tekrar dene');
      expect(find.text('Ada Test'), findsOneWidget);

      harness.profile.overview = profileFailed(AppErrorCode.networkUnavailable);
      await tester.fling(find.text('Ada Test'), const Offset(0, 400), 900);
      await settle(tester);
      _expectTexts([
        'Ada Test',
        'İnternet bağlantısı yok. Gösterilen bilgiler güncel olmayabilir.',
      ]);
    });

    testWidgets('a refusal the access check does not share is an error', (
      tester,
    ) async {
      await _open(
        tester,
        '/profile',
        script: (profile) =>
            profile.overview = profileFailed(AppErrorCode.accessDenied),
      );
      expect(find.text('Profil bilgilerin yüklenemedi.'), findsOneWidget);
    });

    testWidgets('leads to its pages and back', (tester) async {
      await _open(tester, '/profile');
      for (final (label, location) in [
        ('Tüm istatistikler', '/profile/statistics'),
        ('Soru çözüm geçmişi', '/profile/practice-history'),
        ('Düello geçmişi', '/profile/duel-history'),
        ('Hesap ayarları', '/profile/settings'),
        ('Profili düzenle', '/profile/edit'),
      ]) {
        await tapText(tester, label);
        expect(AppHarness.location(tester), location);
        expect(find.byType(KarineBottomNav), findsNothing);
        await _back(tester);
        expect(AppHarness.location(tester), '/profile');
      }
      await tester.tap(find.byTooltip('Hesap ayarları'));
      await settle(tester);
      expect(AppHarness.location(tester), '/profile/settings');
      await tester.binding.handlePopRoute();
      await settle(tester);
      await tapText(tester, 'Asliye Ligi');
      expect(AppHarness.location(tester), '/league');
    });
  });

  group('statistics', () {
    // UI-PROFILE-TC-004
    testWidgets('keeps the three kinds apart', (tester) async {
      await _open(
        tester,
        '/profile/statistics',
        script: (profile) => profile.overview = Success(_busyProfile()),
      );
      _expectTexts([
        ...['50', '%82', 'Doğru 41', 'Yanlış 6', 'Boş 3'],
        ...['Tamamlanan oturum', '4', 'Yarım kalan oturum', '1'],
        ...['Medeni Hukuk', '0 soru', '—'],
        ...['Eski Ders', 'Arşivlenen ders', '%50'],
      ]);
      await tapText(tester, 'Arkadaş düellosu');
      _expectTexts([
        ...['7', '%57', 'Galibiyet 4', 'Beraberlik 1', 'Mağlubiyet 2'],
        'Galibiyetlerin 1 tanesi hükmen',
      ]);
      expect(find.text('Haftalık ligine git'), findsNothing);
      await tapText(tester, 'Lig düellosu');
      _expectTexts([
        ...['3', '%67', 'Galibiyet 2', 'Mağlubiyet 1'],
        'Mağlubiyetlerin 1 tanesi hükmen',
      ]);
      await tapText(tester, 'Haftalık ligine git');
      expect(AppHarness.location(tester), '/league');
    });

    testWidgets('says when there is nothing yet', (tester) async {
      await _open(tester, '/profile/statistics');
      expect(find.text('Henüz cevaplanmış sorun yok.'), findsOneWidget);
      expect(find.text('%0'), findsNothing);
      for (final segment in ['Arkadaş düellosu', 'Lig düellosu']) {
        await tapText(tester, segment);
        expect(find.text('Henüz sonuçlanmış düellon yok.'), findsOneWidget);
        expect(find.text('—'), findsOneWidget);
      }
    });
  });

  group('settings', () {
    testWidgets('shows the account; deleting it is only announced', (
      tester,
    ) async {
      await _open(tester, '/profile/settings');
      _expectTexts([
        ...['@ada_test', 'karine_test_001@example.test', 'Doğrulandı'],
        ...['Hesabımı sil', 'Yakında'],
      ]);
      await tapText(tester, 'Hesabımı sil');
      expect(find.byType(AlertDialog), findsNothing);
      await tapText(tester, 'Profili düzenle');
      await _back(tester);
      expect(AppHarness.location(tester), '/profile/settings');
    });

    // UI-PROFILE-TC-019
    testWidgets('signing out asks first and works without a profile', (
      tester,
    ) async {
      final harness = await _open(
        tester,
        '/profile/settings',
        script: (profile) =>
            profile.overview = profileFailed(AppErrorCode.networkUnavailable),
      );
      await tapText(tester, 'Oturumu kapat');
      expect(find.text('Oturumu kapatmak istiyor musun?'), findsOneWidget);
      await tapText(tester, 'Vazgeç');
      expect(harness.repository.count('signOut'), 0);

      harness.repository.signOutResult = failed(AppErrorCode.internalError);
      await signOutFromPage(tester);
      expect(
        find.text('Oturum kapatılamadı. Lütfen tekrar dene.'),
        findsOneWidget,
      );
      harness.repository.signOutResult = const Success(Unit.value);
      await signOutFromPage(tester);
      expect(AppHarness.location(tester), '/login');
    });
  });

  group('editing the name', () {
    const save = 'Değişiklikleri kaydet';
    Finder field(int index) => find.byType(TextField).at(index);

    Future<void> enter(WidgetTester tester, int index, String text) async {
      await tester.enterText(field(index), text);
      await settle(tester);
    }

    // UI-PROFILE-TC-015
    testWidgets('saves only a valid change', (tester) async {
      final harness = await _open(tester, '/profile/edit');
      _expectTexts([
        'Ada',
        'Test',
        '@ada_test',
        'karine_test_001@example.test',
      ]);
      expect(find.byType(TextField), findsNWidgets(2));
      expect(_isEnabled(tester, save), isFalse);
      expect(_isEnabled(tester, 'Fotoğraf seç · Yakında'), isFalse);

      await enter(tester, 0, ' Ada ');
      expect(_isEnabled(tester, save), isFalse);
      await enter(tester, 1, 'Y');
      expect(find.text('Soyad 2–50 karakter olmalı.'), findsOneWidget);
      expect(_isEnabled(tester, save), isFalse);
      await enter(tester, 1, ' Yeni ');
      expect(find.textContaining('karakter olmalı'), findsNothing);
      await tapText(tester, save);

      expect(harness.profile.calls, contains(startsWith('update Ada|Yeni ')));
      expect(find.text('Profilin güncellendi.'), findsOneWidget);
      expect(AppHarness.location(tester), '/profile/edit');
      expect(_isEnabled(tester, save), isFalse);
      await _back(tester);
      expect(find.text('Ada Yeni'), findsOneWidget);
    });

    testWidgets('locks the fields while saving and keeps a failed edit', (
      tester,
    ) async {
      final harness = await _open(tester, '/profile/edit');
      await enter(tester, 0, 'Ece');
      harness.profile
        ..updated = profileFailed(AppErrorCode.timeout)
        ..gate = Completer();
      await tester.ensureVisible(find.text(save));
      await tester.tap(find.text(save));
      await tester.pump();
      expect(tester.widget<TextField>(field(0)).readOnly, isTrue);
      await tester.tap(find.byTooltip('Geri'));
      await tester.pump();
      expect(AppHarness.location(tester), '/profile/edit');

      harness.profile.gate!.complete();
      await settle(tester);
      expect(
        find.text('İnternet bağlantısı yok. Değişikliklerin kaydedilmedi.'),
        findsOneWidget,
      );
      expect(find.text('Ece'), findsOneWidget);
      harness.profile
        ..gate = null
        ..updated = null;
      await tapText(tester, save);
      final updates = harness.profile.calls
          .where((call) => call.startsWith('update'))
          .toSet();
      // The same operation again, not a second one.
      expect(updates, hasLength(1));
      expect(find.text('Profilin güncellendi.'), findsOneWidget);
    });

    testWidgets('a refresh never overwrites an edit', (tester) async {
      final harness = await _open(tester, '/profile/edit');
      harness.profile.overview = Success(profileOf(firstName: 'Bora'));
      await enter(tester, 0, 'Ece');
      await tester.fling(find.text('Ad'), const Offset(0, 400), 900);
      await settle(tester);
      expect(harness.profile.count('overview'), 2);
      expect(find.text('Ece'), findsOneWidget);
    });

    // UI-PROFILE-TC-016
    testWidgets('asks before an edit is lost', (tester) async {
      final harness = await _open(tester, '/profile/edit');
      await enter(tester, 0, 'Ece');
      await _back(tester);
      expect(find.text('Kaydedilmemiş değişiklikler var.'), findsOneWidget);
      // Closing the question is not a decision to leave.
      await tester.tapAt(const Offset(5, 5));
      await settle(tester);
      expect(find.text('Ece'), findsOneWidget);
      await tester.binding.handlePopRoute();
      await settle(tester);
      await tapText(tester, 'Düzenlemeye devam et');
      expect(find.text('Ece'), findsOneWidget);
      await _back(tester);
      await tapText(tester, 'Vazgeç ve çık');
      expect(AppHarness.location(tester), '/profile');
      expect(harness.profile.count('update'), 0);
      await tapText(tester, 'Profili düzenle');
      expect(find.text('Ece'), findsNothing);
    });

    testWidgets('nothing can be saved without a connection', (tester) async {
      final harness = await _open(tester, '/profile');
      harness.profile.overview = profileFailed(AppErrorCode.networkUnavailable);
      await tapText(tester, 'Profili düzenle');
      await enter(tester, 0, 'Ece');
      expect(_isEnabled(tester, save), isFalse);
    });
  });

  // UI-PROFILE-TC-020
  testWidgets('every page fits a small phone with large text', (tester) async {
    await _open(
      tester,
      '/profile',
      size: const Size(320, 568),
      textScale: 2,
      script: (profile) => profile
        ..overview = Success(_busyProfile())
        ..achievements = Success(badgesOf(earned: {BadgeCode.precedent})),
    );
    expect(tester.takeException(), isNull);
    await tapText(tester, 'Rozet 2');
    expect(tester.takeException(), isNull);
    await tapText(tester, 'Kapat');
    for (final page in ['statistics', 'settings', 'edit']) {
      AppHarness.router(tester).go('/profile/$page');
      await settle(tester);
      expect(tester.takeException(), isNull, reason: page);
    }
    AppHarness.router(tester).go('/profile/statistics');
    await settle(tester);
    await tapText(tester, 'Lig düellosu');
    expect(tester.takeException(), isNull);
  });

  testWidgets('all targets are large enough and labeled', (tester) async {
    final semantics = tester.ensureSemantics();
    await _open(tester, '/profile');
    for (final page in ['', '/statistics', '/settings', '/edit']) {
      AppHarness.router(tester).go('/profile$page');
      await settle(tester);
      await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
      await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
      await expectLater(tester, meetsGuideline(textContrastGuideline));
    }
    semantics.dispose();
  });
}
