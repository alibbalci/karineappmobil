import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/practice/domain/entities/practice_catalog.dart';
import 'package:karine_app/features/practice/domain/entities/practice_review.dart';
import 'package:karine_app/features/practice/domain/entities/practice_session.dart';

/// The online practice operations of PDD-11 6.1.
abstract interface class PracticeRepository {
  Future<Result<CourseCatalog>> getCourses();

  Future<Result<TopicCatalog>> getTopics(String courseId);

  Future<Result<PracticeSession>> startSession({
    required String operationId,
    required String courseId,
    required String? topicId,
    required int requestedCount,
  });

  Future<Result<PracticeSession>> getSession(String sessionId);

  Future<Result<SubmittedAnswer>> submitAnswer({
    required String operationId,
    required String sessionId,
    required int questionIndex,
    required PracticeQuestion question,
    required OptionKey? selected,
  });

  Future<Result<PracticeSession>> advance({
    required String operationId,
    required String sessionId,
    required int fromQuestionIndex,
  });

  Future<Result<PracticeSession>> abandon({
    required String operationId,
    required String sessionId,
  });

  Future<Result<PracticeHistoryPage>> getHistory(String? cursor);

  Future<Result<PracticeReview>> getReview(String sessionId);
}
