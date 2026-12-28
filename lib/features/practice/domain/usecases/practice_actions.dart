import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/practice/domain/entities/practice_session.dart';
import 'package:karine_app/features/practice/domain/repositories/practice_repository.dart';
import 'package:karine_app/features/practice/domain/usecases/pending_operation.dart';

final class StartPracticeSession {
  StartPracticeSession(this._repository, String Function() newOperationId)
    : _operation = PendingOperation(newOperationId);

  final PracticeRepository _repository;
  final PendingOperation<
    ({String uid, String courseId, String? topicId, int requestedCount})
  >
  _operation;

  Future<Result<PracticeSession>> call({
    required String uid,
    required String courseId,
    required String? topicId,
    required int requestedCount,
  }) => _operation.run(
    (
      uid: uid,
      courseId: courseId,
      topicId: topicId,
      requestedCount: requestedCount,
    ),
    (operationId) => _repository.startSession(
      operationId: operationId,
      courseId: courseId,
      topicId: topicId,
      requestedCount: requestedCount,
    ),
  );

  /// Without this, a later start could return a session that has ended.
  void forget() => _operation.forget();
}

final class SubmitPracticeAnswer {
  SubmitPracticeAnswer(this._repository, String Function() newOperationId)
    : _operation = PendingOperation(newOperationId);

  final PracticeRepository _repository;
  final PendingOperation<
    ({String sessionId, int questionIndex, OptionKey? selected})
  >
  _operation;

  Future<Result<SubmittedAnswer>> call({
    required String sessionId,
    required int questionIndex,
    required PracticeQuestion question,
    required OptionKey? selected,
  }) => _operation.run(
    (sessionId: sessionId, questionIndex: questionIndex, selected: selected),
    (operationId) => _repository.submitAnswer(
      operationId: operationId,
      sessionId: sessionId,
      questionIndex: questionIndex,
      question: question,
      selected: selected,
    ),
  );
}

final class AdvancePracticeQuestion {
  AdvancePracticeQuestion(this._repository, String Function() newOperationId)
    : _operation = PendingOperation(newOperationId);

  final PracticeRepository _repository;
  final PendingOperation<({String sessionId, int fromQuestionIndex})>
  _operation;

  Future<Result<PracticeSession>> call({
    required String sessionId,
    required int fromQuestionIndex,
  }) => _operation.run(
    (sessionId: sessionId, fromQuestionIndex: fromQuestionIndex),
    (operationId) => _repository.advance(
      operationId: operationId,
      sessionId: sessionId,
      fromQuestionIndex: fromQuestionIndex,
    ),
  );
}

final class AbandonPracticeSession {
  AbandonPracticeSession(this._repository, String Function() newOperationId)
    : _operation = PendingOperation(newOperationId);

  final PracticeRepository _repository;
  final PendingOperation<String> _operation;

  Future<Result<PracticeSession>> call(String sessionId) => _operation.run(
    sessionId,
    (operationId) =>
        _repository.abandon(operationId: operationId, sessionId: sessionId),
  );
}
