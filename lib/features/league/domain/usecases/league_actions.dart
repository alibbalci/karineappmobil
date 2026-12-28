import 'package:karine_app/core/errors/pending_operation.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/league/domain/entities/league.dart';
import 'package:karine_app/features/league/domain/repositories/league_repository.dart';

/// Reads the own league and asks for the missing membership of this week.
final class LeagueActions {
  LeagueActions(this._repository, String Function() newOperationId)
    : _ensure = PendingOperation(newOperationId);

  final LeagueRepository _repository;
  final PendingOperation<String> _ensure;

  /// The server gives an account at most one membership a week. An answer
  /// without one is certain, so the next try is a new operation.
  Future<Result<LeagueOverview>> ensure(String uid) =>
      _ensure.run(uid, _repository.ensureMembership);

  /// The current overview, with a membership if one can be given now.
  Future<Result<LeagueOverview>> open(String uid) async {
    final result = await _repository.getOverview();
    return switch (result) {
      Success(value: LeagueOverview(standing: null)) => ensure(uid),
      _ => result,
    };
  }
}
