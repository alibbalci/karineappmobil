import 'package:karine_app/core/firebase/callable_envelope.dart';
import 'package:karine_app/features/practice/data/models/practice_wire.dart';
import 'package:karine_app/features/practice/domain/entities/practice_catalog.dart';
import 'package:karine_app/features/practice/domain/entities/practice_review.dart';
import 'package:karine_app/features/practice/domain/entities/practice_session.dart';

const _maxPageSize = 20;

/// Every function throws [FormatException] for a missing, extra, mistyped or
/// contradictory field; nothing is replaced by a default.
CourseCatalog parseCourseCatalog(Map<String, Object?> data) {
  final fields = parseWireMap(data, PracticeWire.catalog);
  _require(fields['courseId'] == null);
  _require(_list(fields['topics']).isEmpty);
  _require(fields['allTopicsEligibleQuestionCount'] == null);
  final courses = [
    for (final value in _list(fields['courses'])) _course(value),
  ];
  _requireDistinct(courses.map((course) => course.courseId));
  return CourseCatalog(courses);
}

TopicCatalog parseTopicCatalog(
  Map<String, Object?> data, {
  required String courseId,
}) {
  final fields = parseWireMap(data, PracticeWire.catalog);
  _require(fields['courseId'] == courseId);
  _require(_list(fields['courses']).isEmpty);
  final topics = [for (final value in _list(fields['topics'])) _topic(value)];
  _requireDistinct(topics.map((topic) => topic.topicId));
  final total = _count(fields['allTopicsEligibleQuestionCount']);
  _require(
    total == topics.fold(0, (sum, topic) => sum + topic.eligibleQuestionCount),
  );
  return TopicCatalog(
    courseId: courseId,
    topics: topics,
    allTopicsQuestionCount: total,
  );
}

PracticeSession parsePracticeSession(Map<String, Object?> data) {
  final fields = parseWireMap(data, PracticeWire.session);
  final summary = _summary(fields);
  final currentIndex = _count(fields['currentIndex']);
  _require(currentIndex < summary.actualCount);
  final phase = fields['questionPhase'];
  final question = fields['currentQuestion'];
  final locked = fields['lockedAnswer'];
  if (summary.status == PracticeStatus.active) {
    _require(!summary.excludedIndexes.contains(currentIndex));
    _require(phase == (locked == null ? 'OPEN' : 'LOCKED'));
  } else {
    _require(phase == null && question == null && locked == null);
  }
  return PracticeSession(
    summary: summary,
    currentIndex: currentIndex,
    question: summary.status == PracticeStatus.active
        ? _question(parseWireMap(question, PracticeWire.question))
        : null,
    lockedAnswer: locked == null ? null : _lockedAnswer(locked),
  );
}

SubmittedAnswer parseSubmittedAnswer(
  Map<String, Object?> data, {
  required String sessionId,
  required int questionIndex,
  required OptionKey? selected,
}) {
  final fields = parseWireMap(data, PracticeWire.submittedAnswer);
  final answer = SubmittedAnswer(
    sessionId: _text(fields['sessionId']),
    questionIndex: _count(fields['questionIndex']),
    lockedAnswer: _lockedAnswer(fields['lockedAnswer']),
    counts: _counts(fields),
  );
  // An answer to anything but this request must never be shown.
  _require(answer.sessionId == sessionId);
  _require(answer.questionIndex == questionIndex);
  _require(answer.lockedAnswer.selected == selected);
  return answer;
}

PracticeHistoryPage parsePracticeHistory(Map<String, Object?> data) {
  final fields = parseWireMap(data, PracticeWire.history);
  final items = [
    for (final value in _list(fields['items']))
      _historyItem(parseWireMap(value, PracticeWire.historyItem)),
  ];
  final nextCursor = fields['nextCursor'];
  _require(items.length <= _maxPageSize);
  _require(
    nextCursor == null ||
        (items.isNotEmpty && nextCursor == items.last.summary.sessionId),
  );
  return PracticeHistoryPage(items: items, nextCursor: nextCursor as String?);
}

PracticeReview parsePracticeReview(
  Map<String, Object?> data, {
  required String sessionId,
}) {
  final fields = parseWireMap(data, PracticeWire.review);
  final item = _historyItem(fields);
  _require(item.summary.sessionId == sessionId);
  final answers = [
    for (final value in _list(fields['answers'])) _reviewedAnswer(value),
  ];
  var previous = -1;
  for (final answer in answers) {
    _require(answer.questionIndex > previous);
    _require(answer.questionIndex < item.summary.actualCount);
    previous = answer.questionIndex;
  }
  return PracticeReview(item: item, answers: answers);
}

PracticeCourse _course(Object? value) {
  final fields = parseWireMap(value, PracticeWire.catalogCourse);
  _integer(fields['displayOrder']);
  return PracticeCourse(
    courseId: _text(fields['courseId']),
    name: _text(fields['name']),
    eligibleQuestionCount: _count(fields['eligibleQuestionCount']),
  );
}

PracticeTopic _topic(Object? value) {
  final fields = parseWireMap(value, PracticeWire.catalogTopic);
  _integer(fields['displayOrder']);
  return PracticeTopic(
    topicId: _text(fields['topicId']),
    name: _text(fields['name']),
    eligibleQuestionCount: _count(fields['eligibleQuestionCount']),
  );
}

