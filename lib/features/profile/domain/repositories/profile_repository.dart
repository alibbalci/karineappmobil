import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/profile/domain/entities/achievements.dart';
import 'package:karine_app/features/profile/domain/entities/profile_overview.dart';

/// The own profile of PDD-11 4.3, 4.4 and 9.7. No call names a user; the
/// server only ever answers about the caller.
abstract interface class ProfileRepository {
  Future<Result<ProfileOverview>> getOverview();

  Future<Result<Achievements>> getAchievements();

  /// Gives the names that the server holds afterwards.
  Future<Result<ProfileName>> updateName({
    required String operationId,
    required ProfileName name,
  });
}
