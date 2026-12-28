import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'package:karine_app/features/home/presentation/pages/home_page.dart';
import 'package:karine_app/features/home/presentation/widgets/continue_card.dart';
import 'package:karine_app/features/home/presentation/widgets/course_row.dart';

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

const _courseId = 'anayasa-hukuku';
const _sessionId = '11111111-1111-4111-8111-111111111111';

/// key('practice-answer', _sessionId, index) of the first two positions.
const _answerIds = [
  '1d6623054557d98275b7622d8b7a11bfcd152d9ece9974d4d541382ad07605f9',
  'd7bd25080d97149843a4a6e9d98d96266a6be7da28f308e390cd78a7b81e0413',
];

/// The rows as the page shows them, in order.
List<String> _courses(WidgetTester tester) => [
  for (final row in tester.widgetList<CourseRow>(find.byType(CourseRow)))
    '${row.course.name} ${row.course.distinctAnsweredCount}'
        '/${row.course.eligibleQuestionCount}',
];

String _text(Map<String, Object?> document, String field) {
  final fields = document['fields']! as Map<String, Object?>;
  return (fields[field]! as Map<String, Object?>)['stringValue']! as String;
}

/// What practice, duels and notifications write.
Future<void> _storeActivity(LocalEmulator emulator, String uid) async {
  final now = DateTime.now();
  final later = now.add(const Duration(hours: 1));
  final questions = [
    for (final question in await emulator.list('questions'))
      if (_text(question, 'courseId') == _courseId)
        (
          id: (question['name']! as String).split('/').last,
          versionId: _text(question, 'currentVersionId'),
        ),
  ];
  expect(questions, hasLength(5));
  for (final question in questions.take(2)) {
    await emulator.write('users/$uid/question_progress/${question.id}', {
      'practiceAnsweredCount': 1,
      'duelAnsweredCount': 0,
      'lastPracticeAnsweredAt': now,
      'lastDuelAnsweredAt': null,
      'hasCorrectPractice': true,
      'hasCorrectDuel': false,
      'updatedAt': now,
    });
  }
  await emulator.write('practice_sessions/$_sessionId', {
    'userId': uid,
    'courseId': _courseId,
    'topicId': null,
    'requestedCount': 5,
    'questionRefs': [
      for (final question in questions)
        {'questionId': question.id, 'versionId': question.versionId},
    ],
    'questionVersionIds': [
      for (final question in questions) question.versionId,
    ],
    'actualCount': 5,
    'excludedQuestionIndexes': <Object?>[],
    'currentIndex': 2,
    'status': 'ACTIVE',
    'cancellationReason': null,
    'correctCount': 2,
    'wrongCount': 0,
    'blankCount': 0,
    'createdAt': now,
    'updatedAt': now,
    'finishedAt': null,
  });
  for (final (index, answerId) in _answerIds.indexed) {
    await emulator.write('practice_answers/$answerId', {
      'sessionId': _sessionId,
      'userId': uid,
      'questionId': questions[index].id,
      'versionId': questions[index].versionId,
      'questionIndex': index,
      'selectedOptionKey': 'A',
      'result': 'CORRECT',
      'lockedAt': now,
      'excludedAt': null,
    });
  }
  await emulator.write('users/$uid', {'activePracticeSessionId': _sessionId});
  await emulator.write('duels/e2e-duel', {
    'type': 'FRIENDLY',
    'courseId': _courseId,
    'participantIds': ['e2e-friend', uid],
    'deletedParticipantCount': 0,
    'initiatorId': 'e2e-friend',
    'questionRefs': <Object?>[],
    'questionVersionIds': <Object?>[],
    'status': 'PENDING_ACCEPTANCE',
    'invitationExpiresAt': later,
    'acceptedAt': null,
    'completionDeadlineAt': null,
    'resolutionType': null,
    'winnerId': null,
    'cancellationReason': null,
    'createdAt': now,
    'updatedAt': now,
    'resolvedAt': null,
  });
  await emulator.write('notifications/e2e-notification', {
    'userId': uid,
    'eventId': 'e2e',
    'type': 'ANNOUNCEMENT',
    'title': 'Yerel test bildirimi',
    'body': 'Yerel test bildirimi',
    'targetType': 'ANNOUNCEMENT',
    'targetId': null,
    'readAt': null,
    'createdAt': now,
    'expiresAt': later,
  });
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  // UI-HOME-TC-001-011, TC-HOME-015; needs seed:local and seed:home:local.
  testWidgets('home overview on the local emulators', (tester) async {
    final emulator = LocalEmulator();
    addTearDown(emulator.close);
    final run = DateTime.now().millisecondsSinceEpoch.toRadixString(36);
    final username = 'home_$run';
    final badge = find.descendant(
      of: find.byType(Badge),
      matching: find.text('1'),
    );

    // A new account sees its own name and the untouched seeded catalogue.
    await startSignedOut(tester);
    await openHomeAsNewAccount(
      tester,
      emulator,
      username: username,
      email: '$username@example.test',
      firstName: 'Deniz',
    );
    await waitFor(tester, find.text('Merhaba, Deniz.'));
    const untouched = [
      'Anayasa Hukuku 0/5',
      'Medeni Hukuk 0/3',
      'Ceza Hukuku 0/0',
    ];
    expect(_courses(tester), untouched);
    // The first Home enrolls the account in this week's league.
    await waitFor(tester, find.text('1. sıra · 0 LP'));
    expect(find.text('Sulh Ligi'), findsOneWidget);
    expect(find.text('Düello lobisine git'), findsOneWidget);
    expect(find.byType(ContinueCard), findsNothing);
    expect(badge, findsNothing);

    // Pulling down reads what the server stores now.
    final reservation = await emulator.read('usernames/$username');
    final uid =
        (reservation['uid']! as Map<String, Object?>)['stringValue']! as String;
    await _storeActivity(emulator, uid);
    await tester.drag(find.text('Merhaba, Deniz.'), const Offset(0, 400));
    await waitFor(tester, find.byType(ContinueCard));
    expect(_courses(tester).first, 'Anayasa Hukuku 2/5');
    expect(find.text('Anayasa Hukuku · 3. soru'), findsOneWidget);
    expect(find.text('1 tebligat · Düelloya git'), findsOneWidget);
    expect(badge, findsOneWidget);

    // Every tab, the bell, a course and the own session open their target.
    for (final (tab, title) in [
      ('Soru çöz', 'Ders seç'),
      ('Düello', 'Düello lobisi'),
      ('Lig', 'Haftalık sıralama'),
      ('Profil', 'Oturumu kapat'),
    ]) {
      await selectTab(tester, tab);
      await waitFor(tester, find.text(title));
      expect(find.byType(HomePage), findsNothing);
    }
    await selectTab(tester, 'Ana sayfa');
    await waitFor(tester, find.text('Merhaba, Deniz.'));
    await tester.tap(find.byType(Badge));
    await waitFor(tester, find.text('Bildirimler'));
    await tester.tap(find.byTooltip('Geri'));
    await waitFor(tester, find.text('Medeni Hukuk'));
    await tapText(tester, 'Medeni Hukuk');
    await waitFor(
      tester,
      find.text('Bu kapsamda 3 soru var. Oturum 3 soruyla başlatılacak.'),
    );
    await selectTab(tester, 'Ana sayfa');
    await tapText(tester, 'Devam et');
    await waitFor(tester, find.text('3 / 5'));
    expect(find.text('ANAYASA HUKUKU'), findsOneWidget);
    await tester.tap(find.byTooltip('Geri'));
    await waitFor(tester, find.text('Merhaba, Deniz.'));

    // Another account on the same device sees none of it.
    await signOutFromProfile(tester);
    await openDirectly(tester);
    expect(find.byType(HomePage), findsNothing);
    await openHomeAsNewAccount(
      tester,
      emulator,
      username: '${username}_b',
      email: '${username}_b@example.test',
      firstName: 'Bora',
    );
    await waitFor(tester, find.text('Merhaba, Bora.'));
    expect(find.textContaining('Deniz'), findsNothing);
    // The second real member of the same group.
    await waitFor(tester, find.text('2. sıra · 0 LP'));
    expect(_courses(tester), untouched);
    expect(find.byType(ContinueCard), findsNothing);
    expect(find.text('Düello lobisine git'), findsOneWidget);
    expect(badge, findsNothing);
    await openDirectly(tester, '/practice/session/$_sessionId');
    await waitFor(tester, find.text('Bu içeriğe artık ulaşılamıyor.'));
    await tapText(tester, 'Ana sayfaya dön');
    await waitFor(tester, find.byType(HomePage));
    await signOutFromProfile(tester);
  }, timeout: const Timeout(Duration(minutes: 5)));
}
