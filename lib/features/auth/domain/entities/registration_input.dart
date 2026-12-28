/// Normalized profile values; account credentials never belong here.
final class RegistrationInput {
  const RegistrationInput({
    required this.firstName,
    required this.lastName,
    required this.username,
  });

  final String firstName;
  final String lastName;
  final String username;

  @override
  bool operator ==(Object other) =>
      other is RegistrationInput &&
      other.firstName == firstName &&
      other.lastName == lastName &&
      other.username == username;

  @override
  int get hashCode => Object.hash(firstName, lastName, username);
}
