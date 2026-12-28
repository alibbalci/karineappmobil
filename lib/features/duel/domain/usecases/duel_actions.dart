import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/pending_operation.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_state.dart';
import 'package:karine_app/features/duel/domain/entities/ranked_queue.dart';
import 'package:karine_app/features/duel/domain/repositories/duel_repository.dart';

final _username = RegExp(r'^[a-z0-9_]{3,20}$');

/// Whether [value] can be the exact name of an account (PDD-06 3.1).
bool isDuelUsername(String value) => _username.hasMatch(value);

/// Every change of a duel. A repeated request keeps its operation ID until
/// the server's answer is certain.
final class DuelActions {
  DuelActions(this._repository, String Function() newOperationId)
    : _create = PendingOperation(newOperationId),
      _respond = PendingOperation(newOperationId),
      _cancel = PendingOperation(newOperationId),
      _open = PendingOperation(newOperationId),
      _submit = PendingOperation(newOperationId),
      _sync = PendingOperation(newOperationId),
      _join = PendingOperation(newOperationId),
      _leave = PendingOperation(newOperationId);

  final DuelRepository _repository;
  final PendingOperation<({String uid, String opponentId, String courseId})>
  _create;
  final PendingOperation<({String duelId, bool isAccepted})> _respond;
  final PendingOperation<String> _cancel;
  final PendingOperation<({String duelId, int questionIndex})> _open;
  final PendingOperation<
    ({String duelId, int questionIndex, OptionKey selected})
  >
  _submit;
  final PendingOperation<String> _sync;
  final PendingOperation<({String uid, String courseId})> _join;
  final PendingOperation<String> _leave;

  Future<Result<DuelItem>> invite({
    required String uid,
    required DuelOpponent opponent,
    required String courseId,
  }) => _create.run(
    (uid: uid, opponentId: opponent.userId, courseId: courseId),
    (operationId) => _repository.createInvitation(
      operationId: operationId,
      opponent: opponent,
      courseId: courseId,
    ),
  );

  Future<Result<DuelItem>> respond(String duelId, {required bool isAccepted}) =>
      _respond.run(
        (duelId: duelId, isAccepted: isAccepted),
        (operationId) => _repository.respondToInvitation(
          operationId: operationId,
          duelId: duelId,
          isAccepted: isAccepted,
        ),
      );

  Future<Result<DuelItem>> withdraw(String duelId) => _cancel.run(
    duelId,
    (operationId) =>
        _repository.cancelInvitation(operationId: operationId, duelId: duelId),
  );

  Future<Result<DuelState>> open(String duelId, int questionIndex) => _open.run(
    (duelId: duelId, questionIndex: questionIndex),
    (operationId) => _repository.openQuestion(
      operationId: operationId,
      duelId: duelId,
      questionIndex: questionIndex,
    ),
  );

  Future<Result<DuelLock>> submit(
    String duelId, {
    required int questionIndex,
    required DuelQuestion question,
    required OptionKey selected,
  }) => _submit.run(
    (duelId: duelId, questionIndex: questionIndex, selected: selected),
    (operationId) => _repository.submitAnswer(
      operationId: operationId,
      duelId: duelId,
      questionIndex: questionIndex,
      question: question,
      selected: selected,
    ),
  );

  /// The current state. When time has run out or the duel cannot go on, the
  /// server is asked to record that first (PDD-11 8.5).
  Future<Result<DuelState>> refresh(String duelId) async {
    final result = await _repository.getState(duelId);
    final needsSync = switch (result) {
      Success(:final value) => value.isOverdue,
      Failure(:final error) => error.code == AppErrorCode.contentWithdrawn,
    };
    return needsSync ? sync(duelId) : result;
  }

  Future<Result<DuelState>> sync(String duelId) => _sync.run(
    duelId,
    (operationId) =>
        _repository.syncState(operationId: operationId, duelId: duelId),
  );

  Future<Result<RankedQueue>> joinQueue({
    required String uid,
    required String courseId,
  }) => _join.run(
    (uid: uid, courseId: courseId),
    (operationId) =>
        _repository.joinQueue(operationId: operationId, courseId: courseId),
  );

  Future<Result<RankedQueue>> leaveQueue(String requestId) => _leave.run(
    requestId,
    (operationId) =>
        _repository.leaveQueue(operationId: operationId, requestId: requestId),
  );
}
