import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/home/domain/entities/home_overview.dart';

abstract interface class HomeRepository {
  Future<Result<HomeOverview>> getHomeOverview();
}
