/// The five leagues from the lowest to the highest (PDD-04 7).
enum LeagueTier {
  sulh('SULH', 'Sulh'),
  asliye('ASLIYE', 'Asliye'),
  istinaf('ISTINAF', 'İstinaf'),
  yargitay('YARGITAY', 'Yargıtay'),
  genelKurul('GENEL_KURUL', 'Genel Kurul');

  const LeagueTier(this.wireName, this.shortName);

  /// Throws [FormatException] for a tier the app does not know.
  factory LeagueTier.parse(Object? wire) => values.firstWhere(
    (tier) => tier.wireName == wire,
    orElse: () => throw const FormatException('league tier'),
  );

  final String wireName;
  final String shortName;

  String get fullName => '$shortName Ligi';

  /// The position from 1 up.
  int get level => index + 1;
}

/// Where a member stands now; only the weekly closing decides the change.
enum PromotionZone {
  inZone('IN_ZONE', 'Terfi hattındasın'),
  outOfZone('OUT_OF_ZONE', 'Terfi hattının dışındasın'),
  notApplicable('NOT_APPLICABLE', 'Bu dönem terfi hattı yok');

  const PromotionZone(this.wireName, this.text);

  /// Throws [FormatException] for a zone the app does not know.
  factory PromotionZone.parse(Object? wire) => values.firstWhere(
    (zone) => zone.wireName == wire,
    orElse: () => throw const FormatException('promotion zone'),
  );

  final String wireName;
  final String text;
}
