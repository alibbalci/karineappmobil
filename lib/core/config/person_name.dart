final _outerWhiteSpace = RegExp(
  r'^\p{White_Space}+|\p{White_Space}+$',
  unicode: true,
);
final _forbiddenInNames = RegExp(r'[\p{Cc}\p{Cs}\u2028\u2029]', unicode: true);

String trimWhiteSpace(String raw) => raw.replaceAll(_outerWhiteSpace, '');

/// PDD-06 3.1: the trimmed name, or null when it breaks a rule.
String? normalizeName(String raw) {
  if (_forbiddenInNames.hasMatch(raw)) {
    return null;
  }
  final name = trimWhiteSpace(raw);
  final length = name.runes.length;
  return length >= 2 && length <= 50 ? name : null;
}
