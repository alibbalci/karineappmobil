import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/app/di/notifications_providers.dart';
import 'package:karine_app/app/routing/main_shell.dart';
import 'package:karine_app/app/routing/running_work_panel.dart';
import 'package:karine_app/features/auth/domain/usecases/resolve_access.dart';
import 'package:karine_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:karine_app/features/auth/presentation/pages/auth_blocked_page.dart';
import 'package:karine_app/features/auth/presentation/pages/forgot_password_page.dart';
import 'package:karine_app/features/auth/presentation/pages/launch_page.dart';
import 'package:karine_app/features/auth/presentation/pages/login_page.dart';
import 'package:karine_app/features/auth/presentation/pages/register_page.dart';
import 'package:karine_app/features/auth/presentation/pages/verify_email_page.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_play_controller.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_detail_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_history_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_lobby_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_play_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_result_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_review_page.dart';
import 'package:karine_app/features/duel/presentation/pages/duel_wait_page.dart';
import 'package:karine_app/features/duel/presentation/pages/ranked_queue_page.dart';
import 'package:karine_app/features/home/domain/entities/home_overview.dart';
import 'package:karine_app/features/home/presentation/controllers/home_controller.dart';
import 'package:karine_app/features/home/presentation/pages/home_page.dart';
import 'package:karine_app/features/league/presentation/controllers/league_controller.dart';
import 'package:karine_app/features/league/presentation/pages/league_history_page.dart';
import 'package:karine_app/features/league/presentation/pages/league_page.dart';
import 'package:karine_app/features/notifications/domain/entities/app_notification.dart';
import 'package:karine_app/features/notifications/presentation/controllers/notification_controller.dart';
import 'package:karine_app/features/notifications/presentation/pages/announcement_page.dart';
import 'package:karine_app/features/notifications/presentation/pages/notifications_page.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_session_controller.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_history_page.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_result_page.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_review_page.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_session_page.dart';
import 'package:karine_app/features/practice/presentation/pages/practice_setup_page.dart';
import 'package:karine_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:karine_app/features/profile/presentation/pages/edit_profile_page.dart';
import 'package:karine_app/features/profile/presentation/pages/profile_page.dart';
import 'package:karine_app/features/profile/presentation/pages/settings_page.dart';
import 'package:karine_app/features/profile/presentation/pages/statistics_page.dart';
import 'package:karine_app/features/profile/presentation/widgets/profile_parts.dart';

