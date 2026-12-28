import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/league/domain/entities/league.dart';

/// The league operations of PDD-11 9. None of them names a user, a league or
/// a group; the server only ever answers about the caller.
abstract interface class LeagueRepository {
  Future<Result<LeagueOverview>> ensureMembership(String operationId);

  Future<Result<LeagueOverview>> getOverview();

  Future<Result<LeagueHistory>> getHistory(String? cursor);
}
