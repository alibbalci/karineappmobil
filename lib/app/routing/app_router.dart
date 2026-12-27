import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/features/auth/presentation/pages/forgot_password_page.dart';
import 'package:karine_app/features/auth/presentation/pages/launch_page.dart';
import 'package:karine_app/features/auth/presentation/pages/login_page.dart';
import 'package:karine_app/features/auth/presentation/pages/register_page.dart';

const _previewLaunch = bool.fromEnvironment('KARINE_PREVIEW_LAUNCH');
const _guestLocations = {'/launch', '/login', '/register', '/forgot-password'};

final appRouterProvider = Provider<GoRouter>((ref) {
  final router = GoRouter(
    initialLocation: _previewLaunch ? '/launch' : '/login',
    overridePlatformDefaultLocation: true,
    // Fail closed: every other location, query or fragment returns to login.
    redirect: (context, state) =>
        _guestLocations.contains(state.uri.toString()) ? null : '/login',
    routes: [
      GoRoute(
        path: '/launch',
        name: 'ui-auth-001',
        builder: (context, state) => const LaunchPage(),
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
        path: '/forgot-password',
        name: 'ui-auth-005',
        builder: (context, state) => const ForgotPasswordPage(),
      ),
    ],
  );
  ref.onDispose(router.dispose);
  return router;
});