/// The locations each decision allows; the first one is its entry page.
List<String> _allowedLocations(AccessStatus status) => switch (status) {
  AccessStatus.signedOut => const ['/login', '/register', '/forgot-password'],
  AccessStatus.profileRequired => const ['/register'],
  AccessStatus.emailVerificationRequired => const ['/verify-email'],
  AccessStatus.ready => const [
    '/home',
    '/practice',
    '/duel',
    _rankedLobbyLocation,
    '/league',
    _leagueHistoryLocation,
    '/profile',
    _statisticsLocation,
    _practiceHistoryLocation,
    _duelHistoryLocation,
    _settingsLocation,
    _editProfileLocation,
    _notificationsLocation,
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

const _rankedLobbyLocation = '/duel?mode=ranked';
const _queueLocation = '/duel/queue';
const _leagueHistoryLocation = '/league/history';
const _statisticsLocation = '/profile/statistics';
const _practiceHistoryLocation = '/profile/practice-history';
const _duelHistoryLocation = '/profile/duel-history';
const _settingsLocation = '/profile/settings';
const _editProfileLocation = '/profile/edit';
const _notificationsLocation = '/notifications';

/// What a page opened from a notification points at. Nothing else that a
/// location carries as its extra is ever used.
const _titlesFocus = 'titles';
const _badgesFocus = 'badges';
const _expiredInviteNotice = 'expired-invite';
final _weekFocus = RegExp(r'^\d{4}-\d{2}-\d{2}$');

String _practiceLocation(String courseId) =>
    '/practice?courseId=${Uri.encodeQueryComponent(courseId)}';

String _sessionLocation(String sessionId) => '/practice/session/$sessionId';

String _resultLocation(String sessionId) =>
    '${_sessionLocation(sessionId)}/result';

String _reviewLocation(String sessionId, int questionIndex) =>
    '${_sessionLocation(sessionId)}/review/$questionIndex';

String _announcementLocation(String notificationId) =>
    '$_notificationsLocation/$notificationId';

final _announcementPage = RegExp('^$_notificationsLocation/([0-9a-f]{64})\$');

String _duelLocation(String duelId) => '/duel/$duelId';

String _duelResultLocation(String duelId) => '${_duelLocation(duelId)}/result';

/// The pages of one practice session or duel, named by a UUID v4, and of the
/// own search for an opponent. Whose it is, only the server says. During maintenance only these pages stay
/// reachable, so running work can be finished (PDD-11 11.6).
final _workPages = RegExp(
  '^(?:/practice/session/$_uuid(?:/result|/review/[0-9])?'
  '|$_queueLocation'
  '|/duel/$_uuid(?:/play|/wait|/result|/review/[0-4])?)\$',
);

const _uuid =
    '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';

bool _allowsRunningWork(AccessStatus status) =>
    status == AccessStatus.ready || status == AccessStatus.maintenance;

/// The replacement of a location outside the fixed list, or null when it is
/// allowed. A preselected course must be one of the loaded overview.
String? _redirectReady(Uri uri, HomeOverview? overview) {
  final location = uri.toString();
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
      final location = state.uri.toString();
      if (allowed.contains(location) ||
          (_allowsRunningWork(access.status) &&
              _workPages.hasMatch(location))) {
        return null;
      }
      if (access.status == AccessStatus.ready) {
        // Only an announcement of the loaded own list has a page.
        if (_announcementPage.firstMatch(location) case final match?) {
          final list = ref.read(notificationControllerProvider);
          final now = ref.read(notificationClockProvider)();
          return list.uid == access.session?.uid &&
                  list.announcementAt(match[1]!, now) != null
              ? null
              : _notificationsLocation;
        }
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
            (state) => _DuelLobbySurface(
              notice: state.extra == _expiredInviteNotice
                  ? 'Bu davetin süresi doldu.'
                  : null,
              mode: state.uri.queryParameters['mode'] == 'ranked'
                  ? DuelType.ranked
                  : DuelType.friendly,
            ),
          ),
          _tab('/league', 'ui-league-001', (_) => const _LeagueSurface()),
          _tab('/profile', 'ui-profile-001', (state) {
            return _ProfileSurface(
              focus: switch (state.extra) {
                _titlesFocus => ProfileSection.titles,
                _badgesFocus => ProfileSection.badges,
                _ => null,
              },
            );
          }),
        ],
      ),
      GoRoute(
        path: _notificationsLocation,
        name: 'ui-notif-001',
        builder: (context, state) => _ReadyOnly(
          builder: (context, uid) => NotificationsPage(
            key: ValueKey(uid),
            uid: uid,
            onBack: () => context.go('/home'),
            onOpen: (notification, target) =>
                _openTarget(context, notification, target),
          ),
        ),
      ),
      GoRoute(
        path: _announcementLocation(':id'),
        name: 'ui-notif-002',
        builder: (context, state) => _ReadyOnly(
          builder: (context, uid) => AnnouncementPage(
            key: ValueKey((uid, state.pathParameters['id'])),
            uid: uid,
            notificationId: state.pathParameters['id']!,
            onBack: () => context.go(_notificationsLocation),
          ),
        ),
      ),
      GoRoute(
        path: _leagueHistoryLocation,
        name: 'ui-league-002',
        builder: (context, state) => _LeagueHistorySurface(
          focusedSeasonId: switch (state.extra) {
            final String week when _weekFocus.hasMatch(week) => week,
            _ => null,
          },
        ),
      ),
      _profilePage(_statisticsLocation, 'ui-profile-002', (context, _, uid, _) {
        return StatisticsPage(
          uid: uid,
          onBack: () => context.go('/profile'),
          onOpenLeague: () => context.go('/league'),
        );
      }),
      _profilePage(_practiceHistoryLocation, 'ui-profile-003', (
        context,
        ref,
        uid,
        _,
      ) {
        return PracticeHistoryPage(
          key: ValueKey(uid),
          uid: uid,
          courseNameOf: _courseNames(ref, uid),
          onBack: () => context.go('/profile'),
          onOpenResult: (sessionId) => context.go(
            _resultLocation(sessionId),
            extra: _practiceHistoryLocation,
          ),
          onPractice: () => context.go('/practice'),
          onAccessLost: () => _recheck(ref),
        );
      }),
      _profilePage(_duelHistoryLocation, 'ui-profile-004', (
        context,
        ref,
        uid,
        _,
      ) {
        return DuelHistoryPage(
          key: ValueKey(uid),
          uid: uid,
          courseNameOf: _courseNames(ref, uid),
          onBack: () => context.go('/profile'),
          onOpenResult: (duelId) => context.go(
            _duelResultLocation(duelId),
            extra: _duelHistoryLocation,
          ),
          onOpenLobby: () => context.go('/duel'),
          onAccessLost: () => _recheck(ref),
        );
      }),
      _profilePage(_settingsLocation, 'ui-profile-005', (context, ref, uid, _) {
        return SettingsPage(
          uid: uid,
          signOut: _signOutButton(ref),
          onBack: () => context.go('/profile'),
          onEdit: () =>
              context.go(_editProfileLocation, extra: _settingsLocation),
        );
      }),
      _profilePage(_editProfileLocation, 'ui-profile-006', (
        context,
        _,
        uid,
        state,
      ) {
        final origin = state.extra == _settingsLocation
            ? _settingsLocation
            : '/profile';
        return EditProfilePage(
          key: ValueKey(uid),
          uid: uid,
          onBack: () => context.go(origin),
        );
      }),
      _practicePage('', 'ui-practice-002', (context, ref, key, work, _) {
        return PracticeSessionPage(
          key: ValueKey(key),
          sessionKey: key,
          courseNameOf: work.courseNameOf,
          backLabel: work.homeLabel,
          onBack: () => context.go(work.homeLocation),
          onFinished: () => work.go(context, _resultLocation(key.sessionId)),
          onAccessLost: () => _recheck(ref),
        );
      }),
      _practicePage('/result', 'ui-practice-003', (context, ref, key, work, _) {
        return PracticeResultPage(
          key: ValueKey(key),
          sessionKey: key,
          courseNameOf: work.courseNameOf,
          backLabel: work.homeLabel,
          onHome: () => context.go(work.homeLocation),
          onNewSession: work.isMaintenance
              ? null
              : () => context.go('/practice'),
          onOpenAnswer: (questionIndex) =>
              work.go(context, _reviewLocation(key.sessionId, questionIndex)),
          onStillActive: () =>
              work.go(context, _sessionLocation(key.sessionId)),
          onAccessLost: () => _recheck(ref),
        );
      }),
      _practicePage('/review/:questionIndex', 'ui-practice-004', (
        context,
        ref,
        key,
        work,
        state,
      ) {
        return PracticeReviewPage(
          key: ValueKey(key),
          sessionKey: key,
          questionIndex: int.parse(state.pathParameters['questionIndex']!),
          courseNameOf: work.courseNameOf,
          onBack: () => work.go(context, _resultLocation(key.sessionId)),
          onStillActive: () =>
              work.go(context, _sessionLocation(key.sessionId)),
          onAccessLost: () => _recheck(ref),
        );
      }),
      // Before the page of one duel, whose path also fits this location.
      GoRoute(
        path: _queueLocation,
        name: 'ui-duel-003',
        builder: (context, state) => _WorkOnly(
          builder: (context, ref, uid, work) => RankedQueuePage(
            key: ValueKey(uid),
            uid: uid,
            courseNameOf: work.courseNameOf,
            backLabel: work.lobbyLabel,
            onBack: () => context.go(work.lobbyLocation),
            onOpenDuel: (duelId) => context.go(_duelLocation(duelId)),
            onAccessLost: () => _recheck(ref),
          ),
        ),
      ),
      _duelPage('', 'ui-duel-002', (context, ref, key, work, _) {
        return DuelDetailPage(
          key: ValueKey(key),
          duelKey: key,
          courseNameOf: work.courseNameOf,
          isMaintenance: work.isMaintenance,
          onBack: () => context.go(work.lobbyLocation),
          onPlay: () => work.go(context, '${_duelLocation(key.duelId)}/play'),
          onWait: () => work.go(context, '${_duelLocation(key.duelId)}/wait'),
          onFinished: () => work.go(context, _duelResultLocation(key.duelId)),
          onAccessLost: () => _recheck(ref),
        );
      }),
      _duelPage('/play', 'ui-duel-004', (context, ref, key, work, _) {
        return DuelPlayPage(
          key: ValueKey(key),
          duelKey: key,
          courseNameOf: work.courseNameOf,
          onBack: () => context.go(work.lobbyLocation),
          onExit: (exit) => work.go(context, switch (exit) {
            DuelPlayExit.detail => _duelLocation(key.duelId),
            DuelPlayExit.wait => '${_duelLocation(key.duelId)}/wait',
            DuelPlayExit.result => _duelResultLocation(key.duelId),
          }),
          onAccessLost: () => _recheck(ref),
        );
      }),
      _duelPage('/wait', 'ui-duel-005', (context, ref, key, work, _) {
        return DuelWaitPage(
          key: ValueKey(key),
          duelKey: key,
          backLabel: work.lobbyLabel,
          onBack: () => context.go(work.lobbyLocation),
          onNotCompleted: () => work.go(context, _duelLocation(key.duelId)),
          onFinished: () => work.go(context, _duelResultLocation(key.duelId)),
          onAccessLost: () => _recheck(ref),
        );
      }),
      _duelPage('/result', 'ui-duel-006', (context, ref, key, work, _) {
        return DuelResultPage(
          key: ValueKey(key),
          duelKey: key,
          courseNameOf: work.courseNameOf,
          backLabel: work.lobbyLabel,
          onBack: () => context.go(work.lobbyLocation),
          onOpenLeague: work.isMaintenance ? null : () => context.go('/league'),
          onOpenAnswer: (questionIndex) => work.go(
            context,
            '${_duelLocation(key.duelId)}/review/$questionIndex',
          ),
          onNotReady: () => work.go(context, _duelLocation(key.duelId)),
          onAccessLost: () => _recheck(ref),
        );
      }),
      _duelPage('/review/:questionIndex', 'ui-duel-007', (
        context,
        ref,
        key,
        work,
        state,
      ) {
        return DuelReviewPage(
          key: ValueKey(key),
          duelKey: key,
          questionIndex: int.parse(state.pathParameters['questionIndex']!),
          courseNameOf: work.courseNameOf,
          onBack: () => work.go(context, _duelResultLocation(key.duelId)),
          onNotReady: () => work.go(context, _duelLocation(key.duelId)),
          onAccessLost: () => _recheck(ref),
        );
      }),
    ],
  );
  // Replaces the whole stack, so no page of the old decision stays below.
  // Only running work survives the start and the end of maintenance.
  ref.listen(
    authControllerProvider.select(
      (state) => (status: state.status, uid: state.session?.uid),
    ),
    (previous, access) {
      final keepsWork =
          previous != null &&
          previous.uid == access.uid &&
          _allowsRunningWork(previous.status) &&
          _allowsRunningWork(access.status) &&
          _workPages.hasMatch(router.state.uri.toString());
      if (previous?.status != access.status && !keepsWork) {
        router.go(_allowedLocations(access.status).first);
      }
    },
  );
  // The private summary lives only as long as this account's access.
  ref.listen(authControllerProvider.select(_workUid), (_, _) {
    ref.read(homeControllerProvider.notifier).clear();
    ref.read(leagueControllerProvider.notifier).clear();
    ref.read(profileControllerProvider.notifier).clear();
    ref.read(notificationControllerProvider.notifier).clear();
  });
  // Home shows the count that the server gave with the last change.
  ref.listen(
    notificationControllerProvider.select(
      (state) => (state.uid, state.page?.unreadCount),
    ),
    (_, next) {
      if (next case (final uid?, final unreadCount?)) {
        ref
            .read(homeControllerProvider.notifier)
            .applyUnreadCount(uid, unreadCount);
      }
    },
  );
  // Home only reads. When the server says there that this week's membership
  // is missing, it is asked for once, and a new one refreshes Home.
  ref.listen(homeControllerProvider, (previous, home) {
    final uid = _readyUid(ref.read(authControllerProvider));
    final hasLoaded = (previous?.isLoading ?? false) && !home.isLoading;
    if (hasLoaded &&
        home.failure == null &&
        uid != null &&
        home.uid == uid &&
        _isMembershipMissing(home)) {
      unawaited(ref.read(leagueControllerProvider.notifier).enroll(uid));
    }
  });
  ref.listen(
    leagueControllerProvider.select(
      (league) => league.overview?.standing == null
          ? null
          : (league.uid, league.overview!.season.seasonId),
    ),
    (_, membership) {
      final home = ref.read(homeControllerProvider);
      if (membership != null &&
          membership.$1 == home.uid &&
          _isMembershipMissing(home)) {
        unawaited(ref.read(homeControllerProvider.notifier).refresh());
      }
    },
  );
  // A refusal by the server is judged again at the one central place.
  void recheck(bool? _, bool isAccessLost) {
    if (isAccessLost) {
      unawaited(ref.read(authControllerProvider.notifier).recheck());
    }
  }

  ref
    ..listen(
      homeControllerProvider.select((state) => state.isAccessLost),
      recheck,
    )
    ..listen(
      profileControllerProvider.select((state) => state.isAccessLost),
      recheck,
    )
    ..listen(
      notificationControllerProvider.select((state) => state.isAccessLost),
      recheck,
    );
  ref.onDispose(router.dispose);
  return router;
});

