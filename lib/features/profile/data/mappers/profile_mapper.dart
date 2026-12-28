import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/core/config/player_title.dart';
import 'package:karine_app/core/firebase/callable_envelope.dart';
import 'package:karine_app/features/profile/domain/entities/achievements.dart';
import 'package:karine_app/features/profile/domain/entities/profile_overview.dart';

const _overviewKeys = {
  ...['profile', 'practice', 'friendly', 'ranked', 'streak'],
  ...['titleProgress', 'coursePerformance'],
};
const _identityKeys = {
  ...['firstName', 'lastName', 'username', 'email', 'avatarPath'],
  ...['leagueTier', 'title', 'membershipPlan'],
};
const _answerKeys = {
  ...['correctCount', 'wrongCount', 'blankCount', 'totalCount'],
  'accuracyPercent',
};
const _duelKeys = {
  ...['wins', 'draws', 'losses', 'forfeitWins', 'forfeitLosses'],
  ...['totalCount', 'winRatePercent'],
};
const _titleKeys = {
  ...['distinctCorrectCount', 'currentTitle', 'nextTitle', 'nextThreshold'],
  'remainingDistinctCorrect',
};
const _badgeKeys = {
  ...['badgeId', 'name', 'description', 'earned', 'awardedAt'],
  ...['progressValue', 'targetValue', 'progressPercent'],
};
final _dayKey = RegExp(r'^\d{4}-\d{2}-\d{2}$');

/// Every function throws [FormatException] for a missing, extra, mistyped or
/// contradictory field (PDD-11 4.3, 4.4, 9.7); nothing becomes a default.
ProfileOverview parseProfileOverview(Map<String, Object?> data) {
  final fields = parseWireMap(data, _overviewKeys);
  final identity = _identity(fields['profile']);
  final practice = parseWireMap(fields['practice'], const {
    ..._answerKeys,
    'completedSessionCount',
    'abandonedSessionCount',
  });
  final streak = parseWireMap(fields['streak'], const {
    'currentDays',
    'lastActivityDayKey',
  });
  final courses = [
    for (final value in _list(fields['coursePerformance'])) _course(value),
  ];
  _requireDistinct(courses.map((course) => course.courseId));
  final titleProgress = _titleProgress(fields['titleProgress']);
  _require(titleProgress.current == identity.title);
  return ProfileOverview(
    identity: identity,
    practice: _answers(practice),
    completedSessions: _count(practice['completedSessionCount']),
    abandonedSessions: _count(practice['abandonedSessionCount']),
    friendly: _duels(fields['friendly']),
    ranked: _duels(fields['ranked']),
    streakDays: _count(streak['currentDays']),
    lastActivityDay: _optionalDay(streak['lastActivityDayKey']),
    titleProgress: titleProgress,
    courses: courses,
  );
}

Achievements parseAchievements(Map<String, Object?> data) {
  final fields = parseWireMap(data, const {'titleProgress', 'badges'});
  _titleProgress(fields['titleProgress']);
  final badges = [for (final value in _list(fields['badges'])) _badge(value)];
  _requireDistinct(badges.map((badge) => badge.code));
  _require(badges.length == BadgeCode.values.length);
  return Achievements(badges);
}

ProfileName parseProfileName(Map<String, Object?> data) {
  final fields = parseWireMap(data, const {
    'firstName',
    'lastName',
    'updatedAt',
  });
  parseWireTime(fields['updatedAt']);
  return (
    firstName: _text(fields['firstName']),
    lastName: _text(fields['lastName']),
  );
}

ProfileIdentity _identity(Object? value) {
  final fields = parseWireMap(value, _identityKeys);
  final avatarPath = fields['avatarPath'];
  _require(avatarPath == null || avatarPath is String);
  _require(fields['membershipPlan'] == 'FREE');
  return ProfileIdentity(
    firstName: _text(fields['firstName']),
    lastName: _text(fields['lastName']),
    username: _text(fields['username']),
    email: _text(fields['email']),
    leagueTier: LeagueTier.parse(fields['leagueTier']),
    title: PlayerTitle.parse(fields['title']),
  );
}

