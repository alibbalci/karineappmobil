import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'package:karine_app/features/home/presentation/pages/home_page.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_history_page.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_result_page.dart';
import 'package:karine_app/features/profile/presentation/pages/edit_profile_page.dart';
import 'package:karine_app/features/profile/presentation/pages/profile_page.dart';
import 'package:karine_app/features/profile/presentation/pages/settings_page.dart';
import 'package:karine_app/features/profile/presentation/pages/statistics_page.dart';
import 'package:karine_app/features/profile/presentation/widgets/profile_parts.dart';

import 'auth_flow_test.dart'
    show
        LocalEmulator,
        openHomeAsNewAccount,
        selectTab,
        signOutFromProfile,
        startSignedOut,
        tapText,
        waitFor;
import 'duel_flow_test.dart' show RawFields, fieldText, goBack, recordsOf;
import 'practice_flow_test.dart' show lockAnswer, startMedeni;

/// The values of the number cards by their labels.
Map<String, String> _numbers(WidgetTester tester) => {
  for (final card in tester.widgetList<NumberCard>(find.byType(NumberCard)))
    card.label: card.value,
};

Future<void> _openProfile(WidgetTester tester) async {
  await selectTab(tester, 'Profil');
  await waitFor(tester, find.byType(NumberCard));
  await waitFor(tester, find.text('İlk Dosya'));
}

