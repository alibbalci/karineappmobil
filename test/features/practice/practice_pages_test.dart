import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';
import 'package:karine_app/features/auth/presentation/pages/auth_blocked_page.dart';
import 'package:karine_app/features/home/presentation/pages/home_page.dart';
import 'package:karine_app/features/practice/domain/entities/practice_review.dart';
import 'package:karine_app/features/practice/domain/entities/practice_session.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_session_page.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_setup_page.dart';
import 'package:karine_app/features/practice/presentation/widgets/option_card.dart';
import 'package:karine_app/features/practice/presentation/widgets/practice_feedback.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/karine_bottom_nav.dart';

import '../auth/auth_fakes.dart';
import '../home/home_fakes.dart';
import 'practice_fakes.dart';

const _session = '/practice/session/$practiceIdA';
const _result = '$_session/result';

/// Opens [location] in the real app of a ready account.
Future<AppHarness> _open(
  WidgetTester tester,
  String location, {
  void Function(FakePracticeRepository practice)? script,
  Size size = const Size(390, 844),
  double textScale = 1,
}) async {
  final harness = AppHarness(signedIn: sessionA);
  harness.repository.access = accessOf(SessionState.ready);
  // A missing league membership would use the first operation ID.
  harness.home.result = Success(overviewOf(card: readyCard()));
  script?.call(harness.practice);
  await harness.pump(tester, size: size, textScale: textScale);
  AppHarness.router(tester).go(location);
  await settle(tester);
  return harness;
}

/// The WCAG contrast ratio of two opaque colors.
double _contrast(Color a, Color b) {
  final (first, second) = (a.computeLuminance(), b.computeLuminance());
  return (max(first, second) + 0.05) / (min(first, second) + 0.05);
}

List<OptionMark> _marks(WidgetTester tester) => [
  for (final card in tester.widgetList<OptionCard>(find.byType(OptionCard)))
    card.mark,
];

bool _isEnabled(WidgetTester tester, String label) => tester
    .widget<ButtonStyleButton>(
      find.ancestor(
        of: find.text(label),
        matching: find.bySubtype<ButtonStyleButton>(),
      ),
    )
    .enabled;

Future<void> _choose(WidgetTester tester, String current, String next) async {
  // The field, not its text, takes the touch.
  await tester.tap(
    find.ancestor(
      of: find.text(current),
      matching: find.bySubtype<DropdownButton<Object?>>(),
    ),
  );
  await settle(tester);
  await tester.tap(find.text(next).last);
  await settle(tester);
}

Failure<T> _failed<T>(AppErrorCode code, {String? activeSessionId}) =>
    Failure(AppFailure(code, activeSessionId: activeSessionId));

