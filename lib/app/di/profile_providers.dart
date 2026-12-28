import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/auth_providers.dart';
import 'package:karine_app/features/profile/data/datasources/profile_remote_data_source.dart';
import 'package:karine_app/features/profile/data/repositories/profile_repository_impl.dart';
import 'package:karine_app/features/profile/domain/repositories/profile_repository.dart';
import 'package:karine_app/features/profile/domain/usecases/update_profile_name.dart';

final profileRepositoryProvider = Provider<ProfileRepository>(
  (ref) => ProfileRepositoryImpl(
    ProfileRemoteDataSource(ref.watch(firebaseAppProvider)),
    ref.watch(clientBuildProvider),
  ),
);

final updateProfileNameProvider = Provider<UpdateProfileName>(
  (ref) => UpdateProfileName(
    ref.watch(profileRepositoryProvider),
    ref.watch(operationIdProvider),
  ),
);
