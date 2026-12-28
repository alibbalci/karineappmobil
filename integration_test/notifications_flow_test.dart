import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'package:karine_app/features/duel/presentation/pages/duel_detail_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_lobby_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_result_page.dart';
import 'package:karine_app/features/home/presentation/pages/home_page.dart';
import 'package:karine_app/features/notifications/presentation/pages/announcement_page.dart';
import 'package:karine_app/features/notifications/presentation/pages/notifications_page.dart';
import 'package:karine_app/features/notifications/presentation/widgets/notification_row.dart';

import 'auth_flow_test.dart'
    show
        LocalEmulator,
        openHomeAsNewAccount,
        signOutFromProfile,
        startSignedOut,
        tapText,
        waitFor;
import 'duel_flow_test.dart'
    show fieldText, goBack, invitePlayer, recordsOf, switchTo;
import 'local_key.dart' show localKey;

const _announcementId = '40000000-0000-4000-8000-000000000001';
const _announcementTitle = 'Yerel test duyurusu';
const _announcementBody = 'Yerel test duyurusunun metni. <b>Düz yazı</b>';

/// Titles of the shown rows and whether each one is read.
Map<String, bool> _rows(WidgetTester tester) => {
  for (final row in tester.widgetList<NotificationRow>(
    find.byType(NotificationRow),
  ))
    row.notification.title: row.notification.isRead,
};

/// Opens the list from Home, whose bell must show [unread].
Future<void> _openList(WidgetTester tester, int unread) async {
  await _expectBell(tester, unread);
  await tester.tap(find.byIcon(Icons.notifications_none));
  await waitFor(tester, find.byType(NotificationsPage));
  await waitFor(tester, find.byType(NotificationRow));
}

Future<void> _expectBell(WidgetTester tester, int unread) async {
  await waitFor(
    tester,
    find.byWidgetPredicate(
      (widget) =>
          widget is Badge &&
          widget.isLabelVisible == (unread > 0) &&
          (widget.label! as Text).data == '$unread',
    ),
  );
}

/// Stores a published announcement and its notice for the account [uid], as the
/// backend would.
Future<void> _announceTo(LocalEmulator emulator, String uid) async {
  final now = DateTime.now().toUtc();
  await emulator.write('announcements/$_announcementId', {
    'title': _announcementTitle,
    'body': _announcementBody,
    'audience': 'ALL_ACTIVE_USERS',
    'status': 'PUBLISHED',
    'createdBy': 'local-test',
    'createdAt': now,
    'updatedAt': now,
    'publishedAt': now,
  });
  final eventId = localKey('notification-event', [
    'APP_ANNOUNCEMENT',
    _announcementId,
  ]);
  await emulator.write(
    'notifications/${localKey('notification', [uid, eventId])}',
    {
      'userId': uid,
      'eventId': eventId,
      'type': 'APP_ANNOUNCEMENT',
      'title': _announcementTitle,
      'body': _announcementBody,
      'targetType': 'ANNOUNCEMENT',
      'targetId': _announcementId,
      'readAt': null,
      'createdAt': now,
      'expiresAt': now.add(const Duration(days: 90)),
    },
  );
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  // E2E-TC-007, FR-NOTIF-001-006; needs seed:local and seed:home:local.
  testWidgets('notifications on the local emulators', (tester) async {
    final emulator = LocalEmulator();
    addTearDown(emulator.close);
    final run = DateTime.now().millisecondsSinceEpoch.toRadixString(36);
    final (ada, bora) = ('notif_${run}_a', 'notif_${run}_b');

    await startSignedOut(tester);
    for (final (username, firstName) in [(bora, 'Bora'), (ada, 'Ada')]) {
      await openHomeAsNewAccount(
        tester,
        emulator,
        username: username,
        email: '$username@example.test',
        firstName: firstName,
      );
      await _expectBell(tester, 0);
      if (username == bora) {
        await signOutFromProfile(tester);
      }
    }
    final duelId = await invitePlayer(tester, bora);
    await goBack(tester, DuelLobbyPage);

    // The invitation reaches the other account and opens its own duel.
    await switchTo(tester, bora);
    await _openList(tester, 1);
    expect(_rows(tester), {'Yeni düello daveti': false});
    expect(
      find.text('$ada seni arkadaş düellosuna davet etti.'),
      findsOneWidget,
    );
    await tapText(tester, 'Yeni düello daveti');
    await waitFor(tester, find.byType(DuelDetailPage));
    expect(
      tester.widget<DuelDetailPage>(find.byType(DuelDetailPage)).duelKey.duelId,
      duelId,
    );
    await tapText(tester, 'Reddet');
    await waitFor(tester, find.byType(AlertDialog));
    await tester.tap(find.text('Reddet').last);
    await waitFor(tester, find.byType(DuelResultPage));
    await waitFor(tester, find.text('Davet reddedildi.'));
    await tapText(tester, 'Bildirimlere dön');
    await waitFor(tester, find.byType(NotificationsPage));
    await waitFor(tester, find.byType(NotificationRow));
    expect(_rows(tester), {'Yeni düello daveti': true});
    await goBack(tester, HomePage);
    await _expectBell(tester, 0);

    // The first account gets the answer and an invitation of its own.
    await invitePlayer(tester, ada);
    await goBack(tester, DuelLobbyPage);
    final [rejection] = await recordsOf(
      emulator,
      'notifications',
      'Düello daveti reddedildi',
      by: 'title',
    );
    await _announceTo(emulator, fieldText(rejection, 'userId'));
    await switchTo(tester, ada);
    await _openList(tester, 3);
    expect(_rows(tester), {
      'Yeni düello daveti': false,
      'Düello daveti reddedildi': false,
      _announcementTitle: false,
    });
    await tapText(tester, 'Tümünü okundu işaretle');
    await waitFor(
      tester,
      find.byWidgetPredicate(
        (widget) => widget is NotificationRow && widget.notification.isRead,
      ),
    );
    expect(_rows(tester).values, [true, true, true]);

    // The announcement is plain text and leads back to the list.
    await tapText(tester, _announcementTitle);
    await waitFor(tester, find.byType(AnnouncementPage));
    await waitFor(tester, find.text(_announcementBody));
    await tapText(tester, 'Bildirimlere dön');
    await waitFor(tester, find.byType(NotificationsPage));
    await goBack(tester, HomePage);
    await _expectBell(tester, 0);

    // Nothing of it belongs to the other account.
    await switchTo(tester, bora);
    await _openList(tester, 0);
    expect(_rows(tester), {'Yeni düello daveti': true});
    await goBack(tester, HomePage);
    await signOutFromProfile(tester);
  }, timeout: const Timeout(Duration(minutes: 8)));
}
