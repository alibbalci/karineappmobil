import 'package:karine_app/features/practice/domain/entities/practice_session.dart';

/// One finished session of the history.
final class PracticeHistoryItem {
  const PracticeHistoryItem({
    required this.summary,
    required this.accuracyPercent,
    required this.createdAt,
    required this.finishedAt,
  });

  final PracticeSummary summary;

  /// Calculated by the server; null unless the session was completed.
  final int? accuracyPercent;
  final DateTime createdAt;
  final DateTime finishedAt;
}

final class PracticeHistory {
  PracticeHistory({
    required List<PracticeHistoryItem> items,
    required this.nextCursor,
  }) : items = List.unmodifiable(items);

  final List<PracticeHistoryItem> items;
  final String? nextCursor;

  PracticeHistory followedBy(PracticeHistory next) {
    final known = {for (final item in items) item.summary.sessionId};
    return PracticeHistory(
      items: [
        ...items,
        ...next.items.where((item) => !known.contains(item.summary.sessionId)),
      ],
      nextCursor: next.nextCursor,
    );
  }
}

/// One recorded answer of a finished session.
sealed class ReviewedAnswer {
  const ReviewedAnswer(this.questionIndex);

  final int questionIndex;
}

final class AvailableAnswer extends ReviewedAnswer {
  const AvailableAnswer(
    super.questionIndex, {
    required this.question,
    required this.lockedAnswer,
  });

  final PracticeQuestion question;
  final LockedAnswer lockedAnswer;
}

/// The question was withdrawn, so its content is not sent any more.
final class WithdrawnAnswer extends ReviewedAnswer {
  const WithdrawnAnswer(super.questionIndex);
}

final class PracticeReview {
  PracticeReview({required this.item, required List<ReviewedAnswer> answers})
    : answers = List.unmodifiable(answers);

  final PracticeHistoryItem item;
  final List<ReviewedAnswer> answers;

  /// Null for a position that was never answered.
  ReviewedAnswer? answerAt(int questionIndex) {
    for (final answer in answers) {
      if (answer.questionIndex == questionIndex) {
        return answer;
      }
    }
    return null;
  }
}
