/// The two Firebase projects this app may reach (PDD-CLOUD-001 2).
const localFirebaseProjectId = 'demo-karine-test';
const devFirebaseProjectId = 'karine-dev';

/// The only source of the callable region; an unknown project is refused.
String functionsRegionOf(String projectId) => switch (projectId) {
  localFirebaseProjectId => 'us-central1',
  devFirebaseProjectId => 'europe-west3',
  _ => throw StateError('Unexpected Firebase project.'),
};
