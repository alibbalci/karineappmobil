import 'package:karine_app/core/config/client_build.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/core/firebase/callable_envelope.dart';
import 'package:karine_app/core/firebase/callable_failure.dart';
import 'package:karine_app/features/league/data/datasources/league_remote_data_source.dart';
import 'package:karine_app/features/league/data/mappers/league_mapper.dart';
import 'package:karine_app/features/league/domain/entities/league.dart';
import 'package:karine_app/features/league/domain/repositories/league_repository.dart';

final class LeagueRepositoryImpl implements LeagueRepository {
  const LeagueRepositoryImpl(this._remote, this._client);

  final LeagueRemoteDataSource _remote;
  final ClientBuild _client;

  Future<Result<T>> _call<T>(
    String name,
    Map<String, Object?> payload,
    T Function(Map<String, Object?> data, DateTime serverTime) parse, {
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
      final (:data, :serverTime) = parseTimedCallableData(
        response,
        operationId: operationId,
      );
      return Success(parse(data, serverTime));
    } on Exception catch (error) {
      return Failure(mapCallException(error, operationId: operationId));
    }
  }

  @override
  Future<Result<LeagueOverview>> ensureMembership(String operationId) => _call(
    'ensureLeagueMembership',
    const {},
    (data, serverTime) => parseLeagueOverview(data, serverTime: serverTime),
    operationId: operationId,
  );

  @override
  Future<Result<LeagueOverview>> getOverview() => _call(
    'getLeagueOverview',
    const {},
    (data, serverTime) => parseLeagueOverview(data, serverTime: serverTime),
  );

  @override
  Future<Result<LeagueHistory>> getHistory(String? cursor) => _call(
    'getLeagueHistory',
    {'cursor': cursor},
    (data, _) => parseLeagueHistory(data),
  );
}
