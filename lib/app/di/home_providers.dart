import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/auth_providers.dart';
import 'package:karine_app/features/home/data/datasources/home_remote_data_source.dart';
import 'package:karine_app/features/home/data/repositories/home_repository_impl.dart';
import 'package:karine_app/features/home/domain/repositories/home_repository.dart';
import 'package:karine_app/features/home/domain/usecases/get_home_overview.dart';

final homeRepositoryProvider = Provider<HomeRepository>(
  (ref) => HomeRepositoryImpl(
    HomeRemoteDataSource(ref.watch(firebaseAppProvider)),
    ref.watch(clientBuildProvider),
  ),
);

final getHomeOverviewProvider = Provider<GetHomeOverview>(
  (ref) => GetHomeOverview(ref.watch(homeRepositoryProvider)),
);
