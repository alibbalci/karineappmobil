import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/auth_providers.dart';
import 'package:karine_app/core/config/person_name.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/auth/domain/entities/auth_session.dart';
import 'package:karine_app/features/auth/domain/entities/registration_input.dart';
import 'package:karine_app/features/auth/domain/usecases/auth_validation.dart';
import 'package:karine_app/features/auth/domain/usecases/resolve_access.dart';

/// One user intention; at most one runs at a time.
enum AuthTask {
  signIn,
  register,
  completeProfile,
  checkVerification,
  sendVerification,
  resetPassword,
  retryAccess,
  signOut,
}

/// The visible result of the last [task]; success when [failure] is null.
final class AuthFeedback {
  const AuthFeedback(this.task, [this.failure]);

  final AuthTask task;
  final AppFailure? failure;
}

final class AuthState {
  const AuthState({
    required this.status,
    this.session,
    this.maintenanceMessage,
    this.pending,
    this.feedback,
    this.profileDraft,
    this.resendWaitSeconds,
  });

  final AccessStatus status;
  final AuthSession? session;
  final String? maintenanceMessage;
  final AuthTask? pending;
  final AuthFeedback? feedback;

  /// The last submitted profile values, kept to finish the same request.
  final RegistrationInput? profileDraft;

  /// Null while the wait is unknown; the mail then stays blocked.
  final int? resendWaitSeconds;

  bool get isBusy => pending != null;
}

final authControllerProvider = NotifierProvider<AuthController, AuthState>(
  AuthController.new,
);

/// The single source of the access decision and of every auth operation.
final class AuthController extends Notifier<AuthState> {
  StreamSubscription<Result<AuthSession?>>? _subscription;
  Timer? _cooldownTimer;

  /// Grows with every new decision; an older asynchronous answer is dropped.
  int _generation = 0;

  @override
  AuthState build() {
    ref.onDispose(() {
      _generation++;
      _cooldownTimer?.cancel();
      unawaited(_subscription?.cancel());
    });
    return const AuthState(status: AccessStatus.loading);
  }

  void start() {
    _subscription ??= ref.read(watchAuthProvider)().listen(_onAuthEvent);
  }

  void _onAuthEvent(Result<AuthSession?> event) {
    if (state.isBusy) {
      // The running task ends with its own, newer decision.
      return;
    }
    switch (event) {
      case Failure(:final error):
        _generation++;
        _show(AccessDecision(AccessStatus.unavailable, failure: error));
      case Success(value: null):
        if (state.status != AccessStatus.signedOut) {
          _generation++;
          _show(const AccessDecision(AccessStatus.signedOut));
        }
      case Success(value: final session?):
        if (session.uid != state.session?.uid) {
          state = AuthState(status: AccessStatus.loading, session: session);
          unawaited(_resolveInBackground(session.uid));
        }
    }
  }

  /// Asks again after a return to the foreground or a link from outside.
  Future<void> recheck({bool concealProtected = false}) async {
    final session = state.session;
    if (session == null || state.isBusy) {
      return;
    }
    if (concealProtected && state.status == AccessStatus.ready) {
      state = AuthState(status: AccessStatus.loading, session: session);
    }
    await _resolveInBackground(session.uid);
  }

  Future<void> _resolveInBackground(String uid) async {
    final generation = ++_generation;
    final decision = await ref.read(refreshAccessProvider)(uid);
    if (_isCurrent(generation)) {
      await _apply(decision);
    }
  }

  Future<void> retryAccess() async {
    final session = state.session;
    if (state.isBusy) {
      return;
    }
    if (session == null) {
      // The identity itself never arrived, so listen again.
      unawaited(_subscription?.cancel());
      _subscription = null;
      state = const AuthState(status: AccessStatus.loading);
      start();
      return;
    }
    final generation = _begin(AuthTask.retryAccess);
    final decision = await ref.read(refreshAccessProvider)(session.uid);
    if (_isCurrent(generation)) {
      await _apply(decision, task: AuthTask.retryAccess);
    }
  }

  Future<void> signIn(String email, String password) async {
    if (state.isBusy) {
      return;
    }
    final generation = _begin(AuthTask.signIn);
    final result = await ref.read(signInProvider)(email, password);
    if (!_isCurrent(generation)) {
      return;
    }
    switch (result) {
      case Failure(:final error):
        _finish(AuthFeedback(AuthTask.signIn, error));
      case Success(value: final session):
        final decision = await ref.read(refreshAccessProvider)(session.uid);
        if (_isCurrent(generation)) {
          await _apply(_withSession(decision, session), task: AuthTask.signIn);
        }
    }
  }

