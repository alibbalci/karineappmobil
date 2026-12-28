/// The titles that different correct answers earn, lowest first (PDD-04 8.3).
/// They are learning titles inside the app and give no rights.
enum PlayerTitle {
  trainee('STAJYER', 'Stajyer', 0),
  lawyer('AVUKAT', 'Avukat', 100),
  seniorLawyer('KIDEMLI_AVUKAT', 'Kıdemli Avukat', 500),
  judge('HAKIM', 'Hâkim', 1000);

  const PlayerTitle(this.wireName, this.text, this.threshold);

  /// Throws [FormatException] for a title the app does not know.
  factory PlayerTitle.parse(Object? wire) => values.firstWhere(
    (title) => title.wireName == wire,
    orElse: () => throw const FormatException('player title'),
  );

  final String wireName;
  final String text;

  /// How many different questions must have been answered correctly.
  final int threshold;
}