bool _isMembershipMissing(HomeState home) =>
    home.overview?.leagueCard.state == LeagueCardState.pendingMembership;

/// Opens the fixed page of a target that the server has just allowed. That
/// page asks for its own access again.
void _openTarget(
  BuildContext context,
  AppNotification notification,
  NotificationTarget target,
) {
  switch (target) {
    case DuelTarget(:final duelId):
      context.go(
        notification.kind == NotificationKind.duelResult
            ? _duelResultLocation(duelId)
            : _duelLocation(duelId),
        extra: _notificationsLocation,
      );
    case ExpiredInviteTarget():
      context.go('/duel', extra: _expiredInviteNotice);
    case LeagueWeekTarget(:final seasonId):
      context.go(_leagueHistoryLocation, extra: seasonId);
    case TitlesTarget():
      context.go('/profile', extra: _titlesFocus);
    case BadgesTarget():
      context.go('/profile', extra: _badgesFocus);
    case AnnouncementTarget():
      context.go(_announcementLocation(notification.notificationId));
    case UnavailableTarget():
      break;
  }
}

/// The launch frame while access is resolved, or the reason it is blocked.
final class _LaunchSurface extends ConsumerWidget {
  const _LaunchSurface();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final status = ref.watch(
      authControllerProvider.select((state) => state.status),
    );
    return AuthBlockedPage.covers(status)
        ? AuthBlockedPage(
            runningWork: switch (ref.watch(
              authControllerProvider.select(_workUid),
            )) {
              final uid? => RunningWorkPanel(
                key: ValueKey(uid),
                uid: uid,
                onOpenPractice: (sessionId) =>
                    context.go(_sessionLocation(sessionId)),
                onOpenDuel: (duelId) => context.go(_duelLocation(duelId)),
                onOpenQueue: () => context.go(_queueLocation),
              ),
              null => null,
            },
          )
        : const LaunchPage();
  }
}

