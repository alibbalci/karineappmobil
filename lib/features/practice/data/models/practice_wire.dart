import 'package:karine_app/features/practice/domain/entities/practice_session.dart';

/// The exact field names and enum values of PDD-11 6.2-6.7.
abstract final class PracticeWire {
  static const catalog = {
    'courseId',
    'courses',
    'topics',
    'allTopicsEligibleQuestionCount',
  };
  static const catalogCourse = {
    'courseId',
    'name',
    'displayOrder',
    'eligibleQuestionCount',
  };
  static const catalogTopic = {
    'topicId',
    'name',
    'displayOrder',
    'eligibleQuestionCount',
  };

  static const counts = {
    'answeredCount',
    'correctCount',
    'wrongCount',
    'blankCount',
  };
  static const summary = {
    'sessionId',
    'courseId',
    'topicId',
    'requestedCount',
    'actualCount',
    'excludedQuestionIndexes',
    'excludedCount',
    'evaluatedCount',
    'cancellationReason',
    'status',
    ...counts,
  };
  static const session = {
    ...summary,
    'currentIndex',
    'questionPhase',
    'currentQuestion',
    'lockedAnswer',
  };
  static const question = {'questionId', 'versionId', 'stem', 'options'};
  static const option = {'key', 'text'};
  static const lockedAnswer = {
    'selectedOptionKey',
    'result',
    'correctOptionKey',
    'explanation',
    'sources',
    'aiAvailable',
    'lockedAt',
  };
  static const source = {'name', 'version'};
  static const submittedAnswer = {
    'sessionId',
    'questionIndex',
    'lockedAnswer',
    ...counts,
  };

  static const historyItem = {
    ...summary,
    'accuracyPercent',
    'createdAt',
    'finishedAt',
  };
  static const history = {'items', 'nextCursor'};
  static const review = {...historyItem, 'answers'};
  static const reviewedAnswer = {
    'questionIndex',
    ...question,
    'lockedAnswer',
    'contentStatus',
  };

  static const statuses = {
    'ACTIVE': PracticeStatus.active,
    'COMPLETED': PracticeStatus.completed,
    'ABANDONED': PracticeStatus.abandoned,
    'CANCELLED': PracticeStatus.cancelled,
  };
  static const cancellationReasons = {
    'CONTENT_WITHDRAWN': CancellationReason.contentWithdrawn,
    'ACCOUNT_SUSPENDED': CancellationReason.accountSuspended,
  };
  static const results = {
    'CORRECT': AnswerResult.correct,
    'WRONG': AnswerResult.wrong,
    'BLANK': AnswerResult.blank,
  };
  static final optionKeys = {
    for (final key in OptionKey.values) key.letter: key,
  };
}
