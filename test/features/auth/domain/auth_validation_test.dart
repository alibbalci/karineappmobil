import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/core/config/person_name.dart';
import 'package:karine_app/features/auth/domain/entities/registration_input.dart';
import 'package:karine_app/features/auth/domain/usecases/auth_validation.dart';

void main() {
  // TC-AUTH-010-011, SEC-AUTH-TC-003
  test('names count 2 to 50 code points after trimming', () {
    expect(normalizeName('A'), isNull);
    expect(normalizeName('Al'), 'Al');
    expect(normalizeName('ş' * 50), 'ş' * 50);
    expect(normalizeName('ş' * 51), isNull);
    expect(normalizeName('😀'), isNull);
    expect(normalizeName('😀' * 50), '😀' * 50);
    expect(normalizeName('\u00a0\u3000 Ada Su \u2003'), 'Ada Su');
    expect(normalizeName(" O'Neil-Ş "), "O'Neil-Ş");
    expect(normalizeName(' \u3000 A \u00a0'), isNull);
    expect(normalizeName('\ufeffA'), '\ufeffA');
  });

  // SEC-AUTH-TC-003
  test('names refuse raw control and line characters', () {
    for (final raw in [
      'Ada\n',
      '\tAda',
      'A\u0000da',
      'Ada\u0085',
      'Ada\u2028',
      '\u2029Ada',
      'Ada\ud800',
    ]) {
      expect(normalizeName(raw), isNull, reason: raw.runes.toString());
    }
  });

  // TC-AUTH-012-014, SEC-AUTH-TC-004, UI-AUTH-TC-007
  test('usernames match the full ASCII pattern without changes', () {
    for (final username in ['ali_07', 'abc', '___', 'a' * 20]) {
      expect(isValidUsername(username), isTrue, reason: username);
    }
    for (final username in [
      ...['Ali', 'aliç', 'ali ç', 'ali_07\n', ' ali_07', 'ali-07'],
      ...['ab', 'a' * 21, ''],
    ]) {
      expect(isValidUsername(username), isFalse, reason: username);
    }
  });

  // SEC-AUTH-TC-005
  test('emails need one @ and a dotted domain', () {
    expect(normalizeEmail(' ali@example.com\u00a0'), 'ali@example.com');
    expect(normalizeEmail('Ali@Example.com'), 'Ali@Example.com');
    for (final raw in [
      ...['', 'ali', '@example.com', 'ali@', 'ali@@example.com'],
      ...['a@b@example.com', 'ali@example', 'ali@.com', 'ali@example.'],
      ...['ali@example..com', 'a li@example.com', 'ali@exa mple.com'],
      'ali\u0000@example.com',
    ]) {
      expect(normalizeEmail(raw), isNull, reason: raw);
    }
  });

  // TC-AUTH-007-009, SEC-AUTH-TC-001-002
  test('new passwords need length and three ASCII classes', () {
    expect(isValidNewPassword('Test1234'), isTrue);
    expect(isValidNewPassword(' Test12 '), isTrue);
    expect(isValidNewPassword('Test123'), isFalse);
    expect(isValidNewPassword('Tt1😀😀😀😀'), isFalse);
    expect(isValidNewPassword('Tt1😀😀😀😀😀'), isTrue);
    for (final raw in ['test1234', 'TEST1234', 'TestTest', 'Şest1234']) {
      expect(isValidNewPassword(raw), isFalse, reason: raw);
    }
  });

  // TC-AUTH-015
  test('registration keeps only normalized profile values', () {
    expect(
      normalizeRegistration(
        firstName: ' Ada ',
        lastName: 'Test\u00a0',
        username: 'karine_test_001',
      ),
      const RegistrationInput(
        firstName: 'Ada',
        lastName: 'Test',
        username: 'karine_test_001',
      ),
    );
    for (final (first, last, username) in [
      ('A', 'Test', 'karine_test_001'),
      ('Ada', '', 'karine_test_001'),
      ('Ada', 'Test', 'Ali'),
    ]) {
      expect(
        normalizeRegistration(
          firstName: first,
          lastName: last,
          username: username,
        ),
        isNull,
      );
    }
  });
}
