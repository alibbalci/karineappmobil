import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/home/domain/entities/home_overview.dart';
import 'package:karine_app/features/home/domain/repositories/home_repository.dart';

/// Loads the overview of the signed-in user; it changes nothing.
final class GetHomeOverview {
  const GetHomeOverview(this._repository);

  final HomeRepository _repository;

  Future<Result<HomeOverview>> call() => _repository.getHomeOverview();
}
