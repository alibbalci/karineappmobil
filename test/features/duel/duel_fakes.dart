import 'dart:async';

import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/core/config/player_title.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';
import 'package:karine_app/features/duel/domain/entities/duel_state.dart';
import 'package:karine_app/features/duel/domain/entities/ranked_queue.dart';
import 'package:karine_app/features/duel/domain/repositories/duel_repository.dart';

/// The fixed test time T0 of PDD-08 3.1.
final duelT0 = DateTime.utc(2026, 1, 15, 9);

const duelIdA = '33333333-3333-4333-8333-333333333333';

String duelIdOf(int index) =>
    '33333333-3333-4333-8333-${'$index'.padLeft(12, '0')}';

const opponentB = DuelOpponent(
  userId: 'uid-b',
  username: 'bora_test',
  leagueTier: LeagueTier.sulh,
  title: PlayerTitle.trainee,
);

Failure<T> duelFailed<T>(AppErrorCode code, {int? retryAfterSeconds}) =>
    Failure(AppFailure(code, retryAfterSeconds: retryAfterSeconds));

/// A running duel; the flags follow what the server would allow.
DuelItem duelItemOf({
  String duelId = duelIdA,
  DuelType type = DuelType.friendly,
  DuelStatus status = DuelStatus.active,
  InvitationDirection direction = InvitationDirection.outgoing,
  DuelOpponent opponent = opponentB,
  DuelProgress own = DuelProgress.notStarted,
  bool opponentCompleted = false,
  bool? canStart,
  bool? canAccept,
}) {
  final isPending = status == DuelStatus.pendingAcceptance;
  final isRanked = type == DuelType.ranked;
  final isIncoming = direction == InvitationDirection.incoming;
  return DuelItem(
    duelId: duelId,
    type: type,
    courseId: 'anayasa-hukuku',
    status: status,
    direction: isRanked ? null : direction,
    opponent: opponent,
    ownProgress: own,
    opponentCompleted: opponentCompleted,
    invitationExpiresAt: isRanked
        ? null
        : duelT0.add(const Duration(hours: 24)),
    completionDeadlineAt: isPending
        ? null
        : duelT0.add(const Duration(hours: 24)),
    canStartOrResume:
        canStart ??
        (own != DuelProgress.completed && !(isPending && isIncoming)),
    canAccept: canAccept ?? (isPending && isIncoming),
    canReject: isPending && isIncoming,
    canCancelInvitation: isPending && !isIncoming,
  );
}

DuelItem invitationOf({
  String duelId = duelIdA,
  DuelOpponent opponent = opponentB,
  bool? canAccept,
}) => duelItemOf(
  duelId: duelId,
  status: DuelStatus.pendingAcceptance,
  direction: InvitationDirection.incoming,
  opponent: opponent,
  canAccept: canAccept,
);

/// The own search in [status]; only a matched one names its duel.
RankedQueue queueOf(RankedQueueStatus status) => RankedQueue(
  status: status,
  request: RankedRequest(
    requestId: 'request-1',
    courseId: 'anayasa-hukuku',
    leagueTier: LeagueTier.sulh,
    expiresAt: duelT0.add(const Duration(hours: 24)),
  ),
  matchedDuelId: status == RankedQueueStatus.matched ? duelIdA : null,
);

DuelLobby lobbyOf({
  List<DuelItem> incoming = const [],
  String? cursor,
  List<DuelItem> outgoing = const [],
  List<DuelItem> active = const [],
  DuelItem? activeRanked,
  RankedQueue queue = RankedQueue.empty,
  int? used,
}) => DuelLobby(
  incoming: incoming,
  incomingNextCursor: cursor,
  outgoing: outgoing,
  active: active,
  activeRanked: activeRanked,
  queue: queue,
  friendlyUsedCount: used ?? outgoing.length + active.length,
  friendlyLimit: 3,
);

DuelQuestion duelQuestionOf(int index, {String? stem, String? optionText}) =>
    DuelQuestion(
      questionId: 'question-$index',
      versionId: 'version-$index',
      stem: stem ?? 'Düello sorusu ${index + 1}',
      options: [
        for (final key in OptionKey.values)
          DuelOption(key: key, text: optionText ?? 'Seçenek ${key.letter}'),
      ],
    );

/// A state between two questions.
DuelState betweenOf(int index, {DuelItem? item}) => DuelState(
  duelId: duelIdA,
  status: item?.status ?? DuelStatus.active,
  ownProgress: index == 0 ? DuelProgress.notStarted : DuelProgress.inProgress,
  phase: index == 0 ? QuestionPhase.notStarted : QuestionPhase.betweenQuestions,
  currentIndex: index,
  answeredCount: index,
  opponentCompleted: item?.opponentCompleted ?? false,
  deadlineAt: duelT0.add(const Duration(hours: 24)),
  window: null,
  question: null,
  item: item ?? duelItemOf(),
  serverTime: duelT0,
);