/// A new account has zeros, the first title and six locked badges.
Future<void> _expectNewcomer(WidgetTester tester, String username) async {
  await _openProfile(tester);
  expect(find.text('@$username'), findsOneWidget);
  expect(_numbers(tester), {'Soru': '0', 'Başarı': '—', 'Düello': '0'});
  expect(find.text('0 gün'), findsOneWidget);
  expect(find.text('0/100 farklı doğru · 100 kaldı'), findsOneWidget);
  expect(find.text('Kazanıldı'), findsNothing);
  for (final badge in [
    ...['İlk Dosya', 'Emsal Karar', 'İçtihat Serisi'],
    ...['İstikrarlı Hukukçu', 'Hukuk Kurdu', 'Temyiz Yolunda'],
  ]) {
    expect(find.text(badge), findsOneWidget, reason: badge);
  }
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  // FR-PROFILE-001-009, FR-ACH-001-003; needs seed:local and seed:home:local.
  testWidgets('profile and achievements on the local emulators', (
    tester,
  ) async {
    final emulator = LocalEmulator();
    addTearDown(emulator.close);
    final run = DateTime.now().millisecondsSinceEpoch.toRadixString(36);
    final username = 'profile_$run';
    final email = '$username@example.test';

    await startSignedOut(tester);
    await openHomeAsNewAccount(
      tester,
      emulator,
      username: username,
      email: email,
      firstName: 'Deniz',
    );
    await _expectNewcomer(tester, username);
    final uid = tester.widget<ProfilePage>(find.byType(ProfilePage)).uid;
    Future<List<RawFields>> own(String collection) =>
        recordsOf(emulator, collection, uid, by: 'userId');
    expect(await own('user_badges'), isEmpty);

    // One right, one wrong and one blank answer finish a session.
    await selectTab(tester, 'Ana sayfa');
    await startMedeni(tester);
    await waitFor(tester, find.text('1 / 3'));
    await lockAnswer(tester, 'A');
    await tapText(tester, 'İleri');
    await waitFor(tester, find.text('2 / 3'));
    await lockAnswer(tester, 'B');
    await tapText(tester, 'İleri');
    await waitFor(tester, find.text('3 / 3'));
    await tapText(tester, 'Boş bırak');
    await waitFor(tester, find.byType(AlertDialog));
    await tester.tap(find.text('Boş bırak').last);
    await waitFor(tester, find.text('Boş bırakıldı'));
    await tapText(tester, 'Sonucu gör');
    await waitFor(tester, find.text('Oturum tamamlandı'));
    await tapText(tester, 'Ana sayfaya dön');
    await waitFor(tester, find.byType(HomePage));

    // The server gave the first badge exactly once, with its notice.
    final awards = await own('user_badges');
    expect(awards.map((award) => fieldText(award, 'badgeId')), ['FIRST_FILE']);
    final notices = await own('notifications');
    expect(notices.map((notice) => fieldText(notice, 'type')), [
      'BADGE_EARNED',
    ]);

    await _openProfile(tester);
    await waitFor(tester, find.text('Kazanıldı'));
    expect(find.text('Kazanıldı'), findsOneWidget);
    expect(_numbers(tester), {'Soru': '3', 'Başarı': '%33', 'Düello': '0'});
    expect(find.text('1 gün'), findsOneWidget);
    expect(find.text('1/100 farklı doğru · 99 kaldı'), findsOneWidget);
    await tapText(tester, 'İlk Dosya');
    await waitFor(tester, find.textContaining('Kazanılma zamanı: '));
    await tapText(tester, 'Kapat');
    await waitFor(tester, find.byType(ProfilePage));

    await tapText(tester, 'Tüm istatistikler');
    await waitFor(tester, find.byType(StatisticsPage));
    await waitFor(tester, find.text('Medeni Hukuk'));
    expect(_numbers(tester), {
      'Toplam soru': '3',
      'Başarı oranı': '%33',
      'Tamamlanan oturum': '1',
      'Yarım kalan oturum': '0',
    });
    await tapText(tester, 'Lig düellosu');
    await waitFor(tester, find.text('Henüz sonuçlanmış düellon yok.'));
    await goBack(tester, ProfilePage);

    // The history leads to the stored result and back.
    await tapText(tester, 'Soru çözüm geçmişi');
    await waitFor(tester, find.byType(PracticeHistoryPage));
    await waitFor(tester, find.text('%33 başarı · 3 geçerli soru'));
    expect(find.text('Medeni Hukuk'), findsOneWidget);
    await tapText(tester, 'Sonucu incele');
    await waitFor(tester, find.byType(PracticeResultPage));
    await tapText(tester, 'Geçmişe dön');
    await waitFor(tester, find.byType(PracticeHistoryPage));
    await goBack(tester, ProfilePage);
    await tapText(tester, 'Düello geçmişi');
    await waitFor(tester, find.text('Henüz düello geçmişin yok.'));
    await goBack(tester, ProfilePage);

    // A new first name reaches the server, the profile and Home.
    await tapText(tester, 'Hesap ayarları');
    await waitFor(tester, find.byType(SettingsPage));
    await waitFor(tester, find.text(email));
    await tapText(tester, 'Profili düzenle');
    await waitFor(tester, find.byType(EditProfilePage));
    await waitFor(tester, find.byType(TextField));
    await tester.enterText(find.byType(TextField).first, 'Ece');
    await tapText(tester, 'Değişiklikleri kaydet');
    await waitFor(tester, find.text('Profilin güncellendi.'));
    expect(fieldText(await emulator.read('users/$uid'), 'firstName'), 'Ece');
    await goBack(tester, SettingsPage);
    await goBack(tester, ProfilePage);
    await waitFor(tester, find.text('Ece Test'));
    await selectTab(tester, 'Ana sayfa');
    await waitFor(tester, find.text('Merhaba, Ece.'));

    // Another account on the same device starts from zero.
    await signOutFromProfile(tester);
    await openHomeAsNewAccount(
      tester,
      emulator,
      username: '${username}_b',
      email: '${username}_b@example.test',
      firstName: 'Bora',
    );
    await _expectNewcomer(tester, '${username}_b');
    expect(find.text('Ece Test'), findsNothing);
    await tapText(tester, 'Soru çözüm geçmişi');
    await waitFor(tester, find.text('Henüz geçmiş oturumun yok.'));
    await goBack(tester, ProfilePage);
    await signOutFromProfile(tester);
  }, timeout: const Timeout(Duration(minutes: 8)));
}
