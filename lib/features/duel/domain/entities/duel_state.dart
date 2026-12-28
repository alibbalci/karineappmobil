import 'package:karine_app/features/duel/domain/entities/duel.dart';

enum OptionKey {
  a('A'),
  b('B'),
  c('C'),
  d('D'),
  e('E');

  const OptionKey(this.letter);

  final String letter;
}

final class DuelOption {
  const DuelOption({required this.key, required this.text});

  final OptionKey key;
  final String text;
}

/// A question without any hint of its answer.
final class DuelQuestion {
  DuelQuestion({
    required this.questionId,
    required this.versionId,
    required this.stem,
    required List<DuelOption> options,
  }) : options = List.unmodifiable(options);

  final String questionId;
  final String versionId;
  final String stem;

  /// A to E in this order.
  final List<DuelOption> options;
}

enum QuestionPhase { notStarted, betweenQuestions, open, expired }

/// The time the server gave to one question.
final class QuestionWindow {
  const QuestionWindow({required this.startedAt, required this.deadlineAt});

  final DateTime startedAt;
  final DateTime deadlineAt;

  Duration get length => deadlineAt.difference(startedAt);
}

/// The viewer's own side of a duel as the server knew it at [serverTime].
final class DuelState {
  const DuelState({
    required this.duelId,
    required this.status,
    required this.ownProgress,
    required this.phase,
    required this.currentIndex,
    required this.answeredCount,
    required this.opponentCompleted,
    required this.deadlineAt,
    required this.window,
    required this.question,
    required this.item,
    required this.serverTime,
  });

  final String duelId;
  final DuelStatus status;
  final DuelProgress ownProgress;

  /// Null once the viewer has finished or the duel has ended.
  final QuestionPhase? phase;
  final int currentIndex;
  final int answeredCount;
  final bool opponentCompleted;

  /// The end of the invitation or of the duel; null once it has ended.
  final DateTime? deadlineAt;

  /// Known while a question is open or has just expired.
  final QuestionWindow? window;

  /// Null unless a question is open and may be shown now.
  final DuelQuestion? question;

  /// Null once the duel has ended.
  final DuelItem? item;
  final DateTime serverTime;

  bool get isTerminal => isTerminalStatus(status);
  bool get isCompleted => ownProgress == DuelProgress.completed;

  /// Whether the server still has to record that some time has run out.
  bool get isOverdue => phase == QuestionPhase.expired || _isPastDeadline;

  /// Whether nothing can be played any more and only the verdict is missing.
  bool get awaitsVerdict =>
      !isTerminal && (_isPastDeadline || (isCompleted && opponentCompleted));

  bool get _isPastDeadline {
    final deadline = deadlineAt;
    return deadline != null && !serverTime.isBefore(deadline);
  }
}

bool isTerminalStatus(DuelStatus status) =>
    status == DuelStatus.resolved || status == DuelStatus.cancelled;

/// The neutral answer to a lock request; it never tells what was right.
final class DuelLock {
  const DuelLock({
    required this.questionIndex,
    required this.selected,
    required this.nextQuestionIndex,
  });

  final int questionIndex;
  final OptionKey selected;

  /// Null when this was the viewer's last question.
  final int? nextQuestionIndex;
}
