import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'package:karine_app/features/duel/presentation/pages/duel_detail_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_lobby_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_play_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_result_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_review_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_wait_page.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_option_card.dart';
import 'package:karine_app/features/home/presentation/pages/home_page.dart';

import 'auth_flow_test.dart'
    show
        LocalEmulator,
        openDirectly,
        openHomeAsNewAccount,
        selectTab,
        signIn,
        signOutFromProfile,
        startSignedOut,
        tapText,
        waitFor;

const _password = 'Test1234';
const _optionPrefix = 'Yerel test seçeneği';

typedef RawFields = Map<String, Object?>;

String fieldText(RawFields fields, String name) =>
    (fields[name]! as RawFields)['stringValue']! as String;

/// The fields of every document of [collection] whose field [by] is [id].
Future<List<RawFields>> recordsOf(
  LocalEmulator emulator,
  String collection,
  String id, {
  String by = 'duelId',
}) async => [
  for (final document in await emulator.list(collection))
    if (document['fields']! case final RawFields fields
        when (fields[by] as RawFields?)?['stringValue'] == id)
      fields,
];

List<DuelOptionCard> _options(WidgetTester tester) =>
    tester.widgetList<DuelOptionCard>(find.byType(DuelOptionCard)).toList();

/// Waits until question [number] is open for an answer.
Future<void> _waitForQuestion(WidgetTester tester, int number) async {
  await waitFor(tester, find.text('$number / 5'));
  await waitFor(
    tester,
    find.byWidgetPredicate(
      (widget) => widget is DuelOptionCard && widget.onSelect != null,
    ),
  );
}

/// Locks one letter for each question; the seeded right option is always A.
Future<void> lockAnswers(WidgetTester tester, String letters) async {
  for (final (index, letter) in letters.split('').indexed) {
    await _waitForQuestion(tester, index + 1);
    expect(
      _options(tester).map((card) => card.mark),
      List.filled(5, DuelOptionMark.none),
    );
    await tapText(tester, '$_optionPrefix $letter');
  }
}

/// Invites [username] to the seeded course with five questions.
Future<String> invitePlayer(WidgetTester tester, String username) async {
  await selectTab(tester, 'Düello');
  await waitFor(tester, find.byType(DuelLobbyPage));
  await tapText(tester, 'Ders seç');
  await waitFor(tester, find.text('Anayasa Hukuku'));
  await tester.tap(find.text('Anayasa Hukuku').last);
  await tester.pump(const Duration(milliseconds: 500));
  await tester.ensureVisible(find.byType(TextField));
  await tester.enterText(find.byType(TextField), username);
  await tapText(tester, 'Rakibi bul');
  await waitFor(tester, find.text('Sulh Ligi · Stajyer'));
  await tapText(tester, 'Tebligat gönder');
  await waitFor(tester, find.byType(DuelDetailPage));
  await waitFor(tester, find.text('Daveti geri çek'));
  return tester
      .widget<DuelDetailPage>(find.byType(DuelDetailPage))
      .duelKey
      .duelId;
}

Future<void> goBack(WidgetTester tester, Type page) async {
  await tester.tap(find.byTooltip('Geri'));
  await waitFor(tester, find.byType(page));
}

Future<void> switchTo(WidgetTester tester, String username) async {
  await signOutFromProfile(tester);
  await signIn(tester, '$username@example.test', _password);
  await waitFor(tester, find.byType(HomePage));
}

