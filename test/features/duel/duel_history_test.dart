import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/session_access.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';

import '../auth/auth_fakes.dart';
import '../home/home_fakes.dart';
import 'duel_fakes.dart';

const _history = '/profile/duel-history';

Future<AppHarness> _open(
  WidgetTester tester, {
  required void Function(FakeDuelRepository duel) script,
  Size size = const Size(390, 844),
  double textScale = 1,
}) async {
  final harness = AppHarness(signedIn: sessionA);
  harness.repository.access = accessOf(SessionState.ready);
  harness.home.result = Success(overviewOf(card: readyCard()));
  script(harness.duel);
  await harness.pump(tester, size: size, textScale: textScale);
  AppHarness.router(tester).go(_history);
  await settle(tester);
  return harness;
}

final _everyKind = historyOf([
  historyItemOf(duelId: duelIdOf(0), lpDelta: 3),
  historyItemOf(duelId: duelIdOf(1), outcome: DuelOutcome.draw, lpDelta: 1),
  historyItemOf(duelId: duelIdOf(2), outcome: DuelOutcome.loss, lpDelta: 0),
  historyItemOf(duelId: duelIdOf(3), resolution: DuelResolution.forfeit),
  historyItemOf(
    duelId: duelIdOf(4),
    outcome: DuelOutcome.loss,
    resolution: DuelResolution.forfeit,
  ),
  historyItemOf(duelId: duelIdOf(5), username: null, outcome: null),
]);

void main() {
  // UI-PROFILE-TC-014
  testWidgets('tells type, decision and points of every duel', (tester) async {
    await _open(
      tester,
      script: (duel) => duel.histories = [Success(_everyKind)],
    );
    for (final (text, count) in [
      ('bora_test', 5),
      ('Silinmiş kullanıcı', 1),
      ('Lig · Anayasa Hukuku', 3),
      ('Arkadaş · Anayasa Hukuku', 3),
      ('Lehine karar', 1),
      ('Uzlaşma', 1),
      ('Aleyhine karar', 1),
      ('Hükmen galibiyet', 1),
      ('Hükmen mağlubiyet', 1),
      ('İptal edildi', 1),
      ('+3 LP', 1),
      ('+1 LP', 1),
      ('+0 LP', 1),
      ('LP değişmedi', 3),
      ('Kararı görüntüle', 6),
    ]) {
      expect(find.text(text), findsNWidgets(count), reason: text);
    }
  });

  testWidgets('a verdict opened here leads back here', (tester) async {
    await _open(
      tester,
      script: (duel) => duel
        ..histories = [
          Success(historyOf([historyItemOf()])),
        ]
        ..results = [Success(duelResultOf())],
    );
    await tapText(tester, 'Kararı görüntüle');
    expect(AppHarness.location(tester), '/duel/$duelIdA/result');
    await tapText(tester, 'Geçmişe dön');
    expect(AppHarness.location(tester), _history);
    AppHarness.router(tester).go('/duel/$duelIdA/result');
    await settle(tester);
    expect(find.text('Lobiye dön'), findsOneWidget);
  });

  testWidgets('loads page by page and keeps what it has', (tester) async {
    final harness = await _open(
      tester,
      script: (duel) => duel.histories = [
        Success(
          historyOf([historyItemOf(duelId: duelIdOf(0))], cursor: duelIdOf(0)),
        ),
        failed(AppErrorCode.internalError),
        Success(historyOf([historyItemOf(duelId: duelIdOf(1))])),
      ],
    );
    await tapText(tester, 'Daha fazla göster');
    expect(find.text('Düello geçmişin yüklenemedi.'), findsOneWidget);
    expect(find.text('bora_test'), findsOneWidget);
    await tapText(tester, 'Tekrar dene');
    expect(find.text('bora_test'), findsNWidgets(2));
    expect(harness.duel.last('history'), 'history ${duelIdOf(0)}');
  });

  testWidgets('an empty list offers the lobby, an error a retry', (
    tester,
  ) async {
    await _open(
      tester,
      script: (duel) => duel.histories = [
        failed(AppErrorCode.networkUnavailable),
        Success(historyOf([])),
      ],
    );
    expect(
      find.text('İnternet bağlantısı yok. Geçmişin güncel olmayabilir.'),
      findsOneWidget,
    );
    await tapText(tester, 'Tekrar dene');
    expect(find.text('Henüz düello geçmişin yok.'), findsOneWidget);
    await tapText(tester, 'Düello lobisine git');
    expect(AppHarness.location(tester), '/duel');
  });

  testWidgets('fits a small phone with large text', (tester) async {
    await _open(
      tester,
      size: const Size(320, 568),
      textScale: 2,
      script: (duel) => duel.histories = [Success(_everyKind)],
    );
    expect(tester.takeException(), isNull);
  });
}
