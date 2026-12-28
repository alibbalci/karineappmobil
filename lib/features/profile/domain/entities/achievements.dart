/// The six approved badges (PDD-11 9.7).
enum BadgeCode {
  firstFile('FIRST_FILE'),
  precedent('PRECEDENT'),
  caseLawStreak('CASE_LAW_STREAK'),
  consistentLawyer('CONSISTENT_LAWYER'),
  lawScholar('LAW_SCHOLAR'),
  appealPath('APPEAL_PATH');

  const BadgeCode(this.wireName);

  final String wireName;
}

/// One badge with the progress that the server calculated.
final class AchievementBadge {
  const AchievementBadge({
    required this.code,
    required this.name,
    required this.description,
    required this.awardedAt,
    required this.progress,
    required this.target,
    required this.percent,
  });

  final BadgeCode code;
  final String name;
  final String description;

  /// Null until the badge is earned; it is never taken back.
  final DateTime? awardedAt;
  final int progress;
  final int target;
  final int percent;

  bool get isEarned => awardedAt != null;
}

/// All badges in the order of the server.
final class Achievements {
  Achievements(List<AchievementBadge> badges)
    : badges = List.unmodifiable(badges);

  final List<AchievementBadge> badges;
}