/// The account that may see protected pages now, or null.
String? _readyUid(AuthState state) =>
    state.status == AccessStatus.ready ? state.session?.uid : null;

/// The account whose running work may be shown, or null.
String? _workUid(AuthState state) =>
    _allowsRunningWork(state.status) ? state.session?.uid : null;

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
      onOpenNotifications: () => context.go(_notificationsLocation),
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
  Widget build(BuildContext context, WidgetRef ref) => _ReadyOnly(
    builder: (context, uid) => PracticeSetupPage(
      uid: uid,
      courseId: courseId,
      onBack: () => context.go('/home'),
      onOpenSession: (sessionId) => context.go(_sessionLocation(sessionId)),
      onAccessLost: () => _recheck(ref),
    ),
  );
}

final class _DuelLobbySurface extends ConsumerWidget {
  const _DuelLobbySurface({required this.mode, required this.notice});

  final DuelType mode;
  final String? notice;

  @override
  Widget build(BuildContext context, WidgetRef ref) => _ReadyOnly(
    builder: (context, uid) => DuelLobbyPage(
      key: ValueKey(uid),
      uid: uid,
      initialMode: mode,
      notice: notice,
      onOpenDuel: (duelId) => context.go(_duelLocation(duelId)),
      onOpenQueue: () => context.go(_queueLocation),
      onOpenResult: (duelId) => context.go(_duelResultLocation(duelId)),
      onMembershipPending: () =>
          unawaited(ref.read(leagueControllerProvider.notifier).enroll(uid)),
      onAccessLost: () => _recheck(ref),
    ),
  );
}

