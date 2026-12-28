import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/app/routing/feature_preview_page.dart';
import 'package:karine_app/app/routing/main_shell.dart';
import 'package:karine_app/features/auth/domain/usecases/resolve_access.dart';
import 'package:karine_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:karine_app/features/auth/presentation/pages/auth_blocked_page.dart';
import 'package:karine_app/features/auth/presentation/pages/forgot_password_page.dart';
import 'package:karine_app/features/auth/presentation/pages/launch_page.dart';
import 'package:karine_app/features/auth/presentation/pages/login_page.dart';
import 'package:karine_app/features/auth/presentation/pages/register_page.dart';
import 'package:karine_app/features/auth/presentation/pages/verify_email_page.dart';
import 'package:karine_app/features/home/domain/entities/home_overview.dart';
import 'package:karine_app/features/home/presentation/controllers/home_controller.dart';
import 'package:karine_app/features/home/presentation/pages/home_page.dart';

/// The locations each decision allows; the first one is its entry page.
List<String> _allowedLocations(AccessStatus status) => switch (status) {
  AccessStatus.signedOut => const ['/login', '/register', '/forgot-password'],
  AccessStatus.profileRequired => const ['/register'],
  AccessStatus.emailVerificationRequired => const ['/verify-email'],
  AccessStatus.ready => const [
    '/home',
    '/practice',
    '/duel',
    '/league',
    '/profile',
    '/notifications',
  ],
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

/// The two locations that carry an ID. Only an ID of the loaded overview is
/// accepted, so a link can never name foreign or unknown data.
String _practiceLocation(String courseId) =>
    '/practice?courseId=${Uri.encodeQueryComponent(courseId)}';

String _sessionLocation(String sessionId) =>
    '/practice/session/${Uri.encodeComponent(sessionId)}';

/// The replacement of a location outside the fixed list, or null when the
/// overview allows it.
String? _redirectReady(Uri uri, HomeOverview? overview) {
  final location = uri.toString();
  final sessionId = overview?.activePractice?.sessionId;
  if (sessionId != null && location == _sessionLocation(sessionId)) {
    return null;
  }
  final isCourseSelection =
      location.startsWith('/practice?') &&
      !uri.hasFragment &&
      uri.queryParametersAll.keys.every((name) => name == 'courseId');
  if (!isCourseSelection) {
    return '/home';
  }
  final courses = overview?.courses ?? const [];
  return courses.any((course) => location == _practiceLocation(course.courseId))
      ? null
      : '/practice';
}

final appRouterProvider = Provider<GoRouter>((ref) {
  final router = GoRouter(
    initialLocation: '/launch',
    overridePlatformDefaultLocation: true,
    // Fail closed: any other location, query or fragment is replaced.
    redirect: (context, state) {
      final access = ref.read(authControllerProvider);
      final allowed = _allowedLocations(access.status);
      if (allowed.contains(state.uri.toString())) {
        return null;
      }
      final home = ref.read(homeControllerProvider);
      return access.status == AccessStatus.ready
          ? _redirectReady(
              state.uri,
              home.uid == access.session?.uid ? home.overview : null,
            )
          : allowed.first;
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
      ShellRoute(
        pageBuilder: (context, state, child) => NoTransitionPage(
          child: _ReadyOnly(
            builder: (_, _) => MainShell(path: state.uri.path, child: child),
          ),
        ),
        routes: [
          _tab('/home', 'ui-home-001', (_) => const _HomeSurface()),
          _tab(
            '/practice',
            'ui-practice-001',
            (state) => _PracticeSurface(
              courseId: state.uri.queryParameters['courseId'],
            ),
          ),
          _tab(
            '/duel',
            'ui-duel-001',
            (_) => const FeaturePreviewPage(title: 'Düello lobisi', dark: true),
          ),
          _tab(
            '/league',
            'ui-league-001',
            (_) => const FeaturePreviewPage(
              title: 'Haftalık sıralama',
              dark: true,
            ),
          ),
          _tab('/profile', 'ui-profile-001', (_) => const _ProfileSurface()),
        ],
      ),
      GoRoute(
        path: '/notifications',
        name: 'ui-notif-001',
        builder: (context, state) => _ReadyOnly(
          builder: (context, _) => FeaturePreviewPage(
            title: 'Bildirimler',
            onBack: () => context.go('/home'),
          ),
        ),
      ),
      GoRoute(
        path: '/practice/session/:id',
        name: 'ui-practice-002',
        builder: (context, state) => _ReadyOnly(
          builder: (context, _) => FeaturePreviewPage(
            title: 'Soru çöz',
            onBack: () => context.go('/home'),
          ),
        ),
      ),
    ],
  );
  // Replaces the whole stack, so no page of the old decision stays below.
  ref.listen(
    authControllerProvider.select((state) => state.status),
    (_, status) => router.go(_allowedLocations(status).first),
  );
  // The private summary lives only as long as this account's access.
  ref.listen(authControllerProvider.select(_readyUid), (_, _) {
    ref.read(homeControllerProvider.notifier).clear();
  });
  // A refusal by the server is judged again at the one central place.
  ref.listen(homeControllerProvider.select((state) => state.isAccessLost), (
    _,
    isAccessLost,
  ) {
    if (isAccessLost) {
      unawaited(ref.read(authControllerProvider.notifier).recheck());
    }
  });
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

/// The account that may see protected pages now, or null.
String? _readyUid(AuthState state) =>
    state.status == AccessStatus.ready ? state.session?.uid : null;

GoRoute _tab(
  String path,
  String name,
  Widget Function(GoRouterState state) builder,
) => GoRoute(
  path: path,
  name: name,
  pageBuilder: (context, state) => NoTransitionPage(child: builder(state)),
);

/// Never builds a protected page on a decision that has been withdrawn.
final class _ReadyOnly extends ConsumerWidget {
  const _ReadyOnly({required this.builder});

  final Widget Function(BuildContext context, String uid) builder;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final uid = ref.watch(authControllerProvider.select(_readyUid));
    return uid == null ? const LaunchPage() : builder(context, uid);
  }
}

final class _HomeSurface extends StatelessWidget {
  const _HomeSurface();

  @override
  Widget build(BuildContext context) => _ReadyOnly(
    builder: (context, uid) => HomePage(
      uid: uid,
      onOpenNotifications: () => context.go('/notifications'),
      onOpenDuel: () => context.go('/duel'),
      onOpenPractice: () => context.go('/practice'),
      onOpenCourse: (courseId) => context.go(_practiceLocation(courseId)),
      onContinuePractice: (sessionId) =>
          context.go(_sessionLocation(sessionId)),
    ),
  );
}

final class _PracticeSurface extends ConsumerWidget {
  const _PracticeSurface({required this.courseId});

  final String? courseId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final overview = ref.watch(
      homeControllerProvider.select((state) => state.overview),
    );
    final courseId = this.courseId;
    return FeaturePreviewPage(
      title: 'Soru çöz',
      courseName: courseId == null
          ? null
          : overview?.courseById(courseId)?.name,
    );
  }
}

final class _ProfileSurface extends ConsumerWidget {
  const _ProfileSurface();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isBusy = ref.watch(
      authControllerProvider.select((state) => state.isBusy),
    );
    return FeaturePreviewPage(
      title: 'Profil',
      action: OutlinedButton(
        onPressed: isBusy
            ? null
            : () => unawaited(
                ref.read(authControllerProvider.notifier).signOut(),
              ),
        child: const Text('Oturumu kapat'),
      ),
    );
  }
}