/// An open question with [secondsLeft] of its [length] on the server.
DuelState openOf(
  int index, {
  int secondsLeft = 30,
  int length = 30,
  DuelItem? item,
  DuelQuestion? question,
  bool isHidden = false,
}) {
  final deadline = duelT0.add(Duration(seconds: secondsLeft));
  return DuelState(
    duelId: duelIdA,
    status: item?.status ?? DuelStatus.active,
    ownProgress: DuelProgress.inProgress,
    phase: QuestionPhase.open,
    currentIndex: index,
    answeredCount: index,
    opponentCompleted: false,
    deadlineAt: duelT0.add(const Duration(hours: 24)),
    window: QuestionWindow(
      startedAt: deadline.subtract(Duration(seconds: length)),
      deadlineAt: deadline,
    ),
    question: isHidden ? null : question ?? duelQuestionOf(index),
    item: item ?? duelItemOf(own: DuelProgress.inProgress),
    serverTime: duelT0,
  );
}

DuelState expiredOf(int index) => DuelState(
  duelId: duelIdA,
  status: DuelStatus.active,
  ownProgress: DuelProgress.inProgress,
  phase: QuestionPhase.expired,
  currentIndex: index,
  answeredCount: index,
  opponentCompleted: false,
  deadlineAt: duelT0.add(const Duration(hours: 24)),
  window: QuestionWindow(
    startedAt: duelT0.subtract(const Duration(seconds: 31)),
    deadlineAt: duelT0.subtract(const Duration(seconds: 1)),
  ),
  question: null,
  item: duelItemOf(own: DuelProgress.inProgress),
  serverTime: duelT0,
);

DuelState completedOf({
  DuelStatus status = DuelStatus.active,
  bool opponentCompleted = false,
}) => DuelState(
  duelId: duelIdA,
  status: status,
  ownProgress: DuelProgress.completed,
  phase: null,
  currentIndex: 4,
  answeredCount: 5,
  opponentCompleted: opponentCompleted,
  deadlineAt: duelT0.add(const Duration(hours: 24)),
  window: null,
  question: null,
  item: duelItemOf(
    status: status,
    own: DuelProgress.completed,
    opponentCompleted: opponentCompleted,
  ),
  serverTime: duelT0,
);

DuelState terminalOf([DuelStatus status = DuelStatus.resolved]) => DuelState(
  duelId: duelIdA,
  status: status,
  ownProgress: DuelProgress.completed,
  phase: null,
  currentIndex: 4,
  answeredCount: 5,
  opponentCompleted: true,
  deadlineAt: null,
  window: null,
  question: null,
  item: null,
  serverTime: duelT0,
);

DuelScore duelScoreOf(int correct, int wrong, [int blank = 0]) =>
    DuelScore(correct: correct, wrong: wrong, blank: blank);

DuelResult duelResultOf({
  DuelType type = DuelType.friendly,
  int? lpDelta,
  DuelOutcome outcome = DuelOutcome.win,
  DuelResolution resolution = DuelResolution.normal,
  DuelScore? own,
  DuelScore? opponent,
  bool isOpponentGone = false,
}) => DuelResult(
  duelId: duelIdA,
  type: type,
  status: DuelStatus.resolved,
  resolution: resolution,
  outcome: outcome,
  own: own ?? duelScoreOf(4, 1),
  opponent: isOpponentGone ? null : opponent ?? duelScoreOf(2, 3),
  lpDelta: lpDelta,
  resolvedAt: duelT0,
  canReview: true,
  cancellation: null,
);

DuelResult cancelledOf(DuelCancellation reason) => DuelResult(
  duelId: duelIdA,
  type: DuelType.friendly,
  status: DuelStatus.cancelled,
  resolution: null,
  outcome: null,
  own: null,
  opponent: null,
  lpDelta: null,
  resolvedAt: duelT0,
  canReview: false,
  cancellation: reason,
);

DuelHistoryItem historyItemOf({
  String duelId = duelIdA,
  String? username = 'bora_test',
  DuelOutcome? outcome = DuelOutcome.win,
  DuelResolution resolution = DuelResolution.normal,
  int? lpDelta,
}) => DuelHistoryItem(
  duelId: duelId,
  type: lpDelta == null ? DuelType.friendly : DuelType.ranked,
  courseId: 'anayasa-hukuku',
  status: outcome == null ? DuelStatus.cancelled : DuelStatus.resolved,
  opponentUsername: username,
  resolvedAt: duelT0,
  outcome: outcome,
  resolution: outcome == null ? null : resolution,
  lpDelta: lpDelta,
);

DuelHistory historyOf(List<DuelHistoryItem> items, {String? cursor}) =>
    DuelHistory(items: items, nextCursor: cursor);

/// The right option is always A.
AvailableDuelAnswer reviewedOf(int index, OptionKey? selected) =>
    AvailableDuelAnswer(
      index,
      question: duelQuestionOf(index),
      selected: selected,
      result: switch (selected) {
        null => AnswerResult.blank,
        OptionKey.a => AnswerResult.correct,
        _ => AnswerResult.wrong,
      },
      correct: OptionKey.a,
      explanation: 'Onaylı açıklama',
      sources: const [DuelSource(name: 'Anayasa m. 13', version: 'v1')],
    );

