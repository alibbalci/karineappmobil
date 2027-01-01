import 'dart:io';

import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/firebase/firebase_environment.dart';
import 'package:karine_app/features/auth/data/datasources/auth_remote_data_source.dart';
import 'package:karine_app/features/duel/data/datasources/duel_remote_data_source.dart';
import 'package:karine_app/features/home/data/datasources/home_remote_data_source.dart';
import 'package:karine_app/features/league/data/datasources/league_remote_data_source.dart';
import 'package:karine_app/features/notifications/data/datasources/notification_remote_data_source.dart';
import 'package:karine_app/features/practice/data/datasources/practice_remote_data_source.dart';
import 'package:karine_app/features/profile/data/datasources/profile_remote_data_source.dart';

final class _App extends Fake implements FirebaseApp {
  _App(this._projectId);

  final String _projectId;

  @override
  String get name => 'app-$_projectId';

  @override
  FirebaseOptions get options => FirebaseOptions(
    apiKey: 'synthetic',
    appId: 'synthetic',
    messagingSenderId: '1',
    projectId: _projectId,
  );

  @override
  void registerService<T extends FirebaseService>(
    T service, {
    Future<void> Function(T service)? dispose,
  }) {}
}

const _sources = <String, Object Function(FirebaseApp)>{
  'auth': AuthRemoteDataSource.new,
  'duel': DuelRemoteDataSource.new,
  'home': HomeRemoteDataSource.new,
  'league': LeagueRemoteDataSource.new,
  'notifications': NotificationRemoteDataSource.new,
  'practice': PracticeRemoteDataSource.new,
  'profile': ProfileRemoteDataSource.new,
};

void main() {
  // CLOUD-TC-003
  test('each known project has one region and others are refused', () {
    expect(functionsRegionOf('demo-karine-test'), 'us-central1');
    expect(functionsRegionOf('karine-dev'), 'europe-west3');
    for (final projectId in ['', 'karine-prod', 'KARINE-DEV', 'karine-dev ']) {
      expect(() => functionsRegionOf(projectId), throwsStateError);
    }
  });

  // CLOUD-TC-003
  for (final MapEntry(key: name, value: create) in _sources.entries) {
    test('$name source accepts only the known projects', () {
      create(_App('demo-karine-test'));
      create(_App('karine-dev'));
      expect(() => create(_App('karine-prod')), throwsStateError);
    });
  }

  // CLOUD-TC-003
  test('no other source names a region', () {
    final region = RegExp(r"'(?:us|europe)-[a-z]+\d'");
    final files = [
      for (final file in Directory('lib').listSync(recursive: true))
        if (file is File &&
            file.path.endsWith('.dart') &&
            region.hasMatch(file.readAsStringSync()))
          file.path,
    ];
    expect(files, ['lib/core/firebase/firebase_environment.dart']);
  });
}
