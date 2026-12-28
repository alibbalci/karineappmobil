import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/firebase/callable_envelope.dart';
import 'package:karine_app/core/firebase/callable_failure.dart';
import 'package:karine_app/features/duel/data/mappers/duel_mapper.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';
import 'package:karine_app/features/duel/domain/entities/duel_state.dart';
import 'package:karine_app/features/duel/domain/entities/ranked_queue.dart';

typedef _Json = Map<String, Object?>;

const _id = '33333333-3333-4333-8333-333333333333';
const _operation = '22222222-2222-4222-8222-222222222222';
const _start = '2026-01-15T09:00:00.000Z';
const _end = '2026-01-15T09:00:30.000Z';
const _tomorrow = '2026-01-16T09:00:00.000Z';
final _now = DateTime.utc(2026, 1, 15, 9, 0, 5);

const _Json _opponent = {
  'userId': 'uid-b',
  'username': 'bora_test',
  'avatarPath': null,
  'leagueTier': 'SULH',
  'title': 'STAJYER',
};
const _Json _active = {
  'duelId': _id,
  'type': 'FRIENDLY',
  'courseId': 'anayasa-hukuku',
  'status': 'ACTIVE',
  'invitationDirection': 'OUTGOING',
  'opponent': _opponent,
  'ownProgress': 'IN_PROGRESS',
  'opponentCompleted': false,
  'invitationExpiresAt': _tomorrow,
  'completionDeadlineAt': _tomorrow,
  'cancellationReason': null,
  'canStartOrResume': true,
  'canAccept': false,
  'canReject': false,
  'canCancelInvitation': false,
};
final _Json _ranked = {
  ..._active,
  'type': 'RANKED',
  'invitationDirection': null,
  'invitationExpiresAt': null,
};
const _Json _waiting = {
  'status': 'WAITING',
  'requestId': '55555555-5555-4555-8555-555555555555',
  'courseId': 'anayasa-hukuku',
  'leagueTier': 'SULH',
  'requestedAt': _start,
  'expiresAt': _tomorrow,
  'matchedDuelId': null,
};
final _Json _incoming = {
  ..._active,
  'duelId': '44444444-4444-4444-8444-444444444444',
  'status': 'PENDING_ACCEPTANCE',
  'invitationDirection': 'INCOMING',
  'ownProgress': 'NOT_STARTED',
  'completionDeadlineAt': null,
  'canStartOrResume': false,
  'canAccept': true,
  'canReject': true,
};
final _Json _lobby = {
  'incomingInvites': [_incoming],
  'incomingNextCursor': null,
  'outgoingInvites': <Object?>[],
  'activeFriendly': [_active],
  'activeRanked': null,
  'rankedQueue': {
    'status': 'NONE',
    'requestId': null,
    'courseId': null,
    'leagueTier': null,
    'requestedAt': null,
    'expiresAt': null,
    'matchedDuelId': null,
  },
  'friendlyUsedCount': 1,
  'friendlyLimit': 3,
};
final _Json _question = {
  'questionId': 'question-1',
  'versionId': 'version-1',
  'stem': 'Soru kökü',
  'options': [
    for (final key in ['A', 'B', 'C', 'D', 'E']) {'key': key, 'text': 'x $key'},
  ],
};
final _Json _open = {
  'duelId': _id,
  'duelStatus': 'ACTIVE',
  'ownStatus': 'IN_PROGRESS',
  'questionPhase': 'QUESTION_OPEN',
  'currentIndex': 1,
  'answeredCount': 1,
  'totalQuestions': 5,
  'opponentCompleted': false,
  'effectiveDuelDeadlineAt': _tomorrow,
  'questionStartedAt': _start,
  'questionDeadlineAt': _end,
  'currentQuestion': _question,
  'lobbyItem': _active,
};
final _Json _ended = {
  ..._open,
  'duelStatus': 'RESOLVED',
  'ownStatus': 'COMPLETED',
  'questionPhase': null,
  'currentIndex': 4,
  'answeredCount': 5,
  'effectiveDuelDeadlineAt': null,
  'questionStartedAt': null,
  'questionDeadlineAt': null,
  'currentQuestion': null,
  'lobbyItem': null,
};
const _Json _lock = {
  'duelId': _id,
  'questionIndex': 1,
  'locked': true,
  'selectedOptionKey': 'B',
  'answeredCount': 2,
  'ownStatus': 'IN_PROGRESS',
  'nextQuestionIndex': 2,
};
const _Json _result = {
  'duelId': _id,
  'type': 'FRIENDLY',
  'status': 'RESOLVED',
  'resolutionType': 'NORMAL',
  'outcome': 'WIN',
  'own': {
    'answeredCount': 5,
    'correctCount': 4,
    'wrongCount': 1,
    'blankCount': 0,
  },
  'opponent': {
    'answeredCount': 5,
    'correctCount': 2,
    'wrongCount': 3,
    'blankCount': 0,
  },
  'lpDelta': 0,
  'seasonId': null,
  'resolvedAt': _start,
  'canReview': true,
  'cancellationReason': null,
};
final _Json _cancelled = {
  ..._result,
  'status': 'CANCELLED',
  'resolutionType': null,
  'outcome': null,
  'own': null,
  'opponent': null,
  'canReview': false,
  'cancellationReason': 'INVITE_REJECTED',
};
const _Json _historyItem = {
  'duelId': _id,
  'type': 'FRIENDLY',
  'courseId': 'anayasa-hukuku',
  'status': 'RESOLVED',
  'opponent': {
    'isDeleted': false,
    'userId': 'uid-b',
    'username': 'bora_test',
    'avatarPath': null,
    'title': 'STAJYER',
  },
  'createdAt': _start,
  'resolvedAt': _end,
  'outcome': 'WIN',
  'resolutionType': 'NORMAL',
  'lpDelta': 0,
  'canReview': true,
};
final _Json _answer = {
  'questionIndex': 0,
  ..._question,
  'contentStatus': 'AVAILABLE',
  'selectedOptionKey': 'B',
  'result': 'WRONG',
  'correctOptionKey': 'A',
  'explanation': 'Açıklama',
  'sources': [
    {'name': 'Kaynak', 'version': '1'},
  ],
  'aiAvailable': true,
};
const _Json _withdrawn = {
  'questionIndex': 1,
  'questionId': 'question-2',
  'versionId': 'version-2',
  'stem': null,
  'options': null,
  'contentStatus': 'CONTENT_WITHDRAWN',
  'selectedOptionKey': null,
  'result': null,
  'correctOptionKey': null,
  'explanation': null,
  'sources': null,
  'aiAvailable': false,
};