  Future<void> register(
    RegistrationInput input, {
    required String email,
    required String password,
  }) async {
    if (state.isBusy) {
      return;
    }
    final generation = _begin(AuthTask.register);
    final result = await ref.read(signUpProvider)(email, password);
    if (!_isCurrent(generation)) {
      return;
    }
    switch (result) {
      case Failure(:final error):
        _finish(AuthFeedback(AuthTask.register, error));
      case Success(value: final session):
        await _createProfile(generation, AuthTask.register, session, input);
    }
  }

  /// Finishes the profile of the signed-in account, never a new account.
  Future<void> completeProfile(RegistrationInput input) async {
    final session = state.session;
    if (state.isBusy || session == null) {
      return;
    }
    final generation = _begin(AuthTask.completeProfile);
    await _createProfile(generation, AuthTask.completeProfile, session, input);
  }

  Future<void> _createProfile(
    int generation,
    AuthTask task,
    AuthSession session,
    RegistrationInput input,
  ) async {
    final uid = session.uid;
    final result = await ref.read(createProfileProvider)(uid, input);
    if (!_isCurrent(generation)) {
      return;
    }
    // Whatever the answer was, the server's current state decides.
    final decision = _withSession(
      await ref.read(refreshAccessProvider)(uid),
      session,
    );
    if (!_isCurrent(generation)) {
      return;
    }
    if (decision.status == AccessStatus.emailVerificationRequired) {
      await _sendFirstMail(generation, decision);
      return;
    }
    final failure = switch (result) {
      Failure(:final error) => error,
      Success() => null,
    };
    if (decision.status == AccessStatus.profileRequired ||
        (failure != null && decision.status.isTransient)) {
      state = AuthState(
        status: AccessStatus.profileRequired,
        session: decision.session,
        profileDraft: input,
        feedback: AuthFeedback(
          AuthTask.completeProfile,
          failure?.code == AppErrorCode.usernameTaken
              ? failure
              : decision.failure ??
                    failure ??
                    AppFailure(AppErrorCode.unexpected),
        ),
      );
      return;
    }
    await _apply(decision, task: task);
  }

  /// The one automatic mail, right after the profile was accepted.
  Future<void> _sendFirstMail(int generation, AccessDecision decision) async {
    final uid = decision.session!.uid;
    final sent = await ref.read(verificationCooldownProvider).send(uid);
    if (!_isCurrent(generation)) {
      return;
    }
    _show(decision, feedback: _mailFeedback(sent));
    await _updateCooldown(uid);
  }

  Future<void> sendVerification() async {
    final session = state.session;
    if (state.isBusy || session == null) {
      return;
    }
    final generation = _begin(AuthTask.sendVerification);
    final sent = await ref.read(verificationCooldownProvider).send(session.uid);
    if (!_isCurrent(generation)) {
      return;
    }
    _finish(_mailFeedback(sent));
    await _updateCooldown(session.uid);
  }

  AuthFeedback _mailFeedback(Result<Unit> sent) =>
      AuthFeedback(AuthTask.sendVerification, switch (sent) {
        Failure(:final error) => error,
        Success() => null,
      });

  Future<void> checkVerification() async {
    final session = state.session;
    if (state.isBusy || session == null) {
      return;
    }
    final generation = _begin(AuthTask.checkVerification);
    final decision = await ref.read(refreshAccessProvider)(session.uid);
    if (_isCurrent(generation)) {
      await _apply(decision, task: AuthTask.checkVerification);
    }
  }

  Future<void> requestPasswordReset(String email) async {
    if (state.isBusy) {
      return;
    }
    final generation = _begin(AuthTask.resetPassword);
    final result = await ref.read(requestPasswordResetProvider)(email);
    if (_isCurrent(generation)) {
      _finish(
        AuthFeedback(AuthTask.resetPassword, switch (result) {
          Failure(:final error) => error,
          Success() => null,
        }),
      );
    }
  }

  Future<void> signOut() async {
    if (!state.isBusy) {
      await _signOut(_begin(AuthTask.signOut));
    }
  }

  /// Forgets the result of an earlier visit to a form.
  void clearFeedback() {
    if (state.feedback != null && !state.isBusy) {
      _finish(null);
    }
  }

  Future<void> _signOut(int generation) async {
    final result = await ref.read(signOutProvider)();
    if (!_isCurrent(generation)) {
      return;
    }
    switch (result) {
      case Failure(:final error) when state.status == AccessStatus.loading:
        _show(
          AccessDecision(
            AccessStatus.unavailable,
            session: state.session,
            failure: error,
          ),
        );
      case Failure(:final error):
        _finish(AuthFeedback(AuthTask.signOut, error));
      case Success():
        _show(const AccessDecision(AccessStatus.signedOut));
    }
  }

