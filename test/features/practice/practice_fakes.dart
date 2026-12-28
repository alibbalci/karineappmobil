import 'dart:async';

import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/practice/domain/entities/practice_catalog.dart';
import 'package:karine_app/features/practice/domain/entities/practice_review.dart';
import 'package:karine_app/features/practice/domain/entities/practice_session.dart';
import 'package:karine_app/features/practice/domain/repositories/practice_repository.dart';

import '../home/home_fakes.dart';

/// The fixed test time T0 of PDD-08 3.1.
final _t0 = DateTime.utc(2026, 1, 15, 9);

final coursesA = CourseCatalog(const [
  PracticeCourse(
    courseId: 'anayasa-hukuku',
    name: 'Anayasa Hukuku',
    eligibleQuestionCount: 12,
  ),
  PracticeCourse(
    courseId: 'medeni hukuk&1',
    name: 'Medeni Hukuk',
    eligibleQuestionCount: 0,
  ),
]);

final topicsA = TopicCatalog(
  courseId: 'anayasa-hukuku',
  topics: const [
    PracticeTopic(
      topicId: 'topic-1',
      name: 'Temel haklar',
      eligibleQuestionCount: 3,
    ),
    PracticeTopic(topicId: 'topic-2', name: 'Yasama', eligibleQuestionCount: 9),
  ],
  allTopicsQuestionCount: 12,
);

final topicsB = TopicCatalog(
  courseId: 'medeni hukuk&1',
  topics: const [],
  allTopicsQuestionCount: 0,
);

PracticeQuestion questionOf(int index, {String? stem}) => PracticeQuestion(
  questionId: 'question-$index',
  versionId: 'version-$index',
  stem: stem ?? 'Soru kökü ${index + 1}',
  options: [
    for (final key in OptionKey.values)
      PracticeOption(key: key, text: 'Seçenek ${key.letter}'),
  ],
);

/// The right option is always A.
LockedAnswer lockedOf(OptionKey? selected) => LockedAnswer(
  selected: selected,
  result: switch (selected) {
    null => AnswerResult.blank,
    OptionKey.a => AnswerResult.correct,
    _ => AnswerResult.wrong,
  },
  correct: OptionKey.a,
  explanation: 'Onaylı açıklama',
  sources: const [PracticeSource(name: 'Anayasa m. 13', version: 'v1')],
  aiAvailable: false,
  lockedAt: _t0,
);

PracticeCounts countsOf(int correct, int wrong, int blank) =>
    PracticeCounts(correct: correct, wrong: wrong, blank: blank);

PracticeSummary summaryOf({
  String sessionId = practiceIdA,
  PracticeStatus status = PracticeStatus.active,
  int actualCount = 3,
  Set<int> excluded = const {},
  PracticeCounts? counts,
  CancellationReason? reason,
}) => PracticeSummary(
  sessionId: sessionId,
  courseId: 'anayasa-hukuku',
  topicId: null,
  status: status,
  requestedCount: 5,
  actualCount: actualCount,
  excludedIndexes: excluded,
  cancellationReason: reason,
  counts: counts ?? countsOf(0, 0, 0),
);

PracticeSession sessionOf({
  int index = 0,
  LockedAnswer? locked,
  PracticeSummary? summary,
  String? stem,
}) => PracticeSession(
  summary: summary ?? summaryOf(),
  currentIndex: index,
  question: questionOf(index, stem: stem),
  lockedAnswer: locked,
);

PracticeSession endedOf(PracticeStatus status) => PracticeSession(
  summary: summaryOf(status: status),
  currentIndex: 2,
  question: null,
  lockedAnswer: null,
);

SubmittedAnswer submittedOf(
  OptionKey? selected, {
  int index = 0,
  PracticeCounts? counts,
}) => SubmittedAnswer(
  sessionId: practiceIdA,
  questionIndex: index,
  lockedAnswer: lockedOf(selected),
  counts: counts ?? countsOf(1, 0, 0),
);

