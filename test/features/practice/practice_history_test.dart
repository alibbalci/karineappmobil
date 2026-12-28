import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';
import 'package:karine_app/features/practice/domain/entities/practice_session.dart';

import '../auth/auth_fakes.dart';
import '../home/home_fakes.dart';
import 'practice_fakes.dart';

const _history = '/profile/practice-history';
const _idB = '22222222-2222-4222-8222-222222222222';
const _idC = '44444444-4444-4444-8444-444444444444';

final _completed = pastSessionOf(
  summaryOf(
    status: PracticeStatus.completed,
    excluded: {1},
    counts: countsOf(1, 1, 0),
  ),
  percent: 50,
);
final _abandoned = pastSessionOf(
  summaryOf(
    sessionId: _idB,
    status: PracticeStatus.abandoned,
    counts: countsOf(1, 0, 0),
  ),
);
final _cancelled = pastSessionOf(
  summaryOf(
    sessionId: _idC,
    status: PracticeStatus.cancelled,
    reason: CancellationReason.contentWithdrawn,
  ),
);

Future<AppHarness> _open(
  WidgetTester tester, {
  void Function(FakePracticeRepository practice)? script,
  Size size = const Size(390, 844),
  double textScale = 1,
}) async {
  final harness = AppHarness(signedIn: sessionA);
  harness.repository.access = accessOf(SessionState.ready);
  harness.home.result = Success(overviewOf(card: readyCard()));
  script?.call(harness.practice);
  await harness.pump(tester, size: size, textScale: textScale);
  AppHarness.router(tester).go(_history);
  await settle(tester);
  return harness;
}

void main() {
  // UI-PROFILE-TC-012/013
  testWidgets('tells how each session ended', (tester) async {
    await _open(
      tester,
      script: (practice) => practice.histories = [
        Success(pastSessionsOf([_completed, _abandoned, _cancelled])),
      ],
    );
    for (final (text, count) in [
      ('Anayasa Hukuku', 3),
      ('15.01.2026 12:00', 3),
      ('Tamamlandı', 1),
      ('%50 başarı · 2 geçerli soru', 1),
      ('Doğru 1 · Yanlış 1 · Boş 0', 1),
      ('1 soru değerlendirme dışı', 1),
      ('Yarım kaldı', 1),
      ('1/3 soru cevaplandı', 1),
      ('İptal edildi', 1),
      ('Sorular geri çekildiği için oturum değerlendirilmedi.', 1),
      ('Sonucu incele', 1),
      ('Kayıtlı cevapları incele', 1),
    ]) {
      expect(find.text(text), findsNWidgets(count), reason: text);
    }
    expect(find.textContaining('%'), findsOneWidget);
  });

  testWidgets('a result opened here leads back here', (tester) async {
    final harness = await _open(
      tester,
      script: (practice) => practice.histories = [
        Success(pastSessionsOf([_completed])),
      ],
    );
    await tapText(tester, 'Sonucu incele');
    expect(
      AppHarness.location(tester),
      '/practice/session/$practiceIdA/result',
    );
    expect(find.text('Geçmişe dön'), findsOneWidget);
    // Also from the review of one answer.
    await tapOn(tester, find.text('1. soru'));
    expect(
      AppHarness.location(tester),
      '/practice/session/$practiceIdA/review/0',
    );
    await tester.tap(find.byTooltip('Geri'));
    await settle(tester);
    await tapText(tester, 'Geçmişe dön');
    expect(AppHarness.location(tester), _history);
    expect(harness.practice.count('start'), 0);

    // Opened from elsewhere, the same page leads Home.
    AppHarness.router(tester).go('/practice/session/$practiceIdA/result');
    await settle(tester);
    expect(find.text('Ana sayfaya dön'), findsOneWidget);
  });

  testWidgets('loads page by page without a duplicate', (tester) async {
    final harness = await _open(
      tester,
      script: (practice) => practice.histories = [
        Success(pastSessionsOf([_completed], cursor: practiceIdA)),
        failed(AppErrorCode.internalError),
        Success(pastSessionsOf([_completed, _abandoned])),
      ],
    );
    await tapText(tester, 'Daha fazla göster');
    expect(find.text('Geçmiş oturumların yüklenemedi.'), findsOneWidget);
    expect(find.text('Tamamlandı'), findsOneWidget);
    await tapText(tester, 'Tekrar dene');
    expect(harness.practice.calls.where((call) => call.startsWith('history')), [
      'history null',
      'history $practiceIdA',
      'history $practiceIdA',
    ]);
    expect(find.text('Tamamlandı'), findsOneWidget);
    expect(find.text('Yarım kaldı'), findsOneWidget);
    expect(find.text('Daha fazla göster'), findsNothing);
  });

  testWidgets('an empty list offers practice, an error a retry', (
    tester,
  ) async {
    await _open(
      tester,
      script: (practice) => practice.histories = [
        failed(AppErrorCode.networkUnavailable),
        Success(pastSessionsOf([])),
      ],
    );
    expect(
      find.text('İnternet bağlantısı yok. Geçmişin güncel olmayabilir.'),
      findsOneWidget,
    );
    expect(find.text('Henüz geçmiş oturumun yok.'), findsNothing);
    await tapText(tester, 'Tekrar dene');
    expect(find.text('Henüz geçmiş oturumun yok.'), findsOneWidget);
    await tapText(tester, 'Soru çöz');
    expect(AppHarness.location(tester), '/practice');
  });

  testWidgets('a withdrawn access closes the list', (tester) async {
    final harness = await _open(
      tester,
      script: (practice) =>
          practice.histories = [failed(AppErrorCode.accountSuspended)],
    );
    expect(harness.repository.count('getSessionState'), 2);
  });

  testWidgets('fits a small phone with large text', (tester) async {
    await _open(
      tester,
      size: const Size(320, 568),
      textScale: 2,
      script: (practice) => practice.histories = [
        Success(
          pastSessionsOf([_completed, _abandoned, _cancelled], cursor: _idC),
        ),
      ],
    );
    expect(tester.takeException(), isNull);
  });
}