PracticeSummary _summary(Map<String, Object?> fields) {
  final excluded = [
    for (final value in _list(fields['excludedQuestionIndexes'])) _count(value),
  ];
  final topicId = fields['topicId'];
  final reason = fields['cancellationReason'];
  final summary = PracticeSummary(
    sessionId: _text(fields['sessionId']),
    courseId: _text(fields['courseId']),
    topicId: topicId == null ? null : _text(topicId),
    status: _known(PracticeWire.statuses, fields['status']),
    requestedCount: _count(fields['requestedCount']),
    actualCount: _count(fields['actualCount']),
    excludedIndexes: excluded.toSet(),
    cancellationReason: reason == null
        ? null
        : _known(PracticeWire.cancellationReasons, reason),
    counts: _counts(fields),
  );
  _require(isWireUuid(summary.sessionId));
  _require(summary.requestedCount == 5 || summary.requestedCount == 10);
  _require(
    summary.actualCount >= 1 && summary.actualCount <= summary.requestedCount,
  );
  _requireDistinct(excluded);
  _require(excluded.every((index) => index < summary.actualCount));
  _require(fields['excludedCount'] == excluded.length);
  _require(fields['evaluatedCount'] == summary.evaluatedCount);
  final isCancelled = summary.status == PracticeStatus.cancelled;
  _require(isCancelled == (summary.cancellationReason != null));
  _require(isCancelled || summary.evaluatedCount > 0);
  _require(
    summary.status == PracticeStatus.completed
        ? summary.counts.answered == summary.evaluatedCount
        : summary.counts.answered <= summary.evaluatedCount,
  );
  return summary;
}

PracticeCounts _counts(Map<String, Object?> fields) {
  final counts = PracticeCounts(
    correct: _count(fields['correctCount']),
    wrong: _count(fields['wrongCount']),
    blank: _count(fields['blankCount']),
  );
  _require(fields['answeredCount'] == counts.answered);
  return counts;
}

PracticeQuestion _question(Map<String, Object?> fields) {
  final options = [
    for (final value in _list(fields['options'])) _option(value),
  ];
  _require(options.length == OptionKey.values.length);
  for (final (index, option) in options.indexed) {
    _require(option.key == OptionKey.values[index]);
  }
  return PracticeQuestion(
    questionId: _text(fields['questionId']),
    versionId: _text(fields['versionId']),
    stem: _text(fields['stem']),
    options: options,
  );
}

PracticeOption _option(Object? value) {
  final fields = parseWireMap(value, PracticeWire.option);
  return PracticeOption(
    key: _known(PracticeWire.optionKeys, fields['key']),
    text: _text(fields['text']),
  );
}

LockedAnswer _lockedAnswer(Object? value) {
  final fields = parseWireMap(value, PracticeWire.lockedAnswer);
  final selected = fields['selectedOptionKey'];
  final aiAvailable = fields['aiAvailable'];
  if (aiAvailable is! bool) {
    throw const FormatException('locked answer');
  }
  final answer = LockedAnswer(
    selected: selected == null
        ? null
        : _known(PracticeWire.optionKeys, selected),
    result: _known(PracticeWire.results, fields['result']),
    correct: _known(PracticeWire.optionKeys, fields['correctOptionKey']),
    explanation: _text(fields['explanation']),
    sources: [for (final value in _list(fields['sources'])) _source(value)],
    aiAvailable: aiAvailable,
    lockedAt: parseWireTime(fields['lockedAt']),
  );
  _require(
    answer.result ==
        switch (answer.selected) {
          null => AnswerResult.blank,
          final key when key == answer.correct => AnswerResult.correct,
          _ => AnswerResult.wrong,
        },
  );
  return answer;
}

PracticeSource _source(Object? value) {
  final fields = parseWireMap(value, PracticeWire.source);
  return PracticeSource(
    name: _text(fields['name']),
    version: _text(fields['version']),
  );
}

PracticeHistoryItem _historyItem(Map<String, Object?> fields) {
  final summary = _summary(fields);
  final accuracy = fields['accuracyPercent'];
  _require(summary.status != PracticeStatus.active);
  _require(
    summary.status == PracticeStatus.completed
        ? _count(accuracy) <= 100
        : accuracy == null,
  );
  return PracticeHistoryItem(
    summary: summary,
    accuracyPercent: accuracy as int?,
    createdAt: parseWireTime(fields['createdAt']),
    finishedAt: parseWireTime(fields['finishedAt']),
  );
}

ReviewedAnswer _reviewedAnswer(Object? value) {
  final fields = parseWireMap(value, PracticeWire.reviewedAnswer);
  final questionIndex = _count(fields['questionIndex']);
  switch (fields['contentStatus']) {
    case 'AVAILABLE':
      return AvailableAnswer(
        questionIndex,
        question: _question(fields),
        lockedAnswer: _lockedAnswer(fields['lockedAnswer']),
      );
    case 'CONTENT_WITHDRAWN':
      _require(
        fields['stem'] == null &&
            fields['options'] == null &&
            fields['lockedAnswer'] == null,
      );
      return WithdrawnAnswer(questionIndex);
    default:
      throw const FormatException('content status');
  }
}

void _require(bool condition) {
  if (!condition) {
    throw const FormatException('practice data');
  }
}

void _requireDistinct(Iterable<Object> values) =>
    _require(values.toSet().length == values.length);

String _text(Object? value) => value is String && value.isNotEmpty
    ? value
    : throw const FormatException('practice text');

int _integer(Object? value) =>
    value is int ? value : throw const FormatException('practice number');

int _count(Object? value) {
  final count = _integer(value);
  _require(count >= 0);
  return count;
}

List<Object?> _list(Object? value) => value is List
    ? value.cast<Object?>()
    : throw const FormatException('practice list');

T _known<T extends Object>(Map<String, T> values, Object? wire) =>
    values[wire] ?? (throw const FormatException('practice enum'));
