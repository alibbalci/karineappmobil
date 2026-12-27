import 'package:karine_app/features/auth/domain/entities/registration_input.dart';

final _outerWhiteSpace = RegExp(
  r'^\p{White_Space}+|\p{White_Space}+$',
  unicode: true,
);
final _forbiddenInNames = RegExp(r'[\p{Cc}\p{Cs}\u2028\u2029]', unicode: true);
final _forbiddenInEmail = RegExp(r'[\p{White_Space}\p{Cc}]', unicode: true);
final _username = RegExp(r'^[a-z0-9_]{3,20}$');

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

/// A full match without trimming or case folding.
bool isValidUsername(String value) => _username.hasMatch(value);

/// The trimmed address with its case kept, or null when it is malformed.
String? normalizeEmail(String raw) {
  final email = trimWhiteSpace(raw);
  if (_forbiddenInEmail.hasMatch(email)) {
    return null;
  }
  return switch (email.split('@')) {
    [final local, final domain] when local.isNotEmpty && _isDomain(domain) =>
      email,
    _ => null,
  };
}

bool _isDomain(String domain) {
  final labels = domain.split('.');
  return labels.length >= 2 && labels.every((label) => label.isNotEmpty);
}

/// The registration policy; an existing password is never checked with it.
bool isValidNewPassword(String value) =>
    value.runes.length >= 8 &&
    value.contains(RegExp('[A-Z]')) &&
    value.contains(RegExp('[a-z]')) &&
    value.contains(RegExp('[0-9]'));

/// Null unless every profile value is valid.
RegistrationInput? normalizeRegistration({
  required String firstName,
  required String lastName,
  required String username,
}) {
  final normalizedFirstName = normalizeName(firstName);
  final normalizedLastName = normalizeName(lastName);
  if (normalizedFirstName == null ||
      normalizedLastName == null ||
      !isValidUsername(username)) {
    return null;
  }
  return RegistrationInput(
    firstName: normalizedFirstName,
    lastName: normalizedLastName,
    username: username,
  );
}
