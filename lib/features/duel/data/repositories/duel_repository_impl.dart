import 'package:karine_app/core/config/client_build.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/core/firebase/callable_envelope.dart';
import 'package:karine_app/core/firebase/callable_failure.dart';
import 'package:karine_app/features/duel/data/datasources/duel_remote_data_source.dart';
import 'package:karine_app/features/duel/data/mappers/duel_mapper.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';
import 'package:karine_app/features/duel/domain/entities/duel_state.dart';
import 'package:karine_app/features/duel/domain/entities/ranked_queue.dart';
import 'package:karine_app/features/duel/domain/repositories/duel_repository.dart';

final class DuelRepositoryImpl implements DuelRepository {
  const DuelRepositoryImpl(this._remote, this._client);

  final DuelRemoteDataSource _remote;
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
  Future<Result<DuelLobby>> getLobby(String? incomingCursor) => _call(
    'getDuelLobby',
    {'incomingCursor': incomingCursor},
    (data, _) => parseDuelLobby(data),
  );

  @override
  Future<Result<DuelOpponent>> findOpponent(String username) =>
      _call('findDuelOpponent', {'username': username}, (data, _) {
        final opponent = parseDuelOpponent(data);
        return opponent.username == username
            ? opponent
            : throw const FormatException('another opponent');
      });

  @override
  Future<Result<DuelItem>> createInvitation({
    required String operationId,
    required DuelOpponent opponent,
    required String courseId,
  }) => _call(
    'createDuelInvitation',
    {
      'opponentUserId': opponent.userId,
      'opponentUsername': opponent.username,
      'courseId': courseId,
    },
    (data, _) => parseDuelItem(data),
    operationId: operationId,
  );

  @override
  Future<Result<DuelItem>> respondToInvitation({
    required String operationId,
    required String duelId,
    required bool isAccepted,
  }) => _call(
    'respondToDuelInvitation',
    {'duelId': duelId, 'decision': isAccepted ? 'ACCEPT' : 'REJECT'},
    (data, _) => _ownItem(data, duelId),
    operationId: operationId,
  );

  @override
  Future<Result<DuelItem>> cancelInvitation({
    required String operationId,
    required String duelId,
  }) => _call(
    'cancelDuelInvitation',
    {'duelId': duelId},
    (data, _) => _ownItem(data, duelId),
    operationId: operationId,
  );

  @override
  Future<Result<DuelState>> getState(String duelId) =>
      _state('getDuelState', duelId);

  @override
  Future<Result<DuelState>> openQuestion({
    required String operationId,
    required String duelId,
    required int questionIndex,
  }) => _state(
    'openDuelQuestion',
    duelId,
    payload: {'expectedQuestionIndex': questionIndex},
    operationId: operationId,
  );

  @override
  Future<Result<DuelLock>> submitAnswer({
    required String operationId,
    required String duelId,
    required int questionIndex,
    required DuelQuestion question,
    required OptionKey selected,
  }) => _call(
    'submitDuelAnswer',
    {
      'duelId': duelId,
      'questionIndex': questionIndex,
      'questionId': question.questionId,
      'versionId': question.versionId,
      'selectedOptionKey': selected.letter,
    },
    (data, _) => parseDuelLock(
      data,
      duelId: duelId,
      questionIndex: questionIndex,
      selected: selected,
    ),
    operationId: operationId,
  );

  @override
  Future<Result<DuelState>> syncState({
    required String operationId,
    required String duelId,
  }) => _state('syncDuelState', duelId, operationId: operationId);

  @override
  Future<Result<DuelResult>> getResult(String duelId) => _call(
    'getDuelResult',
    {'duelId': duelId},
    (data, _) => parseDuelResult(data, duelId: duelId),
  );

  @override
  Future<Result<DuelHistoryPage>> getHistory(String? cursor) => _call(
    'getDuelHistory',
    {'cursor': cursor},
    (data, _) => parseDuelHistory(data),
  );

  @override
  Future<Result<List<ReviewedDuelAnswer>>> getReview(String duelId) => _call(
    'getDuelReview',
    {'duelId': duelId},
    (data, _) => parseDuelReview(data, duelId: duelId),
  );

  @override
  Future<Result<RankedQueue>> joinQueue({
    required String operationId,
    required String courseId,
  }) => _call(
    'joinRankedQueue',
    {'courseId': courseId},
    (data, _) => parseRankedQueue(data),
    operationId: operationId,
  );

  @override
  Future<Result<RankedQueue>> getQueue() => _call(
    'getRankedQueueStatus',
    const {},
    (data, _) => parseRankedQueue(data),
  );

  @override
  Future<Result<RankedQueue>> leaveQueue({
    required String operationId,
    required String requestId,
  }) => _call('cancelRankedQueue', {'requestId': requestId}, (data, _) {
    final queue = parseRankedQueue(data);
    return queue.request?.requestId == requestId
        ? queue
        : throw const FormatException('another request');
  }, operationId: operationId);

  Future<Result<DuelState>> _state(
    String name,
    String duelId, {
    Map<String, Object?> payload = const {},
    String? operationId,
  }) => _call(
    name,
    {'duelId': duelId, ...payload},
    (data, serverTime) =>
        parseDuelState(data, duelId: duelId, serverTime: serverTime),
    operationId: operationId,
  );

  static DuelItem _ownItem(Map<String, Object?> data, String duelId) {
    final item = parseDuelItem(data);
    return item.duelId == duelId
        ? item
        : throw const FormatException('another duel');
  }
}
