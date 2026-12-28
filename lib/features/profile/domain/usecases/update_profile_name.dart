import 'package:karine_app/core/config/person_name.dart';
import 'package:karine_app/core/errors/pending_operation.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/profile/domain/entities/profile_overview.dart';
import 'package:karine_app/features/profile/domain/repositories/profile_repository.dart';

/// Both names by the rules of the registration, or null when one breaks them.
ProfileName? normalizeProfileName(String firstName, String lastName) =>
    switch ((normalizeName(firstName), normalizeName(lastName))) {
      (final first?, final last?) => (firstName: first, lastName: last),
      _ => null,
    };

final class UpdateProfileName {
  UpdateProfileName(this._repository, String Function() newOperationId)
    : _operation = PendingOperation(newOperationId);

  final ProfileRepository _repository;
  final PendingOperation<({String uid, ProfileName name})> _operation;

  /// Trying again after an unknown outcome is the same operation.
  Future<Result<ProfileName>> call(String uid, ProfileName name) =>
      _operation.run(
        (uid: uid, name: name),
        (operationId) =>
            _repository.updateName(operationId: operationId, name: name),
      );
}
