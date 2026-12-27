import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/app/bootstrap/firebase_bootstrap.dart';

void main() {
  test('only the local debug environment gets an emulator host', () {
    String hostFor({
      bool isDebug = true,
      String appEnv = 'local',
      String projectId = 'demo-karine-test',
      TargetPlatform platform = TargetPlatform.android,
    }) => requireLocalEnvironment(
      isDebug: isDebug,
      appEnv: appEnv,
      projectId: projectId,
      platform: platform,
    );

    expect(hostFor(), '10.0.2.2');
    expect(hostFor(platform: TargetPlatform.iOS), '127.0.0.1');
    for (final start in [
      () => hostFor(isDebug: false),
      () => hostFor(appEnv: ''),
      () => hostFor(appEnv: 'prod'),
      () => hostFor(projectId: ''),
      () => hostFor(projectId: 'karine-prod'),
      () => hostFor(platform: TargetPlatform.macOS),
    ]) {
      expect(start, throwsStateError);
    }
  });

  test('a start without the defines stops before Firebase', () async {
    await expectLater(bootstrapFirebase(), throwsStateError);
  });
}
