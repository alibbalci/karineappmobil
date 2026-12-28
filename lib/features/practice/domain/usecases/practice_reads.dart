import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/practice/domain/entities/practice_catalog.dart';
import 'package:karine_app/features/practice/domain/entities/practice_review.dart';
import 'package:karine_app/features/practice/domain/entities/practice_session.dart';
import 'package:karine_app/features/practice/domain/repositories/practice_repository.dart';

final class GetPracticeCatalog {
  const GetPracticeCatalog(this._repository);

  final PracticeRepository _repository;

  Future<Result<CourseCatalog>> courses() => _repository.getCourses();

  Future<Result<TopicCatalog>> topicsOf(String courseId) =>
      _repository.getTopics(courseId);
}

final class GetPracticeSession {
  const GetPracticeSession(this._repository);

  final PracticeRepository _repository;

  Future<Result<PracticeSession>> call(String sessionId) =>
      _repository.getSession(sessionId);
}

final class GetPracticeHistory {
  const GetPracticeHistory(this._repository);

  final PracticeRepository _repository;

  Future<Result<PracticeHistoryPage>> call({String? cursor}) =>
      _repository.getHistory(cursor);
}

final class GetPracticeReview {
  const GetPracticeReview(this._repository);

  final PracticeRepository _repository;

  Future<Result<PracticeReview>> call(String sessionId) =>
      _repository.getReview(sessionId);
}
