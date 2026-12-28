import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'package:karine_app/features/home/presentation/pages/home_page.dart';
import 'package:karine_app/features/home/presentation/widgets/continue_card.dart';
import 'package:karine_app/features/home/presentation/widgets/course_row.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_result_page.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_review_page.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_session_page.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_setup_page.dart';
import 'package:karine_app/features/practice/presentation/widgets/option_card.dart';

import 'auth_flow_test.dart'
    show
        LocalEmulator,
        openDirectly,
        openHomeAsNewAccount,
        selectTab,
        signOutFromProfile,
        startSignedOut,
        tapText,
        waitFor;

const _optionPrefix = 'Yerel test seçeneği';

List<OptionMark> _marks(WidgetTester tester) => [
  for (final card in tester.widgetList<OptionCard>(find.byType(OptionCard)))
    card.mark,
];

/// Selects [letter] and locks it; the seeded right option is always A.
Future<void> lockAnswer(WidgetTester tester, String letter) async {
  await tapText(tester, '$_optionPrefix $letter');
  await tapText(tester, 'Cevabı kilitle');
  await waitFor(tester, find.text('Yerel test açıklaması'));
}

Future<void> startMedeni(WidgetTester tester) async {
  await tapText(tester, 'Medeni Hukuk');
  await waitFor(tester, find.byType(PracticeSetupPage));
  await waitFor(tester, find.text('Tüm konular'));
  await tapText(tester, '10 soru');
  await waitFor(
    tester,
    find.text('Bu kapsamda 3 soru var. Oturum 3 soruyla başlatılacak.'),
  );
  await tapText(tester, 'Soru çözmeye başla');
}

Future<void> _back(WidgetTester tester, Type page) async {
  await tester.tap(find.byTooltip('Geri'));
  await waitFor(tester, find.byType(page));
}

