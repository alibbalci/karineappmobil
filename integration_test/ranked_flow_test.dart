import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'package:karine_app/features/duel/presentation/pages/duel_detail_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_lobby_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_wait_page.dart';
import 'package:karine_app/features/duel/presentation/pages/ranked_queue_page.dart';
import 'package:karine_app/features/league/presentation/pages/league_page.dart';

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
import 'duel_flow_test.dart'
    show RawFields, fieldText, goBack, lockAnswers, recordsOf, switchTo;

int _number(RawFields fields, String name) =>
    int.parse((fields[name]! as RawFields)['integerValue']! as String);

Future<RawFields> _membershipOf(LocalEmulator emulator, String uid) async {
  final [member] = await recordsOf(
    emulator,
    'league_memberships',
    uid,
    by: 'userId',
  );
  return member;
}

/// Asks for a ranked opponent in the seeded course with five questions.
Future<void> _findOpponent(WidgetTester tester) async {
  await tapText(tester, 'Ders seç');
  await waitFor(tester, find.text('Anayasa Hukuku'));
  await tester.tap(find.text('Anayasa Hukuku').last);
  await tester.pump(const Duration(milliseconds: 500));
  await tapText(tester, 'Rakip bul');
  await waitFor(tester, find.byType(RankedQueuePage));
}

double _topOf(WidgetTester tester, String text) =>
    tester.getTopLeft(find.text(text)).dy;

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  // E2E-TC-005; needs seed:local and seed:home:local.
  testWidgets('ranked duel on the local emulators', (tester) async {
    final emulator = LocalEmulator();
    addTearDown(emulator.close);
    final run = DateTime.now().millisecondsSinceEpoch.toRadixString(36);
    final (ada, bora) = ('lig_${run}_a', 'lig_${run}_b');

    // Both really join the same group of the lowest league; Bora is first.
    await startSignedOut(tester);
    for (final (rank, (username, firstName)) in [
      (bora, 'Bora'),
      (ada, 'Ada'),
    ].indexed) {
      await openHomeAsNewAccount(
        tester,
        emulator,
        username: username,
        email: '$username@example.test',
        firstName: firstName,
      );
      await waitFor(tester, find.text('Merhaba, $firstName.'));
      await waitFor(tester, find.text('${rank + 1}. sıra · 0 LP'));
      expect(find.text('Sulh Ligi'), findsOneWidget);
      if (username == bora) {
        await signOutFromProfile(tester);
      }
    }
    final [adaId, boraId] = [
      for (final username in [ada, bora])
        fieldText(await emulator.read('usernames/$username'), 'uid'),
    ];
    final groups = {
      for (final uid in [adaId, boraId])
        fieldText(await _membershipOf(emulator, uid), 'groupId'),
    };
    expect(groups, hasLength(1));
    await selectTab(tester, 'Lig');
    await waitFor(tester, find.byType(LeaguePage));
    await waitFor(tester, find.text('Lig puanı · 2/8 oyuncu'));
    expect(_topOf(tester, bora), lessThan(_topOf(tester, ada)));

    // Ada waits; nobody else is searching, and nobody is invented.
    await tapText(tester, 'Rakip bul');
    await waitFor(tester, find.byType(DuelLobbyPage));
    await _findOpponent(tester);
    await waitFor(tester, find.text('Rakip aranıyor'));
    await goBack(tester, DuelLobbyPage);

    // Bora chooses the same course and is matched with the waiting Ada.
    await switchTo(tester, bora);
    await openDirectly(tester, '/duel?mode=ranked');
    await _findOpponent(tester);
    await waitFor(tester, find.text('Rakip bulundu'));
    await tapText(tester, 'Düelloya git');
    await waitFor(tester, find.byType(DuelDetailPage));
    final duelId = tester
        .widget<DuelDetailPage>(find.byType(DuelDetailPage))
        .duelKey
        .duelId;
    await waitFor(tester, find.text(ada));
    expect(find.text('Daveti geri çek'), findsNothing);
    await tapText(tester, 'Düelloya başla');
    await lockAnswers(tester, 'AABBB');
    await waitFor(tester, find.byType(DuelWaitPage));
    expect(find.textContaining('doğru'), findsNothing);
    expect(await emulator.list('league_point_events'), isEmpty);
    await goBack(tester, DuelLobbyPage);

    // Ada finds the running duel in the lobby and wins it.
    await switchTo(tester, ada);
    await openDirectly(tester, '/duel?mode=ranked');
    await tapText(tester, 'Lig düellona dön');
    await tapText(tester, 'Düelloya başla');
    await lockAnswers(tester, 'AAAAB');
    await waitFor(tester, find.text('Lehine karar!'));
    for (final text in ['4 : 2', '+3 LP', 'Lig düellosu']) {
      expect(find.text(text), findsOneWidget, reason: text);
    }

    // The verdict gave each player one event, and asking again gives none.
    await openDirectly(tester, '/duel/$duelId');
    await waitFor(tester, find.text('Lehine karar!'));
    final events = await recordsOf(emulator, 'league_point_events', duelId);
    expect([
      for (final event in events)
        (
          fieldText(event, 'userId'),
          fieldText(event, 'outcome'),
          _number(event, 'delta'),
        ),
    ], unorderedEquals([(adaId, 'WIN', 3), (boraId, 'LOSS', 0)]));
    for (final (uid, lp, wins, losses) in [
      (adaId, 3, 1, 0),
      (boraId, 0, 0, 1),
    ]) {
      final member = await _membershipOf(emulator, uid);
      expect(_number(member, 'lp'), lp);
      expect(_number(member, 'wins'), wins);
      expect(_number(member, 'losses'), losses);
    }
    final duel = await emulator.read('duels/$duelId');
    expect(fieldText(duel, 'type'), 'RANKED');
    expect(fieldText(duel, 'status'), 'RESOLVED');
    expect(fieldText(duel, 'winnerId'), adaId);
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
        for (final uid in [adaId, boraId]) ...[
          ('RANKED_MATCH_FOUND', uid),
          ('DUEL_RESULT', uid),
        ],
      ]),
    );

    // The points change the order at once, but nobody's league.
    await tapText(tester, 'Lige git');
    await waitFor(tester, find.text('1. sıra · 3 LP'));
    expect(find.text('1. kademe'), findsOneWidget);
    expect(_topOf(tester, ada), lessThan(_topOf(tester, bora)));
    await tapText(tester, 'Geçmiş dönemler');
    await waitFor(tester, find.text('Henüz tamamlanmış lig dönemin yok.'));
    await goBack(tester, LeaguePage);
    await selectTab(tester, 'Ana sayfa');
    await waitFor(tester, find.text('1. sıra · 3 LP'));

    // The other player sees the own side only.
    await switchTo(tester, bora);
    await waitFor(tester, find.text('2. sıra · 0 LP'));
    await selectTab(tester, 'Düello');
    await tapText(tester, 'Kararı gör');
    await waitFor(tester, find.text('Aleyhine karar'));
    for (final text in ['2 : 4', '+0 LP']) {
      expect(find.text(text), findsOneWidget, reason: text);
    }
    expect(find.text('+3 LP'), findsNothing);
    await tapText(tester, 'Lobiye dön');
    await waitFor(tester, find.byType(DuelLobbyPage));
    await signOutFromProfile(tester);
  }, timeout: const Timeout(Duration(minutes: 10)));
}
