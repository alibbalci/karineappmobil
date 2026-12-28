import 'package:karine_app/core/config/client_build.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/core/firebase/callable_envelope.dart';
import 'package:karine_app/core/firebase/callable_failure.dart';
import 'package:karine_app/features/profile/data/datasources/profile_remote_data_source.dart';
import 'package:karine_app/features/profile/data/mappers/profile_mapper.dart';
import 'package:karine_app/features/profile/domain/entities/achievements.dart';
import 'package:karine_app/features/profile/domain/entities/profile_overview.dart';
import 'package:karine_app/features/profile/domain/repositories/profile_repository.dart';

final class ProfileRepositoryImpl implements ProfileRepository {
  const ProfileRepositoryImpl(this._remote, this._client);

  final ProfileRemoteDataSource _remote;
  final ClientBuild _client;

  Future<Result<T>> _call<T>(
    String name,
    Map<String, Object?> payload,
    T Function(Map<String, Object?> data) parse, {
    String? operationId,
  }) async {
    try {
      final response = await _remote.call(
        name,
        callableRequest(
          operationId: operationId,
          client: _client,
          payload: payload,
        ),
      );
      return Success(
        parse(parseCallableData(response, operationId: operationId)),
      );
    } on Exception catch (error) {
      return Failure(mapCallException(error, operationId: operationId));
    }
  }

  @override
  Future<Result<ProfileOverview>> getOverview() =>
      _call('getMyProfileOverview', const {}, parseProfileOverview);

  @override
  Future<Result<Achievements>> getAchievements() =>
      _call('getAchievementOverview', const {}, parseAchievements);

  @override
  Future<Result<ProfileName>> updateName({
    required String operationId,
    required ProfileName name,
  }) => _call(
    'updateMyProfile',
    {'firstName': name.firstName, 'lastName': name.lastName},
    parseProfileName,
    operationId: operationId,
  );
}