void main() {
  group('setup', () {
    // UI-PRACTICE-TC-001/002
    testWidgets('selects a course, a topic and a number', (tester) async {
      final harness = await _open(tester, '/practice');
      expect(find.byType(KarineBottomNav), findsOneWidget);
      expect(find.text('Ders seç'), findsOneWidget);
      expect(_isEnabled(tester, 'Soru çözmeye başla'), isFalse);
      expect(find.textContaining('Bu kapsamda'), findsNothing);

      await _choose(tester, 'Ders seç', 'Anayasa Hukuku');
      // The name stands in the field and on the banner.
      expect(find.text('Anayasa Hukuku'), findsNWidgets(2));
      expect(find.text('Bu kapsamda 12 soru var.'), findsOneWidget);
      await _choose(tester, 'Tüm konular', 'Temel haklar');
      expect(
        find.text('Bu kapsamda 3 soru var. Oturum 3 soruyla başlatılacak.'),
        findsOneWidget,
      );
      await tapText(tester, '10 soru');
      await tapText(tester, 'Soru çözmeye başla');
      expect(
        harness.practice.calls,
        contains(
          'start anayasa-hukuku topic-1 10 ${AppHarness.operationId(1)}',
        ),
      );
      expect(AppHarness.location(tester), _session);
      expect(find.byType(KarineBottomNav), findsNothing);
    });

    // UI-PRACTICE-TC-003
    testWidgets('a course without questions cannot start', (tester) async {
      await _open(tester, '/practice?courseId=medeni+hukuk%261');
      expect(
        find.text('Bu kapsamda henüz çözülebilecek soru yok.'),
        findsOneWidget,
      );
      expect(_isEnabled(tester, 'Soru çözmeye başla'), isFalse);
      await tester.tap(find.byTooltip('Geri'));
      await settle(tester);
      expect(find.byType(HomePage), findsOneWidget);
    });

    // UI-PRACTICE-TC-018
    testWidgets('loading, an error and a retry', (tester) async {
      final harness = await _open(
        tester,
        '/practice',
        script: (practice) =>
            practice.courses = _failed(AppErrorCode.networkUnavailable),
      );
      expect(find.text('Devam etmek için internete bağlan.'), findsOneWidget);
      harness.practice
        ..courses = Success(coursesA)
        ..gate = Completer();
      await tester.tap(find.text('Tekrar dene'));
      await tester.pump();
      expect(find.byType(PracticeSkeleton), findsOneWidget);
      harness.practice.gate!.complete();
      await settle(tester);
      expect(find.text('Ders seç'), findsOneWidget);
    });

    testWidgets('an uncertain start is offered again unchanged', (
      tester,
    ) async {
      final harness = await _open(
        tester,
        '/practice?courseId=anayasa-hukuku',
        script: (practice) => practice.started = _failed(AppErrorCode.timeout),
      );
      harness.practice.gate = Completer();
      await tester.ensureVisible(find.text('Soru çözmeye başla'));
      await tester.tap(find.text('Soru çözmeye başla'));
      await tester.pump();
      expect(_isEnabled(tester, 'Oturum hazırlanıyor…'), isFalse);
      harness.practice.gate!.complete();
      await settle(tester);
      harness.practice.started = Success(sessionOf());
      await tapText(tester, 'Tekrar dene');
      final id = AppHarness.operationId(1);
      expect(
        harness.practice.calls.where((call) => call.startsWith('start')),
        List.filled(2, 'start anayasa-hukuku null 5 $id'),
      );
      expect(AppHarness.location(tester), _session);
    });

    // UI-PRACTICE-TC-004
    testWidgets('a running session is continued or ended on request', (
      tester,
    ) async {
      final harness = await _open(
        tester,
        '/practice?courseId=anayasa-hukuku',
        script: (practice) => practice.started = _failed(
          AppErrorCode.activePracticeExists,
          activeSessionId: practiceIdA,
        ),
      );
      await tapText(tester, 'Soru çözmeye başla');
      expect(find.byType(AlertDialog), findsOneWidget);
      await tapText(tester, 'Vazgeç');
      expect(find.byType(PracticeSetupPage), findsOneWidget);

      await tapText(tester, 'Soru çözmeye başla');
      await tapText(tester, 'Oturumu sonlandır');
      expect(harness.practice.count('abandon'), 0);
      expect(
        find.text(
          'Kayıtlı cevapların korunacak. '
          'Kalan sorular cevaplanmamış olarak kalacak.',
        ),
        findsOneWidget,
      );
      await tapText(tester, 'Sonlandır');
      expect(harness.practice.count('abandon'), 1);
      expect(harness.practice.count('start'), 2);
      expect(find.text('Önceki oturum sonlandırıldı.'), findsOneWidget);
      expect(find.byType(PracticeSetupPage), findsOneWidget);

      // With every question locked only its result is left.
      harness.practice.abandoned = _failed(AppErrorCode.invalidState);
      await tapText(tester, 'Soru çözmeye başla');
      await tapText(tester, 'Oturumu sonlandır');
      await tapText(tester, 'Sonlandır');
      expect(AppHarness.location(tester), _session);

      AppHarness.router(tester).go('/practice?courseId=anayasa-hukuku');
      await settle(tester);
      await tapText(tester, 'Soru çözmeye başla');
      await tapText(tester, 'Devam et');
      expect(AppHarness.location(tester), _session);
    });
  });

  group('session', () {
    // UI-PRACTICE-TC-005/006/007/008
    testWidgets('choosing, locking and moving on', (tester) async {
      final semantics = tester.ensureSemantics();
      final harness = await _open(tester, _session);
      expect(find.text('ANAYASA HUKUKU'), findsOneWidget);
      expect(find.text('1 / 3'), findsOneWidget);
      expect(find.text('Soru kökü 1'), findsOneWidget);
      expect(_isEnabled(tester, 'Cevabı kilitle'), isFalse);
      expect(find.text('Cevabını kilitleyince açılır.'), findsOneWidget);
      for (final card in find.byType(OptionCard).evaluate()) {
        expect(card.size!.height, greaterThanOrEqualTo(57));
      }

      await tapText(tester, 'Seçenek B');
      await tapText(tester, 'Seçenek A');
      expect(_marks(tester), [
        OptionMark.selected,
        ...List.filled(4, OptionMark.none),
      ]);
      expect(find.bySemanticsLabel('A, Seçenek A, Seçildi'), findsOneWidget);
      expect(find.text('Doğru cevap'), findsNothing);

      harness.practice.gate = Completer();
      await tester.tap(find.text('Cevabı kilitle'));
      await tester.pump();
      expect(_isEnabled(tester, 'Cevap kaydediliyor…'), isFalse);
      expect(_isEnabled(tester, 'Boş bırak'), isFalse);
      expect(find.text('Onaylı açıklama'), findsNothing);
      harness.practice.gate!.complete();
      await settle(tester);
      expect(_marks(tester).first, OptionMark.correct);
      // On the option and as the title of the explanation.
      expect(find.text('Doğru cevap'), findsNWidgets(2));
      expect(find.text('Onaylı açıklama'), findsOneWidget);
      expect(find.text('Kaynak: Anayasa m. 13 · v1'), findsOneWidget);
      expect(
        find.text('Yapay zekâ açıklaması henüz kullanılamıyor.'),
        findsOneWidget,
      );
      expect(find.text('Boş bırak'), findsNothing);
      expect(find.text('Soru kökü 1'), findsOneWidget);

      await tapText(tester, 'İleri');
      expect(find.text('2 / 3'), findsOneWidget);
      expect(_marks(tester), List.filled(5, OptionMark.none));
      final scroll = tester.widget<SingleChildScrollView>(
        find.byType(SingleChildScrollView),
      );
      expect(scroll.controller!.offset, 0);
      semantics.dispose();
    });

    // UI-PRACTICE-TC-008
    testWidgets('a wrong answer shows both options', (tester) async {
      await _open(
        tester,
        _session,
        script: (practice) => practice.session = Success(
          sessionOf(index: 2, locked: lockedOf(OptionKey.b)),
        ),
      );
      expect(_marks(tester).take(3), [
        OptionMark.correct,
        OptionMark.wrong,
        OptionMark.none,
      ]);
      expect(find.text('Cevabın'), findsOneWidget);
      expect(find.text('Yanlış cevap'), findsOneWidget);
      final source = tester.widget<Text>(find.textContaining('Kaynak:'));
      expect(source.style!.color, KarineColors.errorText);
      expect(
        _contrast(KarineColors.errorText, KarineColors.errorSurface),
        greaterThanOrEqualTo(4.5),
      );
      expect(find.text('Sonucu gör'), findsOneWidget);
      expect(find.text('İleri'), findsNothing);
    });

    // UI-PRACTICE-TC-009
    testWidgets('blank needs a confirmation', (tester) async {
      final harness = await _open(
        tester,
        _session,
        script: (practice) => practice.submitted = Success(submittedOf(null)),
      );
      await tapText(tester, 'Seçenek C');
      await tapText(tester, 'Boş bırak');
      await tapText(tester, 'Vazgeç');
      expect(harness.practice.count('submit'), 0);
      expect(_marks(tester)[2], OptionMark.selected);
      await tapText(tester, 'Boş bırak');
      await tester.tap(find.text('Boş bırak').last);
      await settle(tester);
      expect(harness.practice.calls.last, startsWith('submit 0 null'));
      expect(find.text('Boş bırakıldı'), findsOneWidget);
      expect(_marks(tester), isNot(contains(OptionMark.wrong)));
    });

    // TC-PRACTICE-033
    testWidgets('a lost answer shows no result and is sent again', (
      tester,
    ) async {
      final harness = await _open(
        tester,
        _session,
        script: (practice) =>
            practice.submitted = _failed(AppErrorCode.networkUnavailable),
      );
      await tapText(tester, 'Seçenek A');
      await tapText(tester, 'Cevabı kilitle');
      expect(find.text('Devam etmek için internete bağlan.'), findsOneWidget);
      expect(find.text('Doğru cevap'), findsNothing);
      expect(find.text('Boş bırak'), findsNothing);
      harness.practice.submitted = Success(submittedOf(OptionKey.a));
      await tapText(tester, 'Tekrar dene');
      final id = AppHarness.operationId(1);
      expect(
        harness.practice.calls.where((call) => call.startsWith('submit')),
        List.filled(2, 'submit 0 A $id'),
      );
      expect(find.text('Onaylı açıklama'), findsOneWidget);
    });

    testWidgets('an ended session is replaced by its result', (tester) async {
      await _open(
        tester,
        _session,
        script: (practice) =>
            practice.session = Success(endedOf(PracticeStatus.completed)),
      );
      expect(AppHarness.location(tester), _result);
      expect(find.text('Oturum tamamlandı'), findsOneWidget);
      expect(AppHarness.router(tester).canPop(), isFalse);
    });

    // UI-PRACTICE-TC-025
    testWidgets('withdrawn or foreign content is never shown', (tester) async {
      final harness = await _open(tester, _session);
      harness.practice
        ..submitted = _failed(AppErrorCode.contentWithdrawn)
        ..session = Success(sessionOf(index: 1));
      await tapText(tester, 'Seçenek A');
      await tapText(tester, 'Cevabı kilitle');
      expect(find.text('Soru kökü 1'), findsNothing);
      expect(find.textContaining('değerlendirme dışı'), findsOneWidget);
      await tapText(tester, 'Yenile');
      expect(find.text('Soru kökü 2'), findsOneWidget);

      harness.practice.session = _failed(AppErrorCode.accessDenied);
      AppHarness.router(tester).go('/home');
      await settle(tester);
      AppHarness.router(tester).go(_session);
      await settle(tester);
      expect(find.byType(OptionCard), findsNothing);
      expect(find.text('Bu içeriğe artık ulaşılamıyor.'), findsOneWidget);
      await tapText(tester, 'Ana sayfaya dön');
      expect(find.byType(HomePage), findsOneWidget);
    });

    testWidgets('an excluded question is announced', (tester) async {
      final semantics = tester.ensureSemantics();
      await _open(
        tester,
        _session,
        script: (practice) => practice.session = Success(
          sessionOf(
            index: 1,
            summary: summaryOf(excluded: {2}),
            locked: lockedOf(null),
          ),
        ),
      );
      expect(
        find.bySemanticsLabel(RegExp('3. soru değerlendirme dışı')),
        findsOneWidget,
      );
      expect(find.text('2 / 3'), findsOneWidget);
      expect(find.text('Sonucu gör'), findsOneWidget);
      semantics.dispose();
    });

    testWidgets('a refusal is judged by the access check', (tester) async {
      final harness = await _open(tester, _session);
      harness.practice.submitted = _failed(AppErrorCode.accountSuspended);
      harness.repository.access = accessOf(SessionState.accountSuspended);
      await tapText(tester, 'Seçenek A');
      await tapText(tester, 'Cevabı kilitle');
      expect(find.byType(AuthBlockedPage), findsOneWidget);
      expect(find.byType(PracticeSessionPage), findsNothing);
    });

    testWidgets('returning to the app reads the session again', (tester) async {
      final harness = await _open(tester, _session);
      harness.practice.session = Success(
        sessionOf(locked: lockedOf(OptionKey.b)),
      );
      for (final state in [
        ...[AppLifecycleState.inactive, AppLifecycleState.hidden],
        ...[AppLifecycleState.paused, AppLifecycleState.hidden],
        ...[AppLifecycleState.inactive, AppLifecycleState.resumed],
      ]) {
        tester.binding.handleAppLifecycleStateChanged(state);
      }
      await settle(tester);
      expect(harness.practice.count('session'), 2);
      expect(find.text('Yanlış cevap'), findsOneWidget);
    });

    // UI-PRACTICE-TC-010
    testWidgets('back leaves the session for Home', (tester) async {
      await _open(tester, _session);
      await tester.binding.handlePopRoute();
      await settle(tester);
      expect(AppHarness.location(tester), '/home');
      expect(find.byType(HomePage), findsOneWidget);
    });
  });

  group('result', () {
    // UI-PRACTICE-TC-012/016
    testWidgets('shows the numbers of the server and its answers', (
      tester,
    ) async {
      final harness = await _open(tester, _result);
      expect(find.text('Oturum tamamlandı'), findsOneWidget);
      expect(find.text('1/3'), findsOneWidget);
      final ring = tester.widget<CircularProgressIndicator>(
        find.byType(CircularProgressIndicator),
      );
      // The empty part stands out from the card and from the filled part.
      for (final color in [KarineColors.surface, ring.color!]) {
        expect(
          _contrast(ring.backgroundColor!, color),
          greaterThanOrEqualTo(3),
        );
      }
      for (final text in [
        '%33 başarı',
        '1 doğru',
        '1 yanlış',
        '1 boş',
        'Doğru',
        'Yanlış',
        'Boş',
      ]) {
        expect(find.text(text), findsOneWidget, reason: text);
      }
      for (final (row, title) in [
        ('1. soru', 'Doğru cevap'),
        ('2. soru', 'Yanlış cevap'),
        ('3. soru', 'Boş bırakıldı'),
      ]) {
        await tapText(tester, row);
        expect(find.text('Soru incelemesi'), findsOneWidget);
        expect(find.text(title), findsWidgets);
        expect(find.byType(FilledButton), findsNothing);
        final before = _marks(tester);
        await tapText(tester, 'Seçenek D');
        expect(_marks(tester), before);
        await tester.tap(find.byTooltip('Geri'));
        await settle(tester);
        expect(AppHarness.location(tester), _result);
      }
      expect(harness.practice.count('submit'), 0);
      await tapText(tester, 'Yeni oturum');
      expect(AppHarness.location(tester), '/practice');
      expect(harness.practice.count('start'), 0);
    });

    // UI-PRACTICE-TC-013
    testWidgets('an excluded question leaves the evaluation', (tester) async {
      await _open(
        tester,
        _result,
        script: (practice) => practice.review = Success(
          reviewOf(
            percent: 75,
            summary: summaryOf(
              status: PracticeStatus.completed,
              actualCount: 5,
              excluded: {4},
              counts: countsOf(3, 1, 0),
            ),
          ),
        ),
      );
      expect(find.text('3/4'), findsOneWidget);
      expect(find.text('%75 başarı'), findsOneWidget);
      expect(find.text('0 boş'), findsOneWidget);
      expect(find.text('1 soru değerlendirme dışı'), findsOneWidget);
      expect(find.text('İçerik geri çekildi'), findsOneWidget);
    });

    // UI-PRACTICE-TC-015
    testWidgets('an ended session claims no success', (tester) async {
      await _open(
        tester,
        _result,
        script: (practice) => practice.review = Success(
          reviewOf(
            percent: null,
            summary: summaryOf(
              status: PracticeStatus.abandoned,
              counts: countsOf(1, 0, 0),
            ),
            answers: [
              AvailableAnswer(
                0,
                question: questionOf(0),
                lockedAnswer: lockedOf(OptionKey.a),
              ),
            ],
          ),
        ),
      );
      expect(find.text('Oturum tamamlanmadı'), findsOneWidget);
      expect(find.text('3 sorudan 1 soru cevaplandı'), findsOneWidget);
      expect(find.text('Cevaplanmadı'), findsNWidgets(2));
      expect(find.textContaining('başarı'), findsNothing);
      expect(find.byType(CircularProgressIndicator), findsNothing);
      await tapText(tester, '2. soru');
      expect(AppHarness.location(tester), _result);
      await tapText(tester, 'Ana sayfaya dön');
      expect(find.byType(HomePage), findsOneWidget);
    });

    // UI-PRACTICE-TC-014
    testWidgets('withdrawn questions are closed', (tester) async {
      await _open(
        tester,
        _result,
        script: (practice) => practice.review = Success(
          reviewOf(
            percent: null,
            summary: summaryOf(
              status: PracticeStatus.cancelled,
              excluded: {0, 1, 2},
              reason: CancellationReason.contentWithdrawn,
            ),
            answers: const [WithdrawnAnswer(0)],
          ),
        ),
      );
      expect(find.text('Oturum iptal edildi'), findsOneWidget);
      expect(find.text('3 soru değerlendirme dışı'), findsOneWidget);
      expect(find.text('İçerik geri çekildi'), findsNWidgets(3));
      expect(find.textContaining('%'), findsNothing);
    });

    // UI-PRACTICE-TC-017
    testWidgets('a review link without content stays safe', (tester) async {
      await _open(
        tester,
        '$_session/review/1',
        script: (practice) => practice.review = Success(
          reviewOf(
            percent: null,
            summary: summaryOf(
              status: PracticeStatus.abandoned,
              excluded: {0},
              counts: countsOf(0, 0, 0),
            ),
            answers: const [WithdrawnAnswer(0)],
          ),
        ),
      );
      expect(find.text('Bu soru cevaplanmadı.'), findsOneWidget);
      for (final (index, text) in [
        (0, 'İçerik geri çekildi. Bu soru değerlendirme dışı bırakıldı.'),
        (7, 'Bu oturumda böyle bir soru yok.'),
      ]) {
        AppHarness.router(tester).go('$_session/review/$index');
        await settle(tester);
        expect(find.text(text), findsOneWidget);
        expect(find.byType(OptionCard), findsNothing);
      }
      await tapText(tester, 'Sonuca dön');
      expect(AppHarness.location(tester), _result);
    });

    testWidgets('a running session has no result', (tester) async {
      for (final location in [_result, '$_session/review/0']) {
        await _open(
          tester,
          location,
          script: (practice) =>
              practice.review = _failed(AppErrorCode.invalidState),
        );
        expect(AppHarness.location(tester), _session);
        expect(find.text('Soru kökü 1'), findsOneWidget);
      }
    });

    testWidgets('an error can be tried again', (tester) async {
      final harness = await _open(
        tester,
        _result,
        script: (practice) => practice.review = _failed(AppErrorCode.timeout),
      );
      harness.practice.review = Success(reviewOf());
      await tapText(tester, 'Tekrar dene');
      expect(find.text('Oturum tamamlandı'), findsOneWidget);
    });
  });

  // UI-PRACTICE-TC-021
  testWidgets('every screen fits a small phone with large text', (
    tester,
  ) async {
    final long = List.filled(12, 'temel hak ve hürriyetler').join(' ');
    void script(FakePracticeRepository practice) => practice
      ..session = Success(sessionOf(stem: long))
      ..submitted = Success(submittedOf(OptionKey.b));
    const size = Size(320, 568);
    await _open(
      tester,
      '/practice?courseId=anayasa-hukuku',
      script: script,
      size: size,
      textScale: 2,
    );
    expect(tester.takeException(), isNull);
    await tapText(tester, 'Soru çözmeye başla');
    expect(find.text(long), findsOneWidget);
    await tapText(tester, 'Seçenek B');
    await tapText(tester, 'Cevabı kilitle');
    expect(tester.takeException(), isNull);
    await tester.ensureVisible(
      find.text('Yapay zekâ açıklaması henüz kullanılamıyor.'),
    );
    for (final location in [_result, '$_session/review/1']) {
      AppHarness.router(tester).go(location);
      await settle(tester);
      expect(tester.takeException(), isNull, reason: location);
    }
  });
}
