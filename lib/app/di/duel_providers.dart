import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/auth_providers.dart';
import 'package:karine_app/app/di/practice_providers.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/duel/data/datasources/duel_remote_data_source.dart';
import 'package:karine_app/features/duel/data/repositories/duel_repository_impl.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/repositories/duel_repository.dart';
import 'package:karine_app/features/duel/domain/usecases/duel_actions.dart';

final duelRepositoryProvider = Provider<DuelRepository>(
  (ref) => DuelRepositoryImpl(
    DuelRemoteDataSource(ref.watch(firebaseAppProvider)),
    ref.watch(clientBuildProvider),
  ),
);

final duelActionsProvider = Provider<DuelActions>(
  (ref) => DuelActions(
    ref.watch(duelRepositoryProvider),
    ref.watch(operationIdProvider),
  ),
);

/// Time that passed on the device, whatever its wall clock says.
final duelClockProvider = Provider<Duration Function()>(
  (ref) => ref.watch(monotonicClockProvider),
);

/// The courses of the shared catalog, as the duel form needs them.
final duelCoursesProvider =
    Provider<Future<Result<List<DuelCourse>>> Function()>((ref) {
      final getCatalog = ref.watch(getPracticeCatalogProvider);
      return () async => switch (await getCatalog.courses()) {
        Success(value: final catalog) => Success([
          for (final course in catalog.courses)
            DuelCourse(
              courseId: course.courseId,
              name: course.name,
              eligibleQuestionCount: course.eligibleQuestionCount,
            ),
        ]),
        Failure(:final error) => Failure(error),
      };
    });
