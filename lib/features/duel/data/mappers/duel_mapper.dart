import 'package:karine_app/core/firebase/callable_envelope.dart';
import 'package:karine_app/features/duel/data/models/duel_wire.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';
import 'package:karine_app/features/duel/domain/entities/duel_state.dart';

const _maxPageSize = 20;

/// Every function throws [FormatException] for a missing, extra, mistyped or
/// contradictory field; nothing is replaced by a default.
DuelLobby parseDuelLobby(Map<String, Object?> data) {
  final fields = parseWireMap(data, DuelWire.lobby);
  final incoming = _items(fields['incomingInvites']);
  final outgoing = _items(fields['outgoingInvites']);
  final active = _items(fields['activeFriendly']);
  final cursor = fields['incomingNextCursor'];
  _require(incoming.length <= _maxPageSize);
  _require(cursor == null || isWireUuid(cursor));
  _require(incoming.every((item) => item.isIncomingInvitation));
  _require(
    outgoing.every(
      (item) =>
          item.status == DuelStatus.pendingAcceptance &&
          item.direction == InvitationDirection.outgoing,
    ),
  );
  _require(active.every((item) => item.status == DuelStatus.active));
  _requireDistinct(
    [...incoming, ...outgoing, ...active].map((item) => item.duelId),
  );
  // Ranked duels do not exist yet, so nothing may claim one.
  _require(fields['activeRanked'] == null);
  final queue = parseWireMap(fields['rankedQueue'], DuelWire.rankedQueue);
  _require(queue.remove('status') == 'NONE');
  _require(queue.values.every((value) => value == null));
  return DuelLobby(
    incoming: incoming,
    incomingNextCursor: cursor as String?,
    outgoing: outgoing,
    active: active,
    friendlyUsedCount: _count(fields['friendlyUsedCount']),
    friendlyLimit: _count(fields['friendlyLimit']),
  );
}

DuelOpponent parseDuelOpponent(Object? data) {
  final fields = parseWireMap(data, DuelWire.opponent);
  _optionalText(fields['avatarPath']);
  return DuelOpponent(
    userId: _text(fields['userId']),
    username: _text(fields['username']),
    leagueTier: _known(DuelWire.leagueTiers, fields['leagueTier']),
    title: _known(DuelWire.titles, fields['title']),
  );
}

DuelItem parseDuelItem(Object? data) {
  final fields = parseWireMap(data, DuelWire.lobbyItem);
  _requireFriendly(fields);
  final acceptedUntil = fields['completionDeadlineAt'];
  final item = DuelItem(
    duelId: _duelId(fields['duelId']),
    courseId: _text(fields['courseId']),
    status: _known(DuelWire.statuses, fields['status']),
    direction: _known(DuelWire.directions, fields['invitationDirection']),
    opponent: parseDuelOpponent(fields['opponent']),
    ownProgress: _known(DuelWire.progress, fields['ownProgress']),
    opponentCompleted: _flag(fields['opponentCompleted']),
    invitationExpiresAt: parseWireTime(fields['invitationExpiresAt']),
    completionDeadlineAt: acceptedUntil == null
        ? null
        : parseWireTime(acceptedUntil),
    canStartOrResume: _flag(fields['canStartOrResume']),
    canAccept: _flag(fields['canAccept']),
    canReject: _flag(fields['canReject']),
    canCancelInvitation: _flag(fields['canCancelInvitation']),
  );
  _cancellation(fields, item.status);
  _require(
    item.status != DuelStatus.pendingAcceptance ||
        item.completionDeadlineAt == null,
  );
  _require(
    item.status != DuelStatus.active || item.completionDeadlineAt != null,
  );
  _require(item.isIncomingInvitation || !(item.canAccept || item.canReject));
  return item;
}

DuelState parseDuelState(
  Map<String, Object?> data, {
  required String duelId,
  required DateTime serverTime,
}) {
  final fields = parseWireMap(data, DuelWire.state);
  _require(fields['duelId'] == duelId);
  _require(fields['totalQuestions'] == duelQuestionCount);
  final phase = fields['questionPhase'];
  final deadline = fields['effectiveDuelDeadlineAt'];
  final startedAt = fields['questionStartedAt'];
  final question = fields['currentQuestion'];
  final item = fields['lobbyItem'];
  final state = DuelState(
    duelId: duelId,
    status: _known(DuelWire.statuses, fields['duelStatus']),
    ownProgress: _known(DuelWire.progress, fields['ownStatus']),
    phase: phase == null ? null : _known(DuelWire.phases, phase),
    currentIndex: _index(fields['currentIndex']),
    answeredCount: _count(fields['answeredCount']),
    opponentCompleted: _flag(fields['opponentCompleted']),
    deadlineAt: deadline == null ? null : parseWireTime(deadline),
    window: startedAt == null
        ? null
        : QuestionWindow(
            startedAt: parseWireTime(startedAt),
            deadlineAt: parseWireTime(fields['questionDeadlineAt']),
          ),
    question: question == null
        ? null
        : _question(parseWireMap(question, DuelWire.question)),
    item: item == null ? null : parseDuelItem(item),
    serverTime: serverTime,
  );
  _require((startedAt == null) == (fields['questionDeadlineAt'] == null));
  _require(state.answeredCount <= duelQuestionCount);
  _require(state.isTerminal == (state.deadlineAt == null));
  _require(state.isTerminal == (state.item == null));
  _require((state.isTerminal || state.isCompleted) == (state.phase == null));
  _require(state.item == null || state.item!.duelId == duelId);
  if (state.phase case QuestionPhase.open || QuestionPhase.expired) {
    _require(state.window != null && state.window!.length > Duration.zero);
  }
  _require(state.question == null || state.phase == QuestionPhase.open);
  return state;
}