AnswerTotals _answers(Map<String, Object?> fields) {
  final answers = AnswerTotals(
    correct: _count(fields['correctCount']),
    wrong: _count(fields['wrongCount']),
    blank: _count(fields['blankCount']),
    accuracyPercent: _optionalPercent(fields['accuracyPercent']),
  );
  _require(fields['totalCount'] == answers.total);
  _require((answers.accuracyPercent == null) == (answers.total == 0));
  return answers;
}

DuelTotals _duels(Object? value) {
  final fields = parseWireMap(value, _duelKeys);
  final duels = DuelTotals(
    wins: _count(fields['wins']),
    draws: _count(fields['draws']),
    losses: _count(fields['losses']),
    forfeitWins: _count(fields['forfeitWins']),
    forfeitLosses: _count(fields['forfeitLosses']),
    winRatePercent: _optionalPercent(fields['winRatePercent']),
  );
  _require(fields['totalCount'] == duels.total);
  _require((duels.winRatePercent == null) == (duels.total == 0));
  _require(duels.forfeitWins <= duels.wins);
  _require(duels.forfeitLosses <= duels.losses);
  return duels;
}

TitleProgress _titleProgress(Object? value) {
  final fields = parseWireMap(value, _titleKeys);
  final next = fields['nextTitle'];
  final remaining = fields['remainingDistinctCorrect'];
  final progress = TitleProgress(
    current: PlayerTitle.parse(fields['currentTitle']),
    distinctCorrect: _count(fields['distinctCorrectCount']),
    next: next == null ? null : PlayerTitle.parse(next),
    remaining: remaining == null ? null : _count(remaining),
  );
  final isHighest = progress.current == PlayerTitle.values.last;
  _require((progress.next == null) == isHighest);
  _require((progress.remaining == null) == isHighest);
  _require(isHighest || progress.next!.index == progress.current.index + 1);
  _require(fields['nextThreshold'] == progress.next?.threshold);
  return progress;
}

CoursePerformance _course(Object? value) {
  final fields = parseWireMap(value, const {
    'courseId',
    'name',
    'isActive',
    ..._answerKeys,
  });
  return CoursePerformance(
    courseId: _text(fields['courseId']),
    name: _text(fields['name']),
    isActive: _flag(fields['isActive']),
    answers: _answers(fields),
  );
}

AchievementBadge _badge(Object? value) {
  final fields = parseWireMap(value, _badgeKeys);
  final awardedAt = fields['awardedAt'];
  final badge = AchievementBadge(
    code: BadgeCode.values.firstWhere(
      (code) => code.wireName == fields['badgeId'],
      orElse: () => throw const FormatException('badge code'),
    ),
    name: _text(fields['name']),
    description: _text(fields['description']),
    awardedAt: awardedAt == null ? null : parseWireTime(awardedAt),
    progress: _count(fields['progressValue']),
    target: _count(fields['targetValue']),
    percent: _optionalPercent(fields['progressPercent']) ?? -1,
  );
  _require(_flag(fields['earned']) == badge.isEarned);
  _require(badge.percent >= 0);
  _require(badge.target > 0 && badge.progress <= badge.target);
  _require(!badge.isEarned || badge.percent == 100);
  return badge;
}

void _require(bool condition) {
  if (!condition) {
    throw const FormatException('profile data');
  }
}

void _requireDistinct(Iterable<Object> values) =>
    _require(values.toSet().length == values.length);

String _text(Object? value) => value is String && value.isNotEmpty
    ? value
    : throw const FormatException('profile text');

int _count(Object? value) => value is int && value >= 0
    ? value
    : throw const FormatException('profile number');

int? _optionalPercent(Object? value) {
  if (value == null) {
    return null;
  }
  final percent = _count(value);
  _require(percent <= 100);
  return percent;
}

bool _flag(Object? value) =>
    value is bool ? value : throw const FormatException('profile flag');

DateTime? _optionalDay(Object? value) {
  if (value == null) {
    return null;
  }
  final day = value is String && _dayKey.hasMatch(value)
      ? DateTime.tryParse('${value}T00:00:00.000Z')
      : null;
  // Parsing alone would move an impossible day into the next month.
  if (day == null || !day.toIso8601String().startsWith(value as String)) {
    throw const FormatException('profile day');
  }
  return day;
}

List<Object?> _list(Object? value) => value is List
    ? value.cast<Object?>()
    : throw const FormatException('profile list');