final class _LeagueSurface extends ConsumerWidget {
  const _LeagueSurface();

  @override
  Widget build(BuildContext context, WidgetRef ref) => _ReadyOnly(
    builder: (context, uid) => LeaguePage(
      key: ValueKey(uid),
      uid: uid,
      onFindOpponent: () => context.go(_rankedLobbyLocation),
      onOpenHistory: () => context.go(_leagueHistoryLocation),
      onAccessLost: () => _recheck(ref),
    ),
  );
}

final class _LeagueHistorySurface extends ConsumerWidget {
  const _LeagueHistorySurface({required this.focusedSeasonId});

  /// The week that a notification has led to, or null.
  final String? focusedSeasonId;

  @override
  Widget build(BuildContext context, WidgetRef ref) => _ReadyOnly(
    builder: (context, uid) => LeagueHistoryPage(
      key: ValueKey(uid),
      uid: uid,
      focusedSeasonId: focusedSeasonId,
      onFocusMissing: () => context.go('/league'),
      onBack: () => context.go(
        focusedSeasonId == null ? '/league' : _notificationsLocation,
      ),
      onAccessLost: () => _recheck(ref),
    ),
  );
}

/// What a page of running work needs from the rest of the app.
final class _WorkScope {
  const _WorkScope({
    required this.isMaintenance,
    required this.courseNameOf,
    required this.history,
  });

