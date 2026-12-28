import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';
import 'package:karine_app/features/duel/domain/entities/duel_state.dart';
import 'package:karine_app/features/duel/domain/entities/ranked_queue.dart';

/// The duel operations of PDD-11 7 and 8.
abstract interface class DuelRepository {
  Future<Result<DuelLobby>> getLobby(String? incomingCursor);

  Future<Result<DuelOpponent>> findOpponent(String username);

  Future<Result<DuelItem>> createInvitation({
    required String operationId,
    required DuelOpponent opponent,
    required String courseId,
  });

  Future<Result<DuelItem>> respondToInvitation({
    required String operationId,
    required String duelId,
    required bool isAccepted,
  });

  Future<Result<DuelItem>> cancelInvitation({
    required String operationId,
    required String duelId,
  });

  Future<Result<DuelState>> getState(String duelId);

  Future<Result<DuelState>> openQuestion({
    required String operationId,
    required String duelId,
    required int questionIndex,
  });

  Future<Result<DuelLock>> submitAnswer({
    required String operationId,
    required String duelId,
    required int questionIndex,
    required DuelQuestion question,
    required OptionKey selected,
  });

  Future<Result<DuelState>> syncState({
    required String operationId,
    required String duelId,
  });

  Future<Result<DuelResult>> getResult(String duelId);

  Future<Result<DuelHistoryPage>> getHistory(String? cursor);

  Future<Result<List<ReviewedDuelAnswer>>> getReview(String duelId);

  Future<Result<RankedQueue>> joinQueue({
    required String operationId,
    required String courseId,
  });

  Future<Result<RankedQueue>> getQueue();

  Future<Result<RankedQueue>> leaveQueue({
    required String operationId,
    required String requestId,
  });
}
