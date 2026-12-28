import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_state.dart';

enum DuelOutcome { win, draw, loss }

enum DuelResolution { normal, forfeit }

enum AnswerResult { correct, wrong, blank }

final class DuelScore {
  const DuelScore({
    required this.correct,
    required this.wrong,
    required this.blank,
  });

  final int correct;
  final int wrong;
  final int blank;

  int get answered => correct + wrong + blank;
}

/// The final decision of the server.
final class DuelResult {
  const DuelResult({
    required this.duelId,
    required this.type,
    required this.status,
    required this.resolution,
    required this.outcome,
    required this.own,
    required this.opponent,
    required this.lpDelta,
    required this.resolvedAt,
    required this.canReview,
    required this.cancellation,
  });

  final String duelId;
  final DuelType type;
  final DuelStatus status;
  final DuelResolution? resolution;
  final DuelOutcome? outcome;

  /// Null for a cancelled duel.
  final DuelScore? own;

  /// Null for a cancelled duel and once the opponent's account is gone.
  final DuelScore? opponent;

  /// The league points the server stored; null when the duel gives none.
  final int? lpDelta;
  final DateTime resolvedAt;
  final bool canReview;

  /// Set exactly for a cancelled duel.
  final DuelCancellation? cancellation;
}

/// One finished duel of the history.
final class DuelHistoryItem {
  const DuelHistoryItem({
    required this.duelId,
    required this.type,
    required this.courseId,
    required this.status,
    required this.opponentUsername,
    required this.resolvedAt,
    required this.outcome,
    required this.resolution,
    required this.lpDelta,
  });

  final String duelId;
  final DuelType type;
  final String courseId;
  final DuelStatus status;

  /// Null once the opponent's account is gone.
  final String? opponentUsername;
  final DateTime resolvedAt;
  final DuelOutcome? outcome;
  final DuelResolution? resolution;

  /// See [DuelResult.lpDelta].
  final int? lpDelta;
}

final class DuelHistoryPage {
  DuelHistoryPage({
    required List<DuelHistoryItem> items,
    required this.nextCursor,
  }) : items = List.unmodifiable(items);

  final List<DuelHistoryItem> items;
  final String? nextCursor;

  DuelHistoryPage followedBy(DuelHistoryPage next) {
    final known = {for (final item in items) item.duelId};
    return DuelHistoryPage(
      items: [
        ...items,
        ...next.items.where((item) => !known.contains(item.duelId)),
      ],
      nextCursor: next.nextCursor,
    );
  }
}

final class DuelSource {
  const DuelSource({required this.name, required this.version});

  final String name;
  final String version;
}

/// One own locked answer of a decided duel.
sealed class ReviewedDuelAnswer {
  const ReviewedDuelAnswer(this.questionIndex);

  final int questionIndex;
}

final class AvailableDuelAnswer extends ReviewedDuelAnswer {
  AvailableDuelAnswer(
    super.questionIndex, {
    required this.question,
    required this.selected,
    required this.result,
    required this.correct,
    required this.explanation,
    required List<DuelSource> sources,
  }) : sources = List.unmodifiable(sources);

  final DuelQuestion question;

  /// Null when the time ran out.
  final OptionKey? selected;
  final AnswerResult result;
  final OptionKey correct;
  final String explanation;
  final List<DuelSource> sources;
}

/// The question was withdrawn, so its content is not sent any more.
final class WithdrawnDuelAnswer extends ReviewedDuelAnswer {
  const WithdrawnDuelAnswer(super.questionIndex);
}
