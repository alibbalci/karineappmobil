enum PracticeStatus { active, completed, abandoned, cancelled }

enum CancellationReason { contentWithdrawn, accountSuspended }

enum AnswerResult { correct, wrong, blank }

enum OptionKey {
  a('A'),
  b('B'),
  c('C'),
  d('D'),
  e('E');

  const OptionKey(this.letter);

  final String letter;
}

final class PracticeOption {
  const PracticeOption({required this.key, required this.text});

  final OptionKey key;
  final String text;
}

/// A question without any hint of its answer.
final class PracticeQuestion {
  PracticeQuestion({
    required this.questionId,
    required this.versionId,
    required this.stem,
    required List<PracticeOption> options,
  }) : options = List.unmodifiable(options);

  final String questionId;
  final String versionId;
  final String stem;

  /// A to E in this order.
  final List<PracticeOption> options;
}

final class PracticeSource {
  const PracticeSource({required this.name, required this.version});

  final String name;
  final String version;
}

/// The final answer with the solution that the server released for it.
final class LockedAnswer {
  LockedAnswer({
    required this.selected,
    required this.result,
    required this.correct,
    required this.explanation,
    required List<PracticeSource> sources,
    required this.aiAvailable,
    required this.lockedAt,
  }) : sources = List.unmodifiable(sources);

  /// Null when the question was left blank.
  final OptionKey? selected;
  final AnswerResult result;
  final OptionKey correct;
  final String explanation;
  final List<PracticeSource> sources;
  final bool aiAvailable;
  final DateTime lockedAt;
}

final class PracticeCounts {
  const PracticeCounts({
    required this.correct,
    required this.wrong,
    required this.blank,
  });

  final int correct;
  final int wrong;
  final int blank;

  int get answered => correct + wrong + blank;
}

/// The values that a session and its result share (PDD-11 6.4, 6.7).
final class PracticeSummary {
  PracticeSummary({
    required this.sessionId,
    required this.courseId,
    required this.topicId,
    required this.status,
    required this.requestedCount,
    required this.actualCount,
    required Set<int> excludedIndexes,
    required this.cancellationReason,
    required this.counts,
  }) : excludedIndexes = Set.unmodifiable(excludedIndexes);

  final String sessionId;
  final String courseId;
  final String? topicId;
  final PracticeStatus status;
  final int requestedCount;
  final int actualCount;

  /// Zero-based positions that no longer count.
  final Set<int> excludedIndexes;
  final CancellationReason? cancellationReason;
  final PracticeCounts counts;

  int get evaluatedCount => actualCount - excludedIndexes.length;
}

/// The session as the server knows it. Only the current question is known,
/// and its solution only once the answer is locked.
final class PracticeSession {
  const PracticeSession({
    required this.summary,
    required this.currentIndex,
    required this.question,
    required this.lockedAnswer,
  });

  final PracticeSummary summary;
  final int currentIndex;

  /// Null exactly when the session has ended.
  final PracticeQuestion? question;
  final LockedAnswer? lockedAnswer;

  bool get isActive => summary.status == PracticeStatus.active;
  bool get isOpen => question != null && lockedAnswer == null;

  /// Whether every remaining position is excluded.
  bool get isLastQuestion => !Iterable<int>.generate(summary.actualCount).any(
    (index) => index > currentIndex && !summary.excludedIndexes.contains(index),
  );

  /// This session after the server accepted [submitted] for its question.
  PracticeSession withAnswer(SubmittedAnswer submitted) => PracticeSession(
    summary: PracticeSummary(
      sessionId: summary.sessionId,
      courseId: summary.courseId,
      topicId: summary.topicId,
      status: summary.status,
      requestedCount: summary.requestedCount,
      actualCount: summary.actualCount,
      excludedIndexes: summary.excludedIndexes,
      cancellationReason: summary.cancellationReason,
      counts: submitted.counts,
    ),
    currentIndex: currentIndex,
    question: question,
    lockedAnswer: submitted.lockedAnswer,
  );
}

/// The answer to a lock request (PDD-11 6.5).
final class SubmittedAnswer {
  const SubmittedAnswer({
    required this.sessionId,
    required this.questionIndex,
    required this.lockedAnswer,
    required this.counts,
  });

  final String sessionId;
  final int questionIndex;
  final LockedAnswer lockedAnswer;
  final PracticeCounts counts;
}