  /// Shows a finished check. A page before Home survives a lost connection;
  /// protected content never does.
  Future<void> _apply(AccessDecision decision, {AuthTask? task}) async {
    if (decision.status == AccessStatus.signedOut) {
      state = AuthState(
        status: AccessStatus.loading,
        session: state.session,
        pending: AuthTask.signOut,
      );
      await _signOut(_generation);
      return;
    }
    final keepsPage =
        decision.status.isTransient &&
        (state.status == AccessStatus.profileRequired ||
            state.status == AccessStatus.emailVerificationRequired);
    if (keepsPage) {
      if (task != null) {
        _finish(
          AuthFeedback(
            task,
            decision.failure ?? AppFailure(AppErrorCode.unexpected),
          ),
        );
      }
      return;
    }
    final isUnchanged = decision.status == state.status;
    _show(
      decision,
      feedback: task == AuthTask.checkVerification && isUnchanged
          ? const AuthFeedback(AuthTask.checkVerification)
          : isUnchanged
          ? state.feedback
          : null,
    );
    if (decision.status == AccessStatus.emailVerificationRequired) {
      await _updateCooldown(decision.session!.uid);
    }
  }

  void _show(AccessDecision decision, {AuthFeedback? feedback}) {
    final isSameAccount = decision.session?.uid == state.session?.uid;
    _cooldownTimer?.cancel();
    state = AuthState(
      status: decision.status,
      session: decision.session,
      maintenanceMessage: decision.maintenanceMessage,
      feedback: feedback,
      profileDraft:
          isSameAccount && decision.status == AccessStatus.profileRequired
          ? state.profileDraft
          : null,
      resendWaitSeconds: isSameAccount ? state.resendWaitSeconds : null,
    );
  }

  /// Marks [task] as the only running one and outdates earlier answers.
  int _begin(AuthTask task) {
    state = AuthState(
      status: state.status,
      session: state.session,
      maintenanceMessage: state.maintenanceMessage,
      pending: task,
      profileDraft: state.profileDraft,
      resendWaitSeconds: state.resendWaitSeconds,
    );
    return ++_generation;
  }

  void _finish(AuthFeedback? feedback) {
    state = AuthState(
      status: state.status,
      session: state.session,
      maintenanceMessage: state.maintenanceMessage,
      feedback: feedback,
      profileDraft: state.profileDraft,
      resendWaitSeconds: state.resendWaitSeconds,
    );
  }

  bool _isCurrent(int generation) => ref.mounted && generation == _generation;

  /// A failed check still belongs to the account that just signed in.
  AccessDecision _withSession(AccessDecision decision, AuthSession session) =>
      decision.session != null || decision.status == AccessStatus.signedOut
      ? decision
      : AccessDecision(
          decision.status,
          session: session,
          failure: decision.failure,
        );

  /// Reads the wait again every second until the next mail is allowed.
  Future<void> _updateCooldown(String uid) async {
    _cooldownTimer?.cancel();
    final remaining = await ref
        .read(verificationCooldownProvider)
        .remainingSeconds(uid);
    if (!ref.mounted ||
        state.session?.uid != uid ||
        state.status != AccessStatus.emailVerificationRequired) {
      return;
    }
    final seconds = switch (remaining) {
      Success(:final value) => value,
      Failure() => null,
    };
    state = AuthState(
      status: state.status,
      session: state.session,
      pending: state.pending,
      feedback:
          state.feedback ??
          switch (remaining) {
            Failure(:final error) => AuthFeedback(
              AuthTask.sendVerification,
              error,
            ),
            Success() => null,
          },
      resendWaitSeconds: seconds,
    );
    _cooldownTimer?.cancel();
    if (seconds != null && seconds > 0) {
      _cooldownTimer = Timer(
        const Duration(seconds: 1),
        () => unawaited(_updateCooldown(uid)),
      );
    }
  }
}

/// The Turkish text of a failed operation (PDD-05 9.3-9.6).
String authFailureText(AuthTask task, AppFailure failure) =>
    switch ((task, failure.code)) {
      (_, AppErrorCode.rateLimited) =>
        'Çok fazla deneme yapıldı. Bir süre sonra tekrar dene.',
      (AuthTask.sendVerification, _) => 'E-posta gönderilemedi. Tekrar dene.',
      (_, AppErrorCode.networkUnavailable || AppErrorCode.timeout) =>
        'Bağlantı hatası. Tekrar dene.',
      (AuthTask.signIn, AppErrorCode.credentialsRejected) =>
        'E-posta veya şifre hatalı.',
      (
        AuthTask.register,
        AppErrorCode.credentialsRejected || AppErrorCode.invalidInput,
      ) =>
        'Bu bilgilerle kayıt tamamlanamadı. Hesabın varsa giriş yapabilirsin.',
      _ => 'Bir sorun oluştu. Tekrar dene.',
    };

/// The local field error of an address, or null when it is well formed.
String? emailErrorText(String email) => trimWhiteSpace(email).isEmpty
    ? 'E-posta adresini gir.'
    : normalizeEmail(email) == null
    ? 'Geçerli bir e-posta adresi gir.'
    : null;
