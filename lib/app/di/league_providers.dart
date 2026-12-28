import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/auth_providers.dart';
import 'package:karine_app/features/league/data/datasources/league_remote_data_source.dart';
import 'package:karine_app/features/league/data/repositories/league_repository_impl.dart';
import 'package:karine_app/features/league/domain/repositories/league_repository.dart';
import 'package:karine_app/features/league/domain/usecases/league_actions.dart';

final leagueRepositoryProvider = Provider<LeagueRepository>(
  (ref) => LeagueRepositoryImpl(
    LeagueRemoteDataSource(ref.watch(firebaseAppProvider)),
    ref.watch(clientBuildProvider),
  ),
);

final leagueActionsProvider = Provider<LeagueActions>(
  (ref) => LeagueActions(
    ref.watch(leagueRepositoryProvider),
    ref.watch(operationIdProvider),
  ),
);

/// Time that passed on the device, whatever its wall clock says.
final leagueClockProvider = Provider<Duration Function()>(
  (ref) => ref.watch(monotonicClockProvider),
);
