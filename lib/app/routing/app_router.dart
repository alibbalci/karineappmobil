import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/features/auth/domain/usecases/resolve_access.dart';
import 'package:karine_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:karine_app/features/auth/presentation/pages/auth_blocked_page.dart';
import 'package:karine_app/features/auth/presentation/pages/forgot_password_page.dart';
import 'package:karine_app/features/auth/presentation/pages/launch_page.dart';
import 'package:karine_app/features/auth/presentation/pages/login_page.dart';
import 'package:karine_app/features/auth/presentation/pages/register_page.dart';
import 'package:karine_app/features/auth/presentation/pages/verify_email_page.dart';
import 'package:karine_app/features/home/presentation/pages/home_entry_page.dart';

/// The locations each decision allows; the first one is its entry page.
List<String> _allowedLocations(AccessStatus status) => switch (status) {
  AccessStatus.signedOut => const ['/login', '/register', '/forgot-password'],
  AccessStatus.profileRequired => const ['/register'],
  AccessStatus.emailVerificationRequired => const ['/verify-email'],
  AccessStatus.ready => const ['/home'],
  AccessStatus.loading ||
  AccessStatus.accountSuspended ||
  AccessStatus.accountDeleting ||
  AccessStatus.roleNotAllowed ||
  AccessStatus.updateRequired ||
  AccessStatus.maintenance ||
  AccessStatus.configUnavailable ||
  AccessStatus.offline ||
  AccessStatus.unavailable => const ['/launch'],
};

final appRouterProvider = Provider<GoRouter>((ref) {
  final router = GoRouter(
    initialLocation: '/launch',
    overridePlatformDefaultLocation: true,
    // Fail closed: any other location, query or fragment is replaced.
    redirect: (context, state) {
      final allowed = _allowedLocations(
        ref.read(authControllerProvider).status,
      );
      return allowed.contains(state.uri.toString()) ? null : allowed.first;
    },
    routes: [
      GoRoute(
        path: '/launch',
        name: 'ui-auth-001',
        builder: (context, state) => const _LaunchSurface(),
      ),
      GoRoute(
        path: '/login',
        name: 'ui-auth-002',
        builder: (context, state) => const LoginPage(),
      ),
      GoRoute(
        path: '/register',
        name: 'ui-auth-003',
        builder: (context, state) => const RegisterPage(),
      ),
      GoRoute(
        path: '/verify-email',
        name: 'ui-auth-004',
        builder: (context, state) => const VerifyEmailPage(),
      ),
      GoRoute(
        path: '/forgot-password',
        name: 'ui-auth-005',
        builder: (context, state) => const ForgotPasswordPage(),
      ),
      GoRoute(
        path: '/home',
        name: 'home',
        builder: (context, state) => const _GuardedHome(),
      ),
    ],
  );
  // Replaces the whole stack, so no page of the old decision stays below.
  ref.listen(
    authControllerProvider.select((state) => state.status),
    (_, status) => router.go(_allowedLocations(status).first),
  );
  ref.onDispose(router.dispose);
  return router;
});

/// The launch frame while access is resolved, or the reason it is blocked.
final class _LaunchSurface extends ConsumerWidget {
  const _LaunchSurface();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final status = ref.watch(
      authControllerProvider.select((state) => state.status),
    );
    return AuthBlockedPage.covers(status)
        ? const AuthBlockedPage()
        : const LaunchPage();
  }
}

/// Never builds Home on a decision that has already been withdrawn.
final class _GuardedHome extends ConsumerWidget {
  const _GuardedHome();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(authControllerProvider);
    if (state.status != AccessStatus.ready) {
      return const LaunchPage();
    }
    return HomeEntryPage(
      onSignOut: state.isBusy
          ? null
          : () =>
                unawaited(ref.read(authControllerProvider.notifier).signOut()),
    );
  }
}