DuelLock parseDuelLock(
  Map<String, Object?> data, {
  required String duelId,
  required int questionIndex,
  required OptionKey selected,
}) {
  final fields = parseWireMap(data, DuelWire.lock);
  final next = fields['nextQuestionIndex'];
  final progress = _known(DuelWire.progress, fields['ownStatus']);
  // An answer to anything but this request must never be shown.
  _require(fields['duelId'] == duelId);
  _require(fields['questionIndex'] == questionIndex);
  _require(fields['selectedOptionKey'] == selected.letter);
  _require(fields['locked'] == true);
  _require(_count(fields['answeredCount']) <= duelQuestionCount);
  _require((next == null) == (progress == DuelProgress.completed));
  return DuelLock(
    questionIndex: questionIndex,
    selected: selected,
    nextQuestionIndex: next == null ? null : _index(next),
  );
}

DuelResult parseDuelResult(
  Map<String, Object?> data, {
  required String duelId,
}) {
  final fields = parseWireMap(data, DuelWire.result);
  _requireFriendly(fields);
  _requireNoLeaguePoints(fields);
  _require(fields['duelId'] == duelId);
  _require(fields['seasonId'] == null);
  final status = _terminal(fields['status']);
  final isResolved = status == DuelStatus.resolved;
  final (outcome, resolution) = _verdict(fields, status);
  final own = fields['own'];
  final opponent = fields['opponent'];
  _require(isResolved ? own != null : own == null && opponent == null);
  _require(_flag(fields['canReview']) == isResolved);
  return DuelResult(
    duelId: duelId,
    status: status,
    resolution: resolution,
    outcome: outcome,
    own: own == null ? null : _score(own),
    opponent: opponent == null ? null : _score(opponent),
    resolvedAt: parseWireTime(fields['resolvedAt']),
    canReview: isResolved,
    cancellation: _cancellation(fields, status),
  );
}

DuelHistoryPage parseDuelHistory(Map<String, Object?> data) {
  final fields = parseWireMap(data, DuelWire.history);
  final items = [
    for (final value in _list(fields['items'])) _historyItem(value),
  ];
  final cursor = fields['nextCursor'];
  _require(items.length <= _maxPageSize);
  _requireDistinct(items.map((item) => item.duelId));
  _require(cursor == null || isWireUuid(cursor));
  return DuelHistoryPage(items: items, nextCursor: cursor as String?);
}

List<ReviewedDuelAnswer> parseDuelReview(
  Map<String, Object?> data, {
  required String duelId,
}) {
  final fields = parseWireMap(data, DuelWire.review);
  _require(fields['duelId'] == duelId);
  final answers = [
    for (final value in _list(fields['answers'])) _reviewedAnswer(value),
  ];
  var previous = -1;
  for (final answer in answers) {
    _require(answer.questionIndex > previous);
    previous = answer.questionIndex;
  }
  return List.unmodifiable(answers);
}

List<DuelItem> _items(Object? value) => [
  for (final item in _list(value)) parseDuelItem(item),
];

DuelHistoryItem _historyItem(Object? value) {
  final fields = parseWireMap(value, DuelWire.historyItem);
  _requireFriendly(fields);
  _requireNoLeaguePoints(fields);
  final status = _terminal(fields['status']);
  final (outcome, resolution) = _verdict(fields, status);
  _require(_flag(fields['canReview']) == (status == DuelStatus.resolved));
  parseWireTime(fields['createdAt']);
  final opponent = parseWireMap(fields['opponent'], DuelWire.historyOpponent);
  final isDeleted = _flag(opponent['isDeleted']);
  _optionalText(opponent['avatarPath']);
  final title = opponent['title'];
  _require(title == null || DuelWire.titles.containsKey(title));
  for (final name in ['userId', 'username', 'title']) {
    _require((_optionalText(opponent[name]) == null) == isDeleted);
  }
  return DuelHistoryItem(
    duelId: _duelId(fields['duelId']),
    courseId: _text(fields['courseId']),
    status: status,
    opponentUsername: opponent['username'] as String?,
    resolvedAt: parseWireTime(fields['resolvedAt']),
    outcome: outcome,
    resolution: resolution,
  );
}

