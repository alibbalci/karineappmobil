import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/features/league/domain/entities/league.dart';

/// The first and the last day of a week in Istanbul, which has been UTC+3 all
/// year since 2016.
String seasonDatesText(LeagueSeason season) {
  final lastMoment = season.endsAt.subtract(const Duration(milliseconds: 1));
  return '${_dateText(season.startsAt)} – ${_dateText(lastMoment)}';
}

String _dateText(DateTime time) {
  final local = time.toUtc().add(const Duration(hours: 3));
  String twoDigits(int value) => value.toString().padLeft(2, '0');
  return '${twoDigits(local.day)}.${twoDigits(local.month)}.${local.year}';
}

/// The rest of the week, coarse until its last minute.
String remainingText(Duration remaining) {
  if (remaining <= Duration.zero) {
    return 'Dönem kapanıyor.';
  }
  final hours = remaining.inHours % Duration.hoursPerDay;
  final text = remaining.inDays > 0
      ? '${remaining.inDays}g ${hours}sa'
      : remaining.inMinutes > 0
      ? '${hours}sa ${remaining.inMinutes % Duration.minutesPerHour}dk'
      : '${(remaining.inMilliseconds / 1000).ceil()}sn';
  return 'Dönem sonu · $text';
}

/// What the lines in the ranking mean for this group.
List<String> groupRuleTexts(LeagueTier tier, int groupSize) => [
  if (groupSize < minChangingGroupSize)
    'Bu grupta en az $minChangingGroupSize oyuncu olana kadar '
        'terfi veya düşme hattı uygulanmaz.',
  if (tier == LeagueTier.sulh) 'Sulh en alt ligdir.',
  if (tier == LeagueTier.genelKurul) 'Genel Kurul en üst ligdir.',
];

String transitionText(LeagueTransition transition) => switch (transition) {
  LeagueTransition.promoted => 'Terfi ettin',
  LeagueTransition.demoted => 'Bir alt lige düştün',
  LeagueTransition.stayed => 'Liginde kaldın',
};