/// Checks one's own fifth answer, which both players had wrong.
Future<void> _reviewLast(WidgetTester tester) async {
  await tapText(tester, '5. soru');
  await waitFor(tester, find.byType(DuelReviewPage));
  await waitFor(tester, find.text('Yanlış cevap'));
  expect(find.text('Yerel test açıklaması'), findsOneWidget);
  expect(_options(tester).take(2).map((card) => card.mark), [
    DuelOptionMark.correct,
    DuelOptionMark.wrong,
  ]);
  expect(_options(tester).every((card) => card.onSelect == null), isTrue);
  await goBack(tester, DuelResultPage);
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  // E2E-TC-004; needs seed:local and seed:home:local.
  testWidgets('friendly duel on the local emulators', (tester) async {
    final emulator = LocalEmulator();
    addTearDown(emulator.close);
    final run = DateTime.now().millisecondsSinceEpoch.toRadixString(36);
    final (ada, bora) = ('duel_${run}_a', 'duel_${run}_b');

    await startSignedOut(tester);
    for (final (username, firstName) in [(bora, 'Bora'), (ada, 'Ada')]) {
      await openHomeAsNewAccount(
        tester,
        emulator,
        username: username,
        email: '$username@example.test',
        firstName: firstName,
      );
      await waitFor(tester, find.text('Merhaba, $firstName.'));
      if (username == bora) {
        await signOutFromProfile(tester);
      }
    }
    final [adaId, boraId] = [
      for (final username in [ada, bora])
        fieldText(await emulator.read('usernames/$username'), 'uid'),
    ];

    // The sender plays before the invitation is accepted and sees no score.
    final duelId = await invitePlayer(tester, bora);
    await tapText(tester, 'Düelloya başla');
    await lockAnswers(tester, 'AAAAB');
    await waitFor(tester, find.byType(DuelWaitPage));
    await waitFor(tester, find.text('Davetin kabul edilmesi bekleniyor.'));
    expect(find.textContaining('doğru'), findsNothing);
    await openDirectly(tester, '/duel/$duelId/result');
    await waitFor(tester, find.byType(DuelDetailPage));
    await goBack(tester, DuelLobbyPage);

    // The other player hears of it on Home and accepts it in the lobby.
    await switchTo(tester, bora);
    await waitFor(tester, find.text('1 tebligat · Düelloya git'));
    expect(find.text('1'), findsOneWidget);
    await tapText(tester, '1 tebligat · Düelloya git');
    await tapText(tester, 'Daveti incele');
    await waitFor(tester, find.text(ada));
    expect(find.text('Düelloya başla'), findsNothing);
    await tapText(tester, 'Daveti kabul et');
    await tapText(tester, 'Düelloya başla');
    await lockAnswers(tester, 'AABBB');
    await waitFor(tester, find.text('Aleyhine karar'));
    for (final text in ['2 : 4', 'Arkadaş düellosu · Lig puanı değişmez']) {
      expect(find.text(text), findsOneWidget, reason: text);
    }
    await _reviewLast(tester);
    await tapText(tester, 'Lobiye dön');
    await waitFor(tester, find.byType(DuelLobbyPage));

    // The sender finds the same verdict in the finished duels.
    await switchTo(tester, ada);
    await selectTab(tester, 'Düello');
    await tapText(tester, 'Kararı gör');
    await waitFor(tester, find.text('Lehine karar!'));
    expect(find.text('4 : 2'), findsOneWidget);
    await _reviewLast(tester);

    // Asking again settles nothing twice.
    await openDirectly(tester, '/duel/$duelId');
    await waitFor(tester, find.text('Lehine karar!'));
    final duel = await emulator.read('duels/$duelId');
    expect(fieldText(duel, 'status'), 'RESOLVED');
    expect(fieldText(duel, 'resolutionType'), 'NORMAL');
    expect(fieldText(duel, 'winnerId'), adaId);
    final answers = await recordsOf(emulator, 'duel_answers', duelId);
    Set<String> versionsOf(String uid) => {
      for (final answer in answers)
        if (fieldText(answer, 'userId') == uid) fieldText(answer, 'versionId'),
    };
    expect(answers, hasLength(10));
    expect(versionsOf(adaId), hasLength(5));
    expect(versionsOf(adaId), versionsOf(boraId));
    final notices = await recordsOf(
      emulator,
      'notifications',
      duelId,
      by: 'targetId',
    );
    expect(
      [
        for (final notice in notices)
          (fieldText(notice, 'type'), fieldText(notice, 'userId')),
      ],
      unorderedEquals([
        ('DUEL_INVITE', boraId),
        ('DUEL_INVITE_ACCEPTED', adaId),
        ('DUEL_RESULT', adaId),
        ('DUEL_RESULT', boraId),
      ]),
    );

    // Both are in this week's league, and a friendly duel leaves it alone.
    expect(await emulator.list('league_point_events'), isEmpty);
    for (final uid in [adaId, boraId]) {
      final [member] = await recordsOf(
        emulator,
        'league_memberships',
        uid,
        by: 'userId',
      );
      expect(member['lp'], {'integerValue': '0'});
      expect(member['wins'], {'integerValue': '0'});
      expect(member['losses'], {'integerValue': '0'});
    }
    for (final uid in [adaId, boraId]) {
      final profile = await emulator.read('public_profiles/$uid');
      expect(fieldText(profile, 'leagueTier'), 'SULH');
    }

    // The real 30 seconds pass without an answer, and the server moves on.
    await tapText(tester, 'Lobiye dön');
    final late = await invitePlayer(tester, bora);
    await tapText(tester, 'Düelloya başla');
    await _waitForQuestion(tester, 1);
    final watch = Stopwatch()..start();
    await tester.pump(const Duration(seconds: 15));
    await _waitForQuestion(tester, 2);
    expect(watch.elapsed, greaterThan(const Duration(seconds: 25)));
    final [blank] = await recordsOf(emulator, 'duel_answers', late);
    expect(fieldText(blank, 'result'), 'BLANK');

    // Leaving does not stop the clock of the open question.
    Future<RawFields> own() async => (await recordsOf(
      emulator,
      'duel_participants',
      late,
    )).singleWhere((fields) => fieldText(fields, 'userId') == adaId);
    final deadline = (await own())['currentQuestionDeadlineAt'];
    await tester.tap(find.byTooltip('Geri'));
    await waitFor(tester, find.byType(AlertDialog));
    await tester.tap(find.text('Lobiye dön').last);
    await waitFor(tester, find.byType(DuelLobbyPage));
    await tapText(tester, 'Devam et');
    await tapText(tester, 'Düelloya devam et');
    await waitFor(tester, find.byType(DuelPlayPage));
    await _waitForQuestion(tester, 2);
    expect((await own())['currentQuestionDeadlineAt'], deadline);
    await tapText(tester, '$_optionPrefix A');
    await _waitForQuestion(tester, 3);
    expect(await recordsOf(emulator, 'duel_answers', late), hasLength(2));
    await tester.tap(find.byTooltip('Geri'));
    await waitFor(tester, find.byType(AlertDialog));
    await tester.tap(find.text('Lobiye dön').last);
    await waitFor(tester, find.byType(DuelLobbyPage));
    await signOutFromProfile(tester);
  }, timeout: const Timeout(Duration(minutes: 10)));
}
