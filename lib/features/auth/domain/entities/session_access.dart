/// The states that the trusted `getSessionState` can report.
enum SessionState {
  profileRequired,
  emailVerificationRequired,
  ready,
  accountSuspended,
  accountDeleting,
  roleNotAllowed,
}

final class SessionAccess {
  const SessionAccess({
    required this.state,
    required this.profileComplete,
    required this.emailVerified,
  });

  final SessionState state;
  final bool profileComplete;
  final bool emailVerified;

  @override
  bool operator ==(Object other) =>
      other is SessionAccess &&
      other.state == state &&
      other.profileComplete == profileComplete &&
      other.emailVerified == emailVerified;

  @override
  int get hashCode => Object.hash(state, profileComplete, emailVerified);
}