  final bool isMaintenance;

  /// The history or the notifications this work was opened from, or null.
  final String? history;

  /// The course names of the overview; a record only carries the ID.
  final String? Function(String courseId) courseNameOf;

  String get homeLocation => isMaintenance ? '/launch' : history ?? '/home';
  String get lobbyLocation => isMaintenance ? '/launch' : history ?? '/duel';
  String get homeLabel => _label('Ana sayfaya dön');
  String get lobbyLabel => _label('Lobiye dön');

  String _label(String usual) => isMaintenance
      ? 'Geri dön'
      : history == null
      ? usual
      : history == _notificationsLocation
      ? 'Bildirimlere dön'
      : 'Geçmişe dön';

  /// Opens another page of the same work, which still leads back there.
  void go(BuildContext context, String location) =>
      context.go(location, extra: history);
}

typedef _WorkBuilder<TKey> = Widget Function(
  BuildContext context,
  WidgetRef ref,
  TKey key,
  _WorkScope work,
  GoRouterState state,
);

GoRoute _practicePage(
  String path,
  String name,
  _WorkBuilder<PracticeSessionKey> builder,
) => GoRoute(
  path: '/practice/session/:id$path',
  name: name,
  builder: (context, state) => _WorkOnly(
    history: _originOf(state, const [_practiceHistoryLocation]),
    builder: (context, ref, uid, work) => builder(
      context,
      ref,
      (uid: uid, sessionId: state.pathParameters['id']!),
      work,
      state,
    ),
  ),
);

