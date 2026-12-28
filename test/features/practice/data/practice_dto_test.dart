import 'dart:async';

import 'package:cloud_functions/cloud_functions.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/features/practice/data/mappers/practice_failure_mapper.dart';
import 'package:karine_app/features/practice/data/mappers/practice_mapper.dart';
import 'package:karine_app/features/practice/domain/entities/practice_review.dart';
import 'package:karine_app/features/practice/domain/entities/practice_session.dart';

typedef _Json = Map<String, Object?>;

const _id = '11111111-1111-4111-8111-111111111111';
const _operation = '22222222-2222-4222-8222-222222222222';
const _time = '2026-01-15T09:00:00.000Z';

const _Json _summary = {
  'sessionId': _id,
  'courseId': 'anayasa-hukuku',
  'topicId': null,
  'requestedCount': 5,
  'actualCount': 3,
  'excludedQuestionIndexes': <Object?>[],
  'excludedCount': 0,
  'evaluatedCount': 3,
  'cancellationReason': null,
  'status': 'ACTIVE',
  'answeredCount': 1,
  'correctCount': 1,
  'wrongCount': 0,
  'blankCount': 0,
};
final _Json _question = {
  'questionId': 'question-1',
  'versionId': 'version-1',
  'stem': 'Soru kökü',
  'options': [
    for (final key in ['A', 'B', 'C', 'D', 'E']) {'key': key, 'text': 'x $key'},
  ],
};
const _Json _locked = {
  'selectedOptionKey': 'B',
  'result': 'WRONG',
  'correctOptionKey': 'A',
  'explanation': 'Açıklama',
  'sources': [
    {'name': 'Kaynak', 'version': '1'},
  ],
  'aiAvailable': false,
  'lockedAt': _time,
};
final _Json _open = {
  ..._summary,
  'currentIndex': 1,
  'questionPhase': 'OPEN',
  'currentQuestion': _question,
  'lockedAnswer': null,
};
const _Json _submitted = {
  'sessionId': _id,
  'questionIndex': 1,
  'lockedAnswer': _locked,
  'answeredCount': 2,
  'correctCount': 1,
  'wrongCount': 1,
  'blankCount': 0,
};
final _Json _item = {
  ..._summary,
  'status': 'COMPLETED',
  'answeredCount': 3,
  'wrongCount': 1,
  'blankCount': 1,
  'accuracyPercent': 33,
  'createdAt': _time,
  'finishedAt': _time,
};
final _Json _answer = {
  'questionIndex': 0,
  ..._question,
  'lockedAnswer': _locked,
  'contentStatus': 'AVAILABLE',
};
final _Json _withdrawn = {
  ..._answer,
  'questionIndex': 1,
  'stem': null,
  'options': null,
  'lockedAnswer': null,
  'contentStatus': 'CONTENT_WITHDRAWN',
};

_Json _with(_Json json, _Json change) => {...json, ...change};

void _refuses(void Function(_Json json) parse, Iterable<_Json> broken) {
  for (final json in broken) {
    expect(() => parse(json), throwsFormatException, reason: '$json');
  }
}

SubmittedAnswer _parseSubmitted(_Json json) => parseSubmittedAnswer(
  json,
  sessionId: _id,
  questionIndex: 1,
  selected: OptionKey.b,
);

FirebaseFunctionsException _callableError(String code, Object? details) =>
    // ignore: invalid_use_of_protected_member
    FirebaseFunctionsException(code: code, message: 'x', details: details);

