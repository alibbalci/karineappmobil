import 'package:karine_app/core/config/client_build.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/core/firebase/callable_envelope.dart';
import 'package:karine_app/features/practice/data/datasources/practice_remote_data_source.dart';
import 'package:karine_app/features/practice/data/mappers/practice_failure_mapper.dart';
import 'package:karine_app/features/practice/data/mappers/practice_mapper.dart';
import 'package:karine_app/features/practice/domain/entities/practice_catalog.dart';
import 'package:karine_app/features/practice/domain/entities/practice_review.dart';
import 'package:karine_app/features/practice/domain/entities/practice_session.dart';
import 'package:karine_app/features/practice/domain/repositories/practice_repository.dart';

final class PracticeRepositoryImpl implements PracticeRepository {
  const PracticeRepositoryImpl(this._remote, this._client);

  final PracticeRemoteDataSource _remote;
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
      return Failure(mapPracticeFailure(error, operationId: operationId));
    }
  }

  @override
  Future<Result<CourseCatalog>> getCourses() =>
      _call('getPracticeCatalog', {'courseId': null}, parseCourseCatalog);

  @override
  Future<Result<TopicCatalog>> getTopics(String courseId) => _call(
    'getPracticeCatalog',
    {'courseId': courseId},
    (data) => parseTopicCatalog(data, courseId: courseId),
  );

  @override
  Future<Result<PracticeSession>> startSession({
    required String operationId,
    required String courseId,
    required String? topicId,
    required int requestedCount,
  }) => _call(
    'startPracticeSession',
    {
      'courseId': courseId,
      'topicId': topicId,
      'requestedCount': requestedCount,
    },
    parsePracticeSession,
    operationId: operationId,
  );

  @override
  Future<Result<PracticeSession>> getSession(String sessionId) => _call(
    'getPracticeSession',
    {'sessionId': sessionId},
    (data) => _ownSession(data, sessionId),
  );

  @override
  Future<Result<SubmittedAnswer>> submitAnswer({
    required String operationId,
    required String sessionId,
    required int questionIndex,
    required PracticeQuestion question,
    required OptionKey? selected,
  }) => _call(
    'submitPracticeAnswer',
    {
      'sessionId': sessionId,
      'questionIndex': questionIndex,
      'questionId': question.questionId,
      'versionId': question.versionId,
      'selectedOptionKey': selected?.letter,
    },
    (data) => parseSubmittedAnswer(
      data,
      sessionId: sessionId,
      questionIndex: questionIndex,
      selected: selected,
    ),
    operationId: operationId,
  );

  @override
  Future<Result<PracticeSession>> advance({
    required String operationId,
    required String sessionId,
    required int fromQuestionIndex,
  }) => _call(
    'advancePracticeQuestion',
    {'sessionId': sessionId, 'fromQuestionIndex': fromQuestionIndex},
    (data) => _ownSession(data, sessionId),
    operationId: operationId,
  );

  @override
  Future<Result<PracticeSession>> abandon({
    required String operationId,
    required String sessionId,
  }) => _call(
    'abandonPracticeSession',
    {'sessionId': sessionId},
    (data) => _ownSession(data, sessionId),
    operationId: operationId,
  );

  @override
  Future<Result<PracticeHistoryPage>> getHistory(String? cursor) =>
      _call('getPracticeHistory', {'cursor': cursor}, parsePracticeHistory);

  @override
  Future<Result<PracticeReview>> getReview(String sessionId) => _call(
    'getPracticeReview',
    {'sessionId': sessionId},
    (data) => parsePracticeReview(data, sessionId: sessionId),
  );

  static PracticeSession _ownSession(
    Map<String, Object?> data,
    String sessionId,
  ) {
    final session = parsePracticeSession(data);
    if (session.summary.sessionId != sessionId) {
      throw const FormatException('another session');
    }
    return session;
  }
}
