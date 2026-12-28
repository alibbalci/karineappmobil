/// The common backend codes of PDD-11 2.4, 5.2 and 7-9, then the local ones.
enum AppErrorCode {
  authRequired('AUTH_REQUIRED'),
  sessionInvalid('SESSION_INVALID'),
  emailNotVerified('EMAIL_NOT_VERIFIED'),
  accountSuspended('ACCOUNT_SUSPENDED'),
  accountDeleting('ACCOUNT_DELETING'),
  roleNotAllowed('ROLE_NOT_ALLOWED'),
  accessDenied('ACCESS_DENIED'),
  invalidInput('INVALID_INPUT'),
  invalidContractVersion('INVALID_CONTRACT_VERSION'),
  usernameTaken('USERNAME_TAKEN'),
  profileAlreadyCreated('PROFILE_ALREADY_CREATED'),
  profileRequired('PROFILE_REQUIRED'),
  updateRequired('UPDATE_REQUIRED'),
  maintenance('MAINTENANCE'),
  invalidState('INVALID_STATE'),
  reauthRequired('REAUTH_REQUIRED'),
  operationIdReused('OPERATION_ID_REUSED'),
  resourceNotFound('RESOURCE_NOT_FOUND'),
  rateLimited('RATE_LIMITED'),
  operationConflict('OPERATION_CONFLICT'),
  noEligibleQuestions('NO_ELIGIBLE_QUESTIONS'),
  activePracticeExists('ACTIVE_PRACTICE_EXISTS'),
  answerAlreadyLocked('ANSWER_ALREADY_LOCKED'),
  contentWithdrawn('CONTENT_WITHDRAWN'),
  opponentUnavailable('OPPONENT_UNAVAILABLE'),
  duplicateDuel('DUPLICATE_DUEL'),
  friendlyLimitReached('FRIENDLY_LIMIT_REACHED'),
  noDuelQuestions('NO_DUEL_QUESTIONS'),
  invitationExpired('INVITATION_EXPIRED'),
  questionTimeExpired('QUESTION_TIME_EXPIRED'),
  resultNotReady('RESULT_NOT_READY'),
  leagueMembershipPending('LEAGUE_MEMBERSHIP_PENDING'),
  activeRankedExists('ACTIVE_RANKED_EXISTS'),
  queueAlreadyWaiting('QUEUE_ALREADY_WAITING'),
  queueAlreadyMatched('QUEUE_ALREADY_MATCHED'),
  temporarilyUnavailable('TEMPORARILY_UNAVAILABLE'),
  internalError('INTERNAL_ERROR'),

  /// The identity provider refused the given account details.
  credentialsRejected(null),
  networkUnavailable(null),
  timeout(null),
  invalidResponse(null),
  storageUnavailable(null),
  unexpected(null);

  const AppErrorCode(this.wireCode);

  /// Null for a code that exists only on the device.
  final String? wireCode;

  /// Whether the server could not be asked, so its answer is unknown.
  bool get isConnectionProblem => this == networkUnavailable || this == timeout;

  /// Whether a mutation may have been applied although it was reported as
  /// failed. Only the same operation ID may ask again.
  bool get isOutcomeUnknown =>
      wireCode == null ||
      this == temporarilyUnavailable ||
      this == internalError;

  /// Whether the server withdrew access, so no private data may stay.
  bool get isAccessRefusal => switch (this) {
    authRequired ||
    sessionInvalid ||
    emailNotVerified ||
    accountSuspended ||
    accountDeleting ||
    roleNotAllowed ||
    profileRequired ||
    updateRequired ||
    maintenance => true,
    _ => false,
  };
}
