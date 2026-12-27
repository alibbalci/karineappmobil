import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/app/foundation/foundation_status_page.dart';

final appRouterProvider = Provider<GoRouter>((ref) {
  final router = GoRouter(
    initialLocation: '/launch',
    overridePlatformDefaultLocation: true,
    // Fail closed: every other location, query or fragment returns to launch.
    redirect: (context, state) =>
        state.uri.toString() == '/launch' ? null : '/launch',
    routes: [
      GoRoute(
        path: '/launch',
        name: 'ui-auth-001',
        builder: (context, state) => const FoundationStatusPage(),
      ),
    ],
  );
  ref.onDispose(router.dispose);
  return router;
});