void main() {
  const _Json courses = {
    'courseId': null,
    'courses': [
      {
        'courseId': 'a',
        'name': 'Anayasa',
        'displayOrder': 1,
        'eligibleQuestionCount': 5,
      },
    ],
    'topics': <Object?>[],
    'allTopicsEligibleQuestionCount': null,
  };
  const _Json topics = {
    'courseId': 'a',
    'courses': <Object?>[],
    'topics': [
      {
        'topicId': 't1',
        'name': 'Genel',
        'displayOrder': 1,
        'eligibleQuestionCount': 3,
      },
      {
        'topicId': 't2',
        'name': 'Diğer',
        'displayOrder': 2,
        'eligibleQuestionCount': 2,
      },
    ],
    'allTopicsEligibleQuestionCount': 5,
  };

  test('reads both catalog answers', () {
    final course = parseCourseCatalog(courses).courses.single;
    expect(
      (course.courseId, course.name, course.eligibleQuestionCount),
      ('a', 'Anayasa', 5),
    );
    final catalog = parseTopicCatalog(topics, courseId: 'a');
    expect(
      [for (final topic in catalog.topics) topic.name],
      ['Genel', 'Diğer'],
    );
    expect(catalog.questionCountOf(null), 5);
    expect(catalog.questionCountOf('t2'), 2);
    expect(catalog.questionCountOf('missing'), 0);
  });

  test('refuses a broken catalog', () {
    _refuses(parseCourseCatalog, [
      _with(courses, {'courseId': 'a'}),
      _with(courses, {'extra': 1}),
      _with(courses, {'courses': null}),
      _with(courses, {'allTopicsEligibleQuestionCount': 0}),
      _with(courses, {
        'courses': [
          ...courses['courses']! as List<Object?>,
          ...courses['courses']! as List<Object?>,
        ],
      }),
      for (final change in <_Json>[
        {'name': ''},
        {'eligibleQuestionCount': -1},
        {'eligibleQuestionCount': 1.5},
        {'displayOrder': null},
      ])
        _with(courses, {
          'courses': [
            {
              ...(courses['courses']! as List<Object?>).single! as _Json,
              ...change,
            },
          ],
        }),
    ]);
    _refuses((json) => parseTopicCatalog(json, courseId: 'a'), [
      _with(topics, {'courseId': 'b'}),
      _with(topics, {'allTopicsEligibleQuestionCount': 4}),
      _with(topics, {'allTopicsEligibleQuestionCount': null}),
      _with(topics, {'courses': courses['courses']}),
    ]);
  });

  test('reads an open, a locked and an ended session', () {
    final open = parsePracticeSession(_open);
    expect(open.isOpen, isTrue);
    expect(open.currentIndex, 1);
    expect(open.isLastQuestion, isFalse);
    expect(
      open.question!.options.map((option) => option.key),
      OptionKey.values,
    );
    expect(open.summary.topicId, isNull);

    final locked = parsePracticeSession(
      _with(_open, {'questionPhase': 'LOCKED', 'lockedAnswer': _locked}),
    );
    expect(locked.isOpen, isFalse);
    expect(locked.lockedAnswer!.result, AnswerResult.wrong);
    expect(locked.lockedAnswer!.lockedAt, DateTime.utc(2026, 1, 15, 9));
    expect(locked.lockedAnswer!.sources.single.name, 'Kaynak');

    final excluded = parsePracticeSession(
      _with(_open, {
        'excludedQuestionIndexes': [2],
        'excludedCount': 1,
        'evaluatedCount': 2,
      }),
    );
    expect(excluded.isLastQuestion, isTrue);

    final ended = parsePracticeSession(
      _with(_open, {
        'status': 'CANCELLED',
        'cancellationReason': 'CONTENT_WITHDRAWN',
        'excludedQuestionIndexes': [0, 1, 2],
        'excludedCount': 3,
        'evaluatedCount': 0,
        'answeredCount': 0,
        'correctCount': 0,
        'questionPhase': null,
        'currentQuestion': null,
      }),
    );
    expect(ended.isActive, isFalse);
    expect(
      ended.summary.cancellationReason,
      CancellationReason.contentWithdrawn,
    );
  });

  test('refuses a broken or contradictory session', () {
    _refuses(parsePracticeSession, [
      {..._open}..remove('currentIndex'),
      for (final change in <_Json>[
        // An open question must never carry its solution.
        {'lockedAnswer': _locked},
        {'questionPhase': 'LOCKED'},
        {'questionPhase': null},
        {'currentQuestion': null},
        {
          'currentQuestion': {..._question, 'correctOptionKey': 'A'},
        },
        {
          'currentQuestion': {
            ..._question,
            'options': (_question['options']! as List<Object?>).reversed
                .toList(),
          },
        },
        {
          'currentQuestion': {
            ..._question,
            'options': (_question['options']! as List<Object?>)
                .take(4)
                .toList(),
          },
        },
        {'correctOptionKey': 'A'},
        {'currentIndex': 3},
        {'currentIndex': -1},
        {'sessionId': 'session-1'},
        {'status': 'PAUSED'},
        {'status': 'COMPLETED'},
        {'topicId': ''},
        {'requestedCount': 7},
        {'actualCount': 6},
        {'actualCount': 0},
        {'answeredCount': 2},
        {'correctCount': 4, 'answeredCount': 4},
        {'evaluatedCount': 2},
        {'excludedCount': 1},
        {
          'excludedQuestionIndexes': [1],
          'excludedCount': 1,
          'evaluatedCount': 2,
        },
        {
          'excludedQuestionIndexes': [2, 2],
          'excludedCount': 2,
          'evaluatedCount': 2,
        },
        {'cancellationReason': 'CONTENT_WITHDRAWN'},
        {'cancellationReason': 'OTHER'},
      ])
        _with(_open, change),
    ]);
  });

  test('accepts only the answer to its own request', () {
    final submitted = _parseSubmitted(_submitted);
    expect(submitted.lockedAnswer.selected, OptionKey.b);
    expect(submitted.counts.answered, 2);

    _refuses(_parseSubmitted, [
      for (final change in <_Json>[
        {'sessionId': _operation},
        {'questionIndex': 0},
        {'answeredCount': 1},
        {'lockedAnswer': null},
        for (final locked in <_Json>[
          {'selectedOptionKey': 'C'},
          {'selectedOptionKey': 'F'},
          {'selectedOptionKey': null},
          {'result': 'CORRECT'},
          {'result': 'BLANK'},
          {'correctOptionKey': 'B'},
          {'explanation': ''},
          {'aiAvailable': 'false'},
          {'lockedAt': '2026-01-15'},
          {
            'sources': [
              {'name': 'Kaynak'},
            ],
          },
        ])
          {
            'lockedAnswer': {..._locked, ...locked},
          },
      ])
        _with(_submitted, change),
    ]);
  });

  test('reads the history and its cursor', () {
    final page = parsePracticeHistory({
      'items': [_item],
      'nextCursor': _id,
    });
    expect(page.items.single.accuracyPercent, 33);
    expect(page.nextCursor, _id);
    _refuses(parsePracticeHistory, [
      {
        'items': [_item],
        'nextCursor': _operation,
      },
      {'items': <Object?>[], 'nextCursor': _id},
      {'items': List.filled(21, _item), 'nextCursor': null},
      for (final change in <_Json>[
        {'accuracyPercent': null},
        {'accuracyPercent': 101},
        {'status': 'ABANDONED'},
        {'status': 'ACTIVE', 'accuracyPercent': null},
        {'finishedAt': null},
        {'answeredCount': 2, 'blankCount': 0},
      ])
        {
          'items': [_with(_item, change)],
          'nextCursor': null,
        },
    ]);
  });

  test('reads a review and hides withdrawn content', () {
    final review = parsePracticeReview({
      ..._item,
      'answers': [_answer, _withdrawn],
    }, sessionId: _id);
    expect(review.answerAt(0), isA<AvailableAnswer>());
    expect(review.answerAt(1), isA<WithdrawnAnswer>());
    expect(review.answerAt(2), isNull);

    _refuses((json) => parsePracticeReview(json, sessionId: _id), [
      for (final answers in [
        [_answer, _answer],
        [_withdrawn, _answer],
        [
          _with(_answer, {'questionIndex': 3}),
        ],
        [
          _with(_answer, {'contentStatus': 'OTHER'}),
        ],
        [
          _with(_answer, {'lockedAnswer': null}),
        ],
        [
          _with(_withdrawn, {'stem': 'Soru kökü'}),
        ],
        [
          _with(_withdrawn, {'lockedAnswer': _locked}),
        ],
      ])
        {..._item, 'answers': answers},
    ]);
    expect(
      () => parsePracticeReview({
        ..._item,
        'answers': <Object?>[],
      }, sessionId: _operation),
      throwsFormatException,
    );
  });

  test('maps the practice errors and the own running session', () {
    _Json details(String code, [_Json extra = const {}]) => {
      'appCode': code,
      'operationId': _operation,
      'fieldErrors': <String, Object?>{},
      'retryAfterSeconds': null,
      ...extra,
    };
    AppErrorCode codeOf(_Json details) => mapPracticeFailure(
      _callableError('failed-precondition', details),
      operationId: _operation,
    ).code;

    for (final (wire, code) in [
      ('NO_ELIGIBLE_QUESTIONS', AppErrorCode.noEligibleQuestions),
      ('ANSWER_ALREADY_LOCKED', AppErrorCode.answerAlreadyLocked),
      ('CONTENT_WITHDRAWN', AppErrorCode.contentWithdrawn),
      ('INVALID_STATE', AppErrorCode.invalidState),
    ]) {
      expect(codeOf(details(wire)), code);
      // No other error may name a resource.
      expect(
        codeOf(details(wire, {'sessionId': _id})),
        AppErrorCode.unexpected,
      );
    }
    final active = mapPracticeFailure(
      _callableError(
        'failed-precondition',
        details('ACTIVE_PRACTICE_EXISTS', {'sessionId': _id}),
      ),
      operationId: _operation,
    );
    expect(active.code, AppErrorCode.activePracticeExists);
    expect(active.activeSessionId, _id);
    for (final extra in <_Json>[
      {},
      {'sessionId': 'x'},
      {'sessionId': null},
    ]) {
      expect(
        codeOf(details('ACTIVE_PRACTICE_EXISTS', extra)),
        AppErrorCode.unexpected,
      );
    }
  });

  test('maps local problems without their text', () {
    AppErrorCode codeOf(Exception error) =>
        mapPracticeFailure(error, operationId: null).code;
    expect(
      codeOf(_callableError('unavailable', null)),
      AppErrorCode.networkUnavailable,
    );
    expect(
      codeOf(_callableError('unknown', null)),
      AppErrorCode.networkUnavailable,
    );
    expect(codeOf(TimeoutException('x')), AppErrorCode.timeout);
    expect(codeOf(const FormatException('x')), AppErrorCode.invalidResponse);
    expect(codeOf(PlatformException(code: 'x')), AppErrorCode.unexpected);
  });
}