GoRoute _duelPage(String path, String name, _WorkBuilder<DuelKey> builder) =>
    GoRoute(
      path: '/duel/:id$path',
      name: name,
      builder: (context, state) => _WorkOnly(
        history: _originOf(state, const [
          _duelHistoryLocation,
          _notificationsLocation,
        ]),
        builder: (context, ref, uid, work) => builder(
          context,
          ref,
          (uid: uid, duelId: state.pathParameters['id']!),
          work,
          state,
        ),
      ),
    );

/// Binds a page of running work to the account that may see it now.
final class _WorkOnly extends ConsumerWidget {
  const _WorkOnly({required this.builder, this.history});

  /// See [_WorkScope.history].
  final String? history;

  final Widget Function(
    BuildContext context,
    WidgetRef ref,
    String uid,
    _WorkScope work,
  )
  builder;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final uid = ref.watch(authControllerProvider.select(_workUid));
    final isMaintenance = ref.watch(
      authControllerProvider.select(
        (state) => state.status == AccessStatus.maintenance,
      ),
    );
    return uid == null
        ? const LaunchPage()
        : builder(
            context,
            ref,
            uid,
            _WorkScope(
              isMaintenance: isMaintenance,
              courseNameOf: _courseNames(ref, uid),
              history: history,
            ),
          );
  }
}

/// A refusal by the server is judged again at the one central place.
void _recheck(WidgetRef ref) =>
    unawaited(ref.read(authControllerProvider.notifier).recheck());

/// The one of [origins] that this page was opened from, or null.
String? _originOf(GoRouterState state, List<String> origins) =>
    origins.where((origin) => origin == state.extra).firstOrNull;

/// The course names of the account's own overviews; a record only carries the
/// ID. The profile also knows archived courses.
String? Function(String courseId) _courseNames(WidgetRef ref, String uid) {
  final profile = ref.watch(
    profileControllerProvider.select(
      (state) => state.uid == uid ? state.overview.value : null,
    ),
  );
  final home = ref.watch(
    homeControllerProvider.select(
      (state) => state.uid == uid ? state.overview : null,
    ),
  );
  return (courseId) =>
      profile?.courseNameOf(courseId) ?? home?.courseById(courseId)?.name;
}

GoRoute _profilePage(
  String path,
  String name,
  Widget Function(
    BuildContext context,
    WidgetRef ref,
    String uid,
    GoRouterState state,
  )
  builder,
) => GoRoute(
  path: path,
  name: name,
  builder: (context, state) => _ReadyOnly(
    builder: (context, uid) => Consumer(
      builder: (context, ref, _) => builder(context, ref, uid, state),
    ),
  ),
);

SignOutButton _signOutButton(WidgetRef ref) {
  final (isBusy, hasFailed) = ref.watch(
    authControllerProvider.select(
      (state) => (
        state.isBusy,
        state.feedback?.task == AuthTask.signOut &&
            state.feedback?.failure != null,
      ),
    ),
  );
  return SignOutButton(
    isBusy: isBusy,
    hasFailed: hasFailed,
    onSignOut: () =>
        unawaited(ref.read(authControllerProvider.notifier).signOut()),
  );
}

final class _ProfileSurface extends ConsumerWidget {
  const _ProfileSurface({required this.focus});

  final ProfileSection? focus;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final signOut = _signOutButton(ref);
    return _ReadyOnly(
      builder: (context, uid) => ProfilePage(
        key: ValueKey(uid),
        uid: uid,
        focus: focus,
        signOut: signOut,
        onOpenSettings: () => context.go(_settingsLocation),
        onEdit: () => context.go(_editProfileLocation, extra: '/profile'),
        onOpenLeague: () => context.go('/league'),
        onOpenStatistics: () => context.go(_statisticsLocation),
        onOpenPracticeHistory: () => context.go(_practiceHistoryLocation),
        onOpenDuelHistory: () => context.go(_duelHistoryLocation),
      ),
    );
  }
}