String _progressOf(WidgetTester tester, String course) {
  final row = tester
      .widgetList<CourseRow>(find.byType(CourseRow))
      .singleWhere((row) => row.course.name == course);
  return '${row.course.distinctAnsweredCount}'
      '/${row.course.eligibleQuestionCount} '
      '%${row.course.progressPercent}';
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  // E2E-TC-002, UI-PRACTICE-TC-001/002/004-011/015/016/025; needs seed:local and seed:home:local.
  testWidgets('individual practice on the local emulators', (tester) async {
    final emulator = LocalEmulator();
    addTearDown(emulator.close);
    final run = DateTime.now().millisecondsSinceEpoch.toRadixString(36);
    final username = 'practice_$run';

    await startSignedOut(tester);
    await openHomeAsNewAccount(
      tester,
      emulator,
      username: username,
      email: '$username@example.test',
      firstName: 'Deniz',
    );
    await waitFor(tester, find.text('Merhaba, Deniz.'));
    expect(find.byType(ContinueCard), findsNothing);

    // Ten were asked for, the server offers three.
    await startMedeni(tester);
    await waitFor(tester, find.text('1 / 3'));
    expect(find.text('MEDENİ HUKUK'), findsOneWidget);
    expect(_marks(tester), List.filled(5, OptionMark.none));

    // A choice may change until it is locked; only then is it judged.
    await tapText(tester, '$_optionPrefix C');
    await lockAnswer(tester, 'A');
    expect(_marks(tester).first, OptionMark.correct);
    expect(_marks(tester).skip(1), List.filled(4, OptionMark.none));

    // The locked answer is still there after coming back from Home.
    await _back(tester, HomePage);
    await waitFor(tester, find.byType(ContinueCard));
    await tapText(tester, 'Devam et');
    await waitFor(tester, find.text('Yerel test açıklaması'));
    expect(find.text('1 / 3'), findsOneWidget);
    expect(_marks(tester).first, OptionMark.correct);

    await tapText(tester, 'İleri');
    await waitFor(tester, find.text('2 / 3'));
    expect(_marks(tester), List.filled(5, OptionMark.none));
    await lockAnswer(tester, 'B');
    expect(_marks(tester).take(2), [OptionMark.correct, OptionMark.wrong]);

    await tapText(tester, 'İleri');
    await waitFor(tester, find.text('3 / 3'));
    await tapText(tester, 'Boş bırak');
    await waitFor(tester, find.byType(AlertDialog));
    await tester.tap(find.text('Boş bırak').last);
    await waitFor(tester, find.text('Boş bırakıldı'));

    // The result and its three read-only answers.
    await tapText(tester, 'Sonucu gör');
    await waitFor(tester, find.text('Oturum tamamlandı'));
    for (final text in [
      ...['1/3', '%33 başarı', '1 doğru', '1 yanlış', '1 boş'],
    ]) {
      expect(find.text(text), findsOneWidget, reason: text);
    }
    for (final (row, title) in [
      ('1. soru', 'Doğru cevap'),
      ('2. soru', 'Yanlış cevap'),
      ('3. soru', 'Boş bırakıldı'),
    ]) {
      await tapText(tester, row);
      await waitFor(tester, find.byType(PracticeReviewPage));
      await waitFor(tester, find.text(title));
      final marks = _marks(tester);
      await tapText(tester, '$_optionPrefix D');
      expect(_marks(tester), marks);
      expect(find.byType(FilledButton), findsNothing);
      await _back(tester, PracticeResultPage);
    }

    // Two of three were answered; the blank one does not count.
    await tapText(tester, 'Ana sayfaya dön');
    await waitFor(tester, find.text('2/3'));
    expect(_progressOf(tester, 'Medeni Hukuk'), '2/3 %66');
    expect(find.byType(ContinueCard), findsNothing);

    // Only one session runs at a time; ending it starts no other one.
    await startMedeni(tester);
    await waitFor(tester, find.text('1 / 3'));
    final session = tester
        .widget<PracticeSessionPage>(find.byType(PracticeSessionPage))
        .sessionKey
        .sessionId;
    await _back(tester, HomePage);
    await startMedeni(tester);
    await waitFor(tester, find.byType(AlertDialog));
    await tester.tap(find.text('Devam et').last);
    await waitFor(tester, find.text('1 / 3'));
    await _back(tester, HomePage);
    await startMedeni(tester);
    await waitFor(tester, find.byType(AlertDialog));
    await tapText(tester, 'Oturumu sonlandır');
    await tapText(tester, 'Sonlandır');
    await waitFor(tester, find.text('Önceki oturum sonlandırıldı.'));
    expect(find.byType(PracticeSetupPage), findsOneWidget);
    await openDirectly(tester, '/practice/session/$session');
    await waitFor(tester, find.text('Oturum tamamlanmadı'));
    expect(find.text('Cevaplanmadı'), findsNWidgets(3));

    await tapText(tester, 'Yeni oturum');
    await selectTab(tester, 'Ana sayfa');
    await startMedeni(tester);
    await waitFor(tester, find.text('1 / 3'));
    final open = tester
        .widget<PracticeSessionPage>(find.byType(PracticeSessionPage))
        .sessionKey
        .sessionId;
    await _back(tester, HomePage);
    await signOutFromProfile(tester);

    // Another account sees neither the running nor the finished session.
    await openDirectly(tester, '/practice/session/$open');
    expect(find.byType(PracticeSessionPage), findsNothing);
    await openHomeAsNewAccount(
      tester,
      emulator,
      username: '${username}_b',
      email: '${username}_b@example.test',
      firstName: 'Bora',
    );
    await waitFor(tester, find.text('Merhaba, Bora.'));
    expect(_progressOf(tester, 'Medeni Hukuk'), '0/3 %0');
    expect(find.byType(ContinueCard), findsNothing);
    for (final location in [
      '/practice/session/$open',
      '/practice/session/$session/result',
      '/practice/session/$session/review/0',
    ]) {
      await openDirectly(tester, location);
      await waitFor(tester, find.text('Bu içeriğe artık ulaşılamıyor.'));
      expect(find.byType(OptionCard), findsNothing);
    }
    await openDirectly(tester);
    await signOutFromProfile(tester);
  }, timeout: const Timeout(Duration(minutes: 8)));
}
