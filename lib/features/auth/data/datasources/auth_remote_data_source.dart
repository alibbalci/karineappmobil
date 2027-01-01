import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:cloud_functions/cloud_functions.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';

import 'package:karine_app/core/firebase/firebase_environment.dart';
import 'package:karine_app/features/auth/domain/entities/auth_session.dart';

/// Raw calls of the Firebase SDKs of one app instance.
final class AuthRemoteDataSource {
  AuthRemoteDataSource(FirebaseApp app)
    : _auth = FirebaseAuth.instanceFor(app: app),
      _firestore = FirebaseFirestore.instanceFor(app: app),
      _functions = FirebaseFunctions.instanceFor(
        app: app,
        region: functionsRegionOf(app.options.projectId),
      );

  static const _timeout = Duration(seconds: 10);

  final FirebaseAuth _auth;
  final FirebaseFirestore _firestore;
  final FirebaseFunctions _functions;

  Stream<AuthSession?> watchAuth() => _auth.authStateChanges().map(
    (user) => user == null ? null : _toSession(user),
  );

  Future<AuthSession> signIn(String email, String password) async {
    final credential = await _auth.signInWithEmailAndPassword(
      email: email,
      password: password,
    );
    return _toSession(_require(credential.user));
  }

  Future<AuthSession> signUp(String email, String password) async {
    final credential = await _auth.createUserWithEmailAndPassword(
      email: email,
      password: password,
    );
    return _toSession(_require(credential.user));
  }

  Future<AuthSession> refreshIdentity() async {
    final user = _require(_auth.currentUser);
    await user.reload().timeout(_timeout);
    await user.getIdToken(true).timeout(_timeout);
    return _toSession(_require(_auth.currentUser));
  }

  Future<void> sendEmailVerification() =>
      _require(_auth.currentUser).sendEmailVerification();

  Future<void> sendPasswordReset(String email) =>
      _auth.sendPasswordResetEmail(email: email);

  Future<void> signOut() => _auth.signOut();

  Future<Object?> call(String name, Map<String, Object?> request) async {
    final callable = _functions.httpsCallable(
      name,
      options: HttpsCallableOptions(timeout: _timeout),
    );
    final result = await callable.call<Object?>(request);
    return result.data;
  }

  /// Server data only; the storage time type stays inside this layer.
  Future<Map<String, Object?>> readAppConfig() async {
    final snapshot = await _firestore
        .doc('app_config/mobile')
        .get(const GetOptions(source: Source.server))
        .timeout(_timeout);
    final data = snapshot.data();
    if (data == null) {
      throw const FormatException('app config');
    }
    return data.map(
      (name, Object? value) =>
          MapEntry(name, value is Timestamp ? value.toDate().toUtc() : value),
    );
  }

  static User _require(User? user) =>
      user ?? (throw FirebaseAuthException(code: 'no-current-user'));

  static AuthSession _toSession(User user) => AuthSession(
    uid: user.uid,
    email: user.email ?? '',
    emailVerified: user.emailVerified,
  );
}
