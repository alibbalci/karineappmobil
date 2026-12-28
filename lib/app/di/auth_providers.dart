import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:uuid/uuid.dart';

import 'package:karine_app/core/config/client_build.dart';
import 'package:karine_app/features/auth/data/datasources/auth_remote_data_source.dart';
import 'package:karine_app/features/auth/data/datasources/secure_verification_cooldown_store.dart';
import 'package:karine_app/features/auth/data/repositories/auth_repository_impl.dart';
import 'package:karine_app/features/auth/domain/repositories/auth_repository.dart';
import 'package:karine_app/features/auth/domain/usecases/auth_actions.dart';
import 'package:karine_app/features/auth/domain/usecases/verification_cooldown.dart';

/// Equals the build number in pubspec.yaml; check_toolchain.dart compares.
const appBuildNumber = 1;

/// Set by `main` once the emulators are connected.
final firebaseAppProvider = Provider<FirebaseApp>(
  (ref) => throw StateError('Firebase is not connected.'),
);

final clockProvider = Provider<DateTime Function()>((ref) => DateTime.now);

/// Time since the app started; unlike the wall clock nobody can set it.
final monotonicClockProvider = Provider<Duration Function()>((ref) {
  final watch = Stopwatch()..start();
  return () => watch.elapsed;
});

final operationIdProvider = Provider<String Function()>(
  (ref) => const Uuid().v4,
);

final clientBuildProvider = Provider<ClientBuild>(
  (ref) => ClientBuild(
    platform: defaultTargetPlatform == TargetPlatform.iOS
        ? ClientPlatform.ios
        : ClientPlatform.android,
    buildNumber: appBuildNumber,
  ),
);

final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => AuthRepositoryImpl(
    AuthRemoteDataSource(ref.watch(firebaseAppProvider)),
    ref.watch(clientBuildProvider),
  ),
);

final verificationCooldownStoreProvider = Provider<VerificationCooldownStore>(
  (ref) => const SecureVerificationCooldownStore(FlutterSecureStorage()),
);

final watchAuthProvider = Provider<WatchAuth>(
  (ref) => WatchAuth(ref.watch(authRepositoryProvider)),
);

final signInProvider = Provider<SignIn>(
  (ref) => SignIn(ref.watch(authRepositoryProvider)),
);

final signUpProvider = Provider<SignUp>(
  (ref) => SignUp(ref.watch(authRepositoryProvider)),
);

final createProfileProvider = Provider<CreateProfile>(
  (ref) => CreateProfile(
    ref.watch(authRepositoryProvider),
    ref.watch(operationIdProvider),
  ),
);

final requestPasswordResetProvider = Provider<RequestPasswordReset>(
  (ref) => RequestPasswordReset(ref.watch(authRepositoryProvider)),
);

final refreshAccessProvider = Provider<RefreshAccess>(
  (ref) => RefreshAccess(
    ref.watch(authRepositoryProvider),
    ref.watch(clientBuildProvider),
  ),
);

final signOutProvider = Provider<SignOut>(
  (ref) => SignOut(ref.watch(authRepositoryProvider)),
);

final verificationCooldownProvider = Provider<VerificationCooldown>(
  (ref) => VerificationCooldown(
    ref.watch(authRepositoryProvider),
    ref.watch(verificationCooldownStoreProvider),
    ref.watch(clockProvider),
  ),
);
