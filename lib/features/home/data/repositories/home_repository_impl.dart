import 'package:karine_app/core/config/client_build.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/core/firebase/callable_envelope.dart';
import 'package:karine_app/features/home/data/datasources/home_remote_data_source.dart';
import 'package:karine_app/features/home/data/mappers/home_failure_mapper.dart';
import 'package:karine_app/features/home/data/mappers/home_mapper.dart';
import 'package:karine_app/features/home/data/models/home_overview_dto.dart';
import 'package:karine_app/features/home/domain/entities/home_overview.dart';
import 'package:karine_app/features/home/domain/repositories/home_repository.dart';

final class HomeRepositoryImpl implements HomeRepository {
  const HomeRepositoryImpl(this._remote, this._client);

  final HomeRemoteDataSource _remote;
  final ClientBuild _client;

  @override
  Future<Result<HomeOverview>> getHomeOverview() async {
    try {
      final response = await _remote.getHomeOverview(
        callableRequest(operationId: null, client: _client, payload: const {}),
      );
      final data = parseCallableData(response, operationId: null);
      return Success(homeOverviewToDomain(HomeOverviewDto.fromJson(data)));
    } on Exception catch (error) {
      return Failure(mapHomeFailure(error));
    }
  }
}
