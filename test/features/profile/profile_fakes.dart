import 'dart:async';

import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/core/config/player_title.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/profile/domain/entities/achievements.dart';
import 'package:karine_app/features/profile/domain/entities/profile_overview.dart';
import 'package:karine_app/features/profile/domain/repositories/profile_repository.dart';

Result<T> profileFailed<T>(
  AppErrorCode code, {
  Map<String, String> fields = const {},
}) => Failure(AppFailure(code, fieldErrors: fields));

const noAnswers = AnswerTotals(
  correct: 0,
  wrong: 0,
  blank: 0,
  accuracyPercent: null,
);

const noDuels = DuelTotals(
  wins: 0,
  draws: 0,
  losses: 0,
  forfeitWins: 0,
  forfeitLosses: 0,
  winRatePercent: null,
);

const newcomer = TitleProgress(
  current: PlayerTitle.trainee,
  distinctCorrect: 0,
  next: PlayerTitle.lawyer,
  remaining: 100,
);

ProfileOverview profileOf({
  String firstName = 'Ada',
  String lastName = 'Test',
  AnswerTotals practice = noAnswers,
  DuelTotals friendly = noDuels,
  DuelTotals ranked = noDuels,
  int streakDays = 0,
  DateTime? lastActivityDay,
  TitleProgress titleProgress = newcomer,
  List<CoursePerformance> courses = const [
    CoursePerformance(
      courseId: 'anayasa-hukuku',
      name: 'Anayasa Hukuku',
      isActive: true,
      answers: noAnswers,
    ),
  ],
}) => ProfileOverview(
  identity: ProfileIdentity(
    firstName: firstName,
    lastName: lastName,
    username: 'ada_test',
    email: 'karine_test_001@example.test',
    leagueTier: LeagueTier.asliye,
    title: titleProgress.current,
  ),
  practice: practice,
  completedSessions: 4,
  abandonedSessions: 1,
  friendly: friendly,
  ranked: ranked,
  streakDays: streakDays,
  lastActivityDay: lastActivityDay,
  titleProgress: titleProgress,
  courses: courses,
);

/// The six badges; those in [earned] have been awarded.
Achievements badgesOf({Set<BadgeCode> earned = const {}}) => Achievements([
  for (final code in BadgeCode.values)
    AchievementBadge(
      code: code,
      name: 'Rozet ${code.index + 1}',
      description: 'Koşul ${code.index + 1}',
      awardedAt: earned.contains(code) ? DateTime.utc(2026, 1, 15, 22) : null,
      progress: earned.contains(code) ? 7 : 3,
      target: 7,
      percent: earned.contains(code) ? 100 : 42,
    ),
]);

/// Answers with the set results and records every call. A set [gate] holds
/// the answers of the following calls back.
final class FakeProfileRepository implements ProfileRepository {
  Result<ProfileOverview> overview = Success(profileOf());
  Result<Achievements> achievements = Success(badgesOf());

  /// Null saves the name that was sent.
  Result<ProfileName>? updated;
  Completer<void>? gate;

  final List<String> calls = [];

  int count(String name) => calls.where((call) => call.startsWith(name)).length;

  Future<T> _answer<T>(String call, T Function() result) async {
    calls.add(call);
    final answer = result();
    await gate?.future;
    return answer;
  }

  @override
  Future<Result<ProfileOverview>> getOverview() =>
      _answer('overview', () => overview);

  @override
  Future<Result<Achievements>> getAchievements() =>
      _answer('achievements', () => achievements);

  @override
  Future<Result<ProfileName>> updateName({
    required String operationId,
    required ProfileName name,
  }) => _answer('update ${name.firstName}|${name.lastName} $operationId', () {
    final result = updated ?? Success(name);
    if ((result, overview) case (
      Success(value: final saved),
      Success(value: final before),
    )) {
      overview = Success(before.withName(saved));
    }
    return result;
  });
}