/// The outcome and its kind; both exist exactly for a resolved duel.
(DuelOutcome?, DuelResolution?) _verdict(
  Map<String, Object?> fields,
  DuelStatus status,
) {
  final outcome = fields['outcome'];
  final resolution = fields['resolutionType'];
  if (status != DuelStatus.resolved) {
    _require(outcome == null && resolution == null);
    return (null, null);
  }
  final verdict = (
    _known(DuelWire.outcomes, outcome),
    _known(DuelWire.resolutions, resolution),
  );
  _require(verdict != (DuelOutcome.draw, DuelResolution.forfeit));
  return verdict;
}

DuelCancellation? _cancellation(
  Map<String, Object?> fields,
  DuelStatus status,
) {
  final reason = fields['cancellationReason'];
  if (status != DuelStatus.cancelled) {
    _require(reason == null);
    return null;
  }
  return _known(DuelWire.cancellations, reason);
}

DuelScore _score(Object? value) {
  final fields = parseWireMap(value, DuelWire.score);
  final score = DuelScore(
    correct: _count(fields['correctCount']),
    wrong: _count(fields['wrongCount']),
    blank: _count(fields['blankCount']),
  );
  _require(fields['answeredCount'] == score.answered);
  _require(score.answered <= duelQuestionCount);
  return score;
}

DuelQuestion _question(Map<String, Object?> fields) {
  final options = [
    for (final value in _list(fields['options'])) _option(value),
  ];
  _require(options.length == OptionKey.values.length);
  for (final (index, option) in options.indexed) {
    _require(option.key == OptionKey.values[index]);
  }
  return DuelQuestion(
    questionId: _text(fields['questionId']),
    versionId: _text(fields['versionId']),
    stem: _text(fields['stem']),
    options: options,
  );
}

DuelOption _option(Object? value) {
  final fields = parseWireMap(value, DuelWire.option);
  return DuelOption(
    key: _known(DuelWire.optionKeys, fields['key']),
    text: _text(fields['text']),
  );
}

ReviewedDuelAnswer _reviewedAnswer(Object? value) {
  final fields = parseWireMap(value, DuelWire.reviewedAnswer);
  final questionIndex = _index(fields['questionIndex']);
  final aiAvailable = _flag(fields['aiAvailable']);
  switch (fields['contentStatus']) {
    case 'AVAILABLE':
      final selected = fields['selectedOptionKey'];
      final answer = AvailableDuelAnswer(
        questionIndex,
        question: _question(fields),
        selected: selected == null
            ? null
            : _known(DuelWire.optionKeys, selected),
        result: _known(DuelWire.answerResults, fields['result']),
        correct: _known(DuelWire.optionKeys, fields['correctOptionKey']),
        explanation: _text(fields['explanation']),
        sources: [for (final value in _list(fields['sources'])) _source(value)],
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
    case 'CONTENT_WITHDRAWN':
      _require(!aiAvailable);
      for (final name in [
        ...['stem', 'options', 'selectedOptionKey', 'result'],
        ...['correctOptionKey', 'explanation', 'sources'],
      ]) {
        _require(fields[name] == null);
      }
      return WithdrawnDuelAnswer(questionIndex);
    default:
      throw const FormatException('content status');
  }
}

DuelSource _source(Object? value) {
  final fields = parseWireMap(value, DuelWire.source);
  return DuelSource(
    name: _text(fields['name']),
    version: _text(fields['version']),
  );
}

void _require(bool condition) {
  if (!condition) {
    throw const FormatException('duel data');
  }
}

void _requireFriendly(Map<String, Object?> fields) =>
    _require(fields['type'] == 'FRIENDLY');

void _requireNoLeaguePoints(Map<String, Object?> fields) =>
    _require(fields['lpDelta'] == 0);

void _requireDistinct(Iterable<Object> values) =>
    _require(values.toSet().length == values.length);

DuelStatus _terminal(Object? value) {
  final status = _known(DuelWire.statuses, value);
  _require(isTerminalStatus(status));
  return status;
}

String _duelId(Object? value) {
  _require(isWireUuid(value));
  return value! as String;
}

String _text(Object? value) => value is String && value.isNotEmpty
    ? value
    : throw const FormatException('duel text');

String? _optionalText(Object? value) => value == null ? null : _text(value);

bool _flag(Object? value) =>
    value is bool ? value : throw const FormatException('duel flag');

int _count(Object? value) => value is int && value >= 0
    ? value
    : throw const FormatException('duel number');

/// A question position; every duel has exactly five.
int _index(Object? value) {
  final index = _count(value);
  _require(index < duelQuestionCount);
  return index;
}

List<Object?> _list(Object? value) => value is List
    ? value.cast<Object?>()
    : throw const FormatException('duel list');

T _known<T extends Object>(Map<String, T> values, Object? wire) =>
    values[wire] ?? (throw const FormatException('duel enum'));