/// Answers with the set results and records every call. A script list is
/// used up one by one, and its last entry stays. A set [gate] holds the
/// following answers back.
final class FakeDuelRepository implements DuelRepository {
  List<Result<DuelLobby>> lobbies = [Success(lobbyOf())];
  List<Result<DuelOpponent>> opponents = [const Success(opponentB)];
  List<Result<DuelItem>> created = [
    Success(duelItemOf(status: DuelStatus.pendingAcceptance)),
  ];
  List<Result<DuelItem>> decided = [Success(duelItemOf())];
  List<Result<DuelState>> states = [Success(betweenOf(0))];
  List<Result<DuelState>> opened = [Success(openOf(0))];
  List<Result<DuelState>> synced = [Success(betweenOf(1))];

  /// Null locks whatever was asked.
  List<Result<DuelLock>?> locks = [null];
  List<Result<DuelResult>> results = [Success(duelResultOf())];
  List<Result<DuelHistory>> histories = [Success(historyOf(const []))];
  List<Result<List<ReviewedDuelAnswer>>> reviews = [
    Success([
      for (var index = 0; index < 4; index++) reviewedOf(index, OptionKey.a),
      reviewedOf(4, OptionKey.b),
    ]),
  ];
  List<Result<RankedQueue>> joined = [
    Success(queueOf(RankedQueueStatus.waiting)),
  ];
  List<Result<RankedQueue>> queues = [const Success(RankedQueue.empty)];
  List<Result<RankedQueue>> left = [
    Success(queueOf(RankedQueueStatus.cancelled)),
  ];
  Completer<void>? gate;

  final List<String> calls = [];

  int count(String name) => calls.where((call) => call.startsWith(name)).length;

  String last(String name) =>
      calls.lastWhere((call) => call.startsWith(name), orElse: () => '');

  Future<T> _answer<T>(String call, List<T> script) async {
    calls.add(call);
    final result = script.length > 1 ? script.removeAt(0) : script.single;
    await gate?.future;
    return result;
  }

  @override
  Future<Result<DuelLobby>> getLobby(String? incomingCursor) =>
      _answer('lobby $incomingCursor', lobbies);

  @override
  Future<Result<DuelOpponent>> findOpponent(String username) =>
      _answer('find $username', opponents);

  @override
  Future<Result<DuelItem>> createInvitation({
    required String operationId,
    required DuelOpponent opponent,
    required String courseId,
  }) => _answer('create ${opponent.userId} $courseId $operationId', created);

  @override
  Future<Result<DuelItem>> respondToInvitation({
    required String operationId,
    required String duelId,
    required bool isAccepted,
  }) => _answer(
    '${isAccepted ? 'accept' : 'reject'} $duelId $operationId',
    decided,
  );

  @override
  Future<Result<DuelItem>> cancelInvitation({
    required String operationId,
    required String duelId,
  }) => _answer('withdraw $duelId $operationId', decided);

  @override
  Future<Result<DuelState>> getState(String duelId) =>
      _answer('state $duelId', states);

  @override
  Future<Result<DuelState>> openQuestion({
    required String operationId,
    required String duelId,
    required int questionIndex,
  }) => _answer('open $questionIndex $operationId', opened);

  @override
  Future<Result<DuelLock>> submitAnswer({
    required String operationId,
    required String duelId,
    required int questionIndex,
    required DuelQuestion question,
    required OptionKey selected,
  }) async {
    final lock = await _answer<Result<DuelLock>?>(
      'submit $questionIndex ${selected.letter} $operationId',
      locks,
    );
    return lock ??
        Success(
          DuelLock(
            questionIndex: questionIndex,
            selected: selected,
            nextQuestionIndex: questionIndex == 4 ? null : questionIndex + 1,
          ),
        );
  }

  @override
  Future<Result<DuelState>> syncState({
    required String operationId,
    required String duelId,
  }) => _answer('sync $operationId', synced);

  @override
  Future<Result<DuelResult>> getResult(String duelId) =>
      _answer('result $duelId', results);

  @override
  Future<Result<DuelHistory>> getHistory(String? cursor) =>
      _answer('history $cursor', histories);

  @override
  Future<Result<RankedQueue>> joinQueue({
    required String operationId,
    required String courseId,
  }) => _answer('join $courseId $operationId', joined);

  @override
  Future<Result<RankedQueue>> getQueue() => _answer('queue', queues);

  @override
  Future<Result<RankedQueue>> leaveQueue({
    required String operationId,
    required String requestId,
  }) => _answer('leave $requestId $operationId', left);

  @override
  Future<Result<List<ReviewedDuelAnswer>>> getReview(String duelId) =>
      _answer('review $duelId', reviews);
}