DuelState _state(_Json data) =>
    parseDuelState(data, duelId: _id, serverTime: _now);

DuelLock _lockOf(_Json data) =>
    parseDuelLock(data, duelId: _id, questionIndex: 1, selected: OptionKey.b);

/// Every mutation of [valid] must be refused; so must a missing and an extra
/// field.
void _expectStrict(
  Object? Function(_Json data) parse,
  _Json valid,
  List<_Json> mutations,
) {
  parse(valid);
  for (final data in [
    ...mutations.map((mutation) => {...valid, ...mutation}),
    {...valid, 'extra': 1},
    for (final name in valid.keys) {...valid}..remove(name),
  ]) {
    expect(() => parse(data), throwsFormatException, reason: '$data');
  }
}

void main() {
  test('reads the lobby and refuses anything else', () {
    final lobby = parseDuelLobby(_lobby);
    expect(lobby.incoming.single.canAccept, isTrue);
    expect(lobby.incoming.single.completionDeadlineAt, isNull);
    expect(lobby.active.single.opponent.username, 'bora_test');
    expect(lobby.active.single.completionDeadlineAt, isNotNull);
    expect(lobby.isFull, isFalse);

    _expectStrict(parseDuelLobby, _lobby, [
      {
        'incomingInvites': [_active],
      },
      {
        'outgoingInvites': [_incoming],
      },
      {
        'activeFriendly': [_active, _active],
      },
      {
        'activeFriendly': [
          {..._active, 'type': 'RANKED'},
        ],
      },
      {
        'activeFriendly': [
          {..._active, 'score': 3},
        ],
      },
      {'activeRanked': _active},
      {
        'rankedQueue': {
          ..._lobby['rankedQueue']! as _Json,
          'status': 'WAITING',
        },
      },
      {
        'rankedQueue': {..._lobby['rankedQueue']! as _Json, 'courseId': 'x'},
      },
      {'incomingNextCursor': 'not-a-uuid'},
      {'friendlyUsedCount': -1},
    ]);
  });

  // API-DUEL-LOBBY-TC-001, UI-DUEL-TC-009
  test('reads a ranked duel and the own search', () {
    final lobby = parseDuelLobby({
      ..._lobby,
      'activeFriendly': <Object?>[],
      'activeRanked': _ranked,
      'rankedQueue': {..._waiting, 'status': 'MATCHED', 'matchedDuelId': _id},
    });
    expect(lobby.activeRanked?.type, DuelType.ranked);
    expect(lobby.running, [lobby.activeRanked]);
    expect(lobby.queue.matchedDuelId, _id);
    _expectStrict(parseDuelItem, _ranked, [
      {'type': 'FRIENDLY'},
      {'invitationDirection': 'OUTGOING'},
      {'invitationExpiresAt': _tomorrow},
      {'status': 'PENDING_ACCEPTANCE', 'completionDeadlineAt': null},
      {'canCancelInvitation': true},
      {'canAccept': true},
    ]);

    expect(parseRankedQueue(_waiting).isWaiting, isTrue);
    for (final status in ['CANCELLED', 'EXPIRED']) {
      expect(
        parseRankedQueue({..._waiting, 'status': status}).isWaiting,
        isFalse,
      );
    }
    expect(
      parseRankedQueue(_lobby['rankedQueue']).status,
      RankedQueueStatus.none,
    );
    _expectStrict(parseRankedQueue, _waiting, [
      {'status': 'NONE'},
      {'status': 'SEARCHING'},
      {'status': 'MATCHED'},
      {'matchedDuelId': _id},
      {'requestId': 'x'},
      {'courseId': null},
      {'leagueTier': 'LIG'},
      {'expiresAt': _start},
    ]);
  });

  test('reads one duel and refuses contradictions', () {
    _expectStrict(parseDuelItem, _active, [
      {'duelId': 'x'},
      {'status': 'WAITING'},
      {'completionDeadlineAt': null},
      {'invitationExpiresAt': '2026-01-16'},
      {'cancellationReason': 'INVITE_REJECTED'},
      {'canAccept': true},
      {'canStartOrResume': 1},
      {
        'opponent': {..._opponent, 'email': 'x@example.test'},
      },
      {
        'opponent': {..._opponent, 'title': 'PROFESOR'},
      },
      {
        'opponent': {..._opponent, 'avatarPath': 3},
      },
    ]);
    expect(
      () => parseDuelItem({..._incoming, 'completionDeadlineAt': _tomorrow}),
      throwsFormatException,
    );
  });

  // API-DUEL-PLAY-TC-001
  test('reads the state with the server clock', () {
    final state = _state(_open);
    expect(state.serverTime, _now);
    expect(state.window?.length, const Duration(seconds: 30));
    expect(state.question?.options, hasLength(5));
    expect(state.isOverdue, isFalse);
    expect(
      parseDuelState(
        _open,
        duelId: _id,
        serverTime: DateTime.utc(2026, 1, 16, 9),
      ).isOverdue,
      isTrue,
    );
    // Hidden content during maintenance is a valid answer.
    expect(_state({..._open, 'currentQuestion': null}).question, isNull);
    expect(_state(_ended).isTerminal, isTrue);

    _expectStrict(_state, _open, [
      {'duelId': '44444444-4444-4444-8444-444444444444'},
      {'currentIndex': 5},
      {'totalQuestions': 4},
      {'answeredCount': 6},
      {'questionPhase': null},
      {'questionPhase': 'BETWEEN_QUESTIONS'},
      {'questionStartedAt': null},
      {'questionDeadlineAt': null},
      {'questionDeadlineAt': _start},
      {'effectiveDuelDeadlineAt': null},
      {'lobbyItem': null},
      {'lobbyItem': _incoming},
      {
        'currentQuestion': {..._question, 'correctOptionKey': 'A'},
      },
      {
        'currentQuestion': {
          ..._question,
          'options': (_question['options']! as List).reversed.toList(),
        },
      },
    ]);
    _expectStrict(_state, _ended, [
      {'effectiveDuelDeadlineAt': _tomorrow},
      {'lobbyItem': _active},
      {'questionPhase': 'NOT_STARTED'},
    ]);
  });

  // API-DUEL-PLAY-TC-003
  test('reads only a neutral lock for the same choice', () {
    expect(_lockOf(_lock).nextQuestionIndex, 2);
    expect(
      _lockOf({..._lock, 'ownStatus': 'COMPLETED', 'nextQuestionIndex': null})
          .nextQuestionIndex,
      isNull,
    );
    _expectStrict(_lockOf, _lock, [
      {'selectedOptionKey': 'C'},
      {'questionIndex': 0},
      {'locked': false},
      {'nextQuestionIndex': null},
      {'nextQuestionIndex': 5},
      {'result': 'CORRECT'},
    ]);
  });

  test('reads a decision and refuses an invented one', () {
    DuelResult parse(_Json data) => parseDuelResult(data, duelId: _id);
    expect(parse(_result).outcome, DuelOutcome.win);
    expect(parse(_result).own?.answered, 5);
    // The opponent's account may be gone.
    expect(parse({..._result, 'opponent': null}).opponent, isNull);
    expect(parse(_cancelled).cancellation, DuelCancellation.inviteRejected);
    _expectStrict(parse, _result, [
      {'type': 'RANKED'},
      {'status': 'ACTIVE'},
      {'outcome': null},
      {'outcome': 'DRAW', 'resolutionType': 'FORFEIT'},
      {'own': null},
      {'lpDelta': 3},
      {'seasonId': '2026-01-12'},
      {'canReview': false},
      {'cancellationReason': 'INVITE_EXPIRED'},
      {
        'own': {..._result['own']! as _Json, 'correctCount': 5},
      },
    ]);
    _expectStrict(parse, _cancelled, [
      {'cancellationReason': null},
      {'cancellationReason': 'UNKNOWN'},
      {'own': _result['own']},
      {'outcome': 'LOSS'},
    ]);
  });

  // UI-DUEL-TC-022: only the stored points of a ranked duel are shown.
  test('reads league points only as the server stored them', () {
    final _Json ranked = {
      ..._result,
      'type': 'RANKED',
      'lpDelta': 3,
      'seasonId': '2026-01-12',
    };
    DuelResult parse(_Json data) => parseDuelResult(data, duelId: _id);
    for (final (outcome, points) in [('WIN', 3), ('DRAW', 1), ('LOSS', 0)]) {
      final result = parse({...ranked, 'outcome': outcome, 'lpDelta': points});
      expect(result.lpDelta, points);
    }
    expect(parse(_result).lpDelta, isNull);
    expect(parse({..._cancelled, 'type': 'RANKED'}).lpDelta, isNull);
    _expectStrict(parse, ranked, [
      {'lpDelta': 1},
      {'lpDelta': -3},
      {'outcome': 'LOSS'},
      {'seasonId': null},
      {'seasonId': 'week-3'},
      {'type': 'FRIENDLY'},
    ]);
    final history = parseDuelHistory({
      'items': [
        {..._historyItem, 'type': 'RANKED', 'lpDelta': 3},
      ],
      'nextCursor': null,
    });
    expect(history.items.single.lpDelta, 3);
  });

  test('reads the history with a deleted opponent', () {
    _Json page(_Json item, {Object? cursor}) => {
      'items': [item],
      'nextCursor': cursor,
    };
    expect(parseDuelHistory(page(_historyItem, cursor: _id)).nextCursor, _id);
    const _Json gone = {
      'isDeleted': true,
      'userId': null,
      'username': null,
      'avatarPath': null,
      'title': null,
    };
    expect(
      parseDuelHistory(page({..._historyItem, 'opponent': gone}))
          .items
          .single
          .opponentUsername,
      isNull,
    );
    _expectStrict((item) => parseDuelHistory(page(item)), _historyItem, [
      {'status': 'ACTIVE'},
      {'lpDelta': 1},
      {'canReview': false},
      {
        'opponent': {...gone, 'username': 'bora_test'},
      },
      {
        'opponent': {..._historyItem['opponent']! as _Json, 'userId': null},
      },
    ]);
    expect(
      () => parseDuelHistory(page(_historyItem, cursor: 'x')),
      throwsFormatException,
    );
  });

  test('reads own answers and keeps withdrawn content closed', () {
    List<ReviewedDuelAnswer> parse(List<_Json> answers) =>
        parseDuelReview({'duelId': _id, 'answers': answers}, duelId: _id);
    final answers = parse([_answer, _withdrawn]);
    expect((answers.first as AvailableDuelAnswer).result, AnswerResult.wrong);
    expect(answers.last, isA<WithdrawnDuelAnswer>());
    expect(() => parse([_withdrawn, _answer]), throwsFormatException);
    _expectStrict((answer) => parse([answer]), _answer, [
      {'result': 'CORRECT'},
      {'selectedOptionKey': null},
      {'questionIndex': 5},
      {'explanation': ''},
      {'contentStatus': 'HIDDEN'},
    ]);
    _expectStrict((answer) => parse([answer]), _withdrawn, [
      {'stem': 'Eski içerik'},
      {'correctOptionKey': 'A'},
      {'aiAvailable': true},
    ]);
  });

  test('returns the server time of an envelope', () {
    final timed = parseTimedCallableData({
      'contractVersion': 1,
      'operationId': null,
      'serverTime': _end,
      'data': {'x': 1},
    }, operationId: null);
    expect(timed.serverTime, DateTime.utc(2026, 1, 15, 9, 0, 30));
    expect(timed.data, {'x': 1});
  });

  test('maps every duel error only from its own transport code', () {
    for (final (transport, code) in [
      ('not-found', AppErrorCode.opponentUnavailable),
      ('already-exists', AppErrorCode.duplicateDuel),
      ('failed-precondition', AppErrorCode.friendlyLimitReached),
      ('failed-precondition', AppErrorCode.noDuelQuestions),
      ('failed-precondition', AppErrorCode.invitationExpired),
      ('failed-precondition', AppErrorCode.questionTimeExpired),
      ('failed-precondition', AppErrorCode.resultNotReady),
      ('failed-precondition', AppErrorCode.leagueMembershipPending),
      ('failed-precondition', AppErrorCode.queueAlreadyWaiting),
      ('resource-exhausted', AppErrorCode.rateLimited),
    ]) {
      AppErrorCode map(String transport) => mapCallException(
        FirebaseFunctionsException(
          code: transport,
          message: 'raw',
          details: {
            'appCode': code.wireCode,
            'operationId': _operation,
            'fieldErrors': const <String, Object?>{},
            'retryAfterSeconds': 7,
          },
        ),
        operationId: _operation,
      ).code;
      expect(map(transport), code);
      expect(map('invalid-argument'), isNot(code));
    }
  });

  test('leads to the own ranked duel only by a valid ID', () {
    for (final code in [
      AppErrorCode.activeRankedExists,
      AppErrorCode.queueAlreadyMatched,
    ]) {
      String? duelIdOf(Object? duelId) => mapCallException(
        FirebaseFunctionsException(
          code: 'failed-precondition',
          message: 'raw',
          details: {
            'appCode': code.wireCode,
            'operationId': _operation,
            'fieldErrors': const <String, Object?>{},
            'retryAfterSeconds': null,
            'duelId': duelId,
          },
        ),
        operationId: _operation,
      ).rankedDuelId;
      expect(duelIdOf(_id), _id);
      expect(duelIdOf('x'), isNull);
    }
  });
}