PracticeHistoryItem pastSessionOf(PracticeSummary summary, {int? percent}) =>
    PracticeHistoryItem(
      summary: summary,
      accuracyPercent: percent,
      createdAt: _t0,
      finishedAt: _t0,
    );

PracticeHistory pastSessionsOf(
  List<PracticeHistoryItem> items, {
  String? cursor,
}) => PracticeHistory(items: items, nextCursor: cursor);

PracticeReview reviewOf({
  PracticeSummary? summary,
  int? percent = 33,
  List<ReviewedAnswer>? answers,
}) => PracticeReview(
  item: pastSessionOf(
    summary ??
        summaryOf(status: PracticeStatus.completed, counts: countsOf(1, 1, 1)),
    percent: percent,
  ),
  answers:
      answers ??
      [
        for (final (index, selected) in const [
          OptionKey.a,
          OptionKey.b,
          null,
        ].indexed)
          AvailableAnswer(
            index,
            question: questionOf(index),
            lockedAnswer: lockedOf(selected),
          ),
      ],
);

/// Answers with the set results and records every mutation with its ID. A
/// set [gate] holds the answers of the following calls back.
final class FakePracticeRepository implements PracticeRepository {
  Result<CourseCatalog> courses = Success(coursesA);
  Map<String, Result<TopicCatalog>> topics = {
    topicsA.courseId: Success(topicsA),
    topicsB.courseId: Success(topicsB),
  };
  Result<PracticeSession> started = Success(sessionOf());
  Result<PracticeSession> session = Success(sessionOf());
  Result<SubmittedAnswer> submitted = Success(submittedOf(OptionKey.a));
  Result<PracticeSession> advanced = Success(sessionOf(index: 1));
  Result<PracticeSession> abandoned = Success(
    endedOf(PracticeStatus.abandoned),
  );
  Result<PracticeReview> review = Success(reviewOf());

  /// Used up one by one; the last entry stays.
  List<Result<PracticeHistory>> histories = [Success(pastSessionsOf([]))];
  Completer<void>? gate;

  final List<String> calls = [];

  int count(String name) => calls.where((call) => call.startsWith(name)).length;

  Future<T> _answer<T>(String call, T Function() result) async {
    calls.add(call);
    await gate?.future;
    return result();
  }

  @override
  Future<Result<CourseCatalog>> getCourses() =>
      _answer('courses', () => courses);

  @override
  Future<Result<TopicCatalog>> getTopics(String courseId) =>
      _answer('topics $courseId', () => topics[courseId]!);

  @override
  Future<Result<PracticeSession>> startSession({
    required String operationId,
    required String courseId,
    required String? topicId,
    required int requestedCount,
  }) => _answer(
    'start $courseId $topicId $requestedCount $operationId',
    () => started,
  );

  @override
  Future<Result<PracticeSession>> getSession(String sessionId) =>
      _answer('session $sessionId', () => session);

  @override
  Future<Result<SubmittedAnswer>> submitAnswer({
    required String operationId,
    required String sessionId,
    required int questionIndex,
    required PracticeQuestion question,
    required OptionKey? selected,
  }) => _answer(
    'submit $questionIndex ${selected?.letter} $operationId',
    () => submitted,
  );

  @override
  Future<Result<PracticeSession>> advance({
    required String operationId,
    required String sessionId,
    required int fromQuestionIndex,
  }) => _answer('advance $fromQuestionIndex $operationId', () => advanced);

  @override
  Future<Result<PracticeSession>> abandon({
    required String operationId,
    required String sessionId,
  }) => _answer('abandon $sessionId $operationId', () => abandoned);

  @override
  Future<Result<PracticeHistory>> getHistory(String? cursor) => _answer(
    'history $cursor',
    () => histories.length > 1 ? histories.removeAt(0) : histories.single,
  );

  @override
  Future<Result<PracticeReview>> getReview(String sessionId) =>
      _answer('review $sessionId', () => review);
}
