import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/auth_providers.dart';
import 'package:karine_app/features/practice/data/datasources/practice_remote_data_source.dart';
import 'package:karine_app/features/practice/data/repositories/practice_repository_impl.dart';
import 'package:karine_app/features/practice/domain/repositories/practice_repository.dart';
import 'package:karine_app/features/practice/domain/usecases/practice_actions.dart';
import 'package:karine_app/features/practice/domain/usecases/practice_reads.dart';

final practiceRepositoryProvider = Provider<PracticeRepository>(
  (ref) => PracticeRepositoryImpl(
    PracticeRemoteDataSource(ref.watch(firebaseAppProvider)),
    ref.watch(clientBuildProvider),
  ),
);

final getPracticeCatalogProvider = Provider<GetPracticeCatalog>(
  (ref) => GetPracticeCatalog(ref.watch(practiceRepositoryProvider)),
);

final getPracticeSessionProvider = Provider<GetPracticeSession>(
  (ref) => GetPracticeSession(ref.watch(practiceRepositoryProvider)),
);

/// No screen shows the history yet; the profile task will read it.
final getPracticeHistoryProvider = Provider<GetPracticeHistory>(
  (ref) => GetPracticeHistory(ref.watch(practiceRepositoryProvider)),
);

final getPracticeReviewProvider = Provider<GetPracticeReview>(
  (ref) => GetPracticeReview(ref.watch(practiceRepositoryProvider)),
);

final startPracticeSessionProvider = Provider<StartPracticeSession>(
  (ref) => StartPracticeSession(
    ref.watch(practiceRepositoryProvider),
    ref.watch(operationIdProvider),
  ),
);

final submitPracticeAnswerProvider = Provider<SubmitPracticeAnswer>(
  (ref) => SubmitPracticeAnswer(
    ref.watch(practiceRepositoryProvider),
    ref.watch(operationIdProvider),
  ),
);

final advancePracticeQuestionProvider = Provider<AdvancePracticeQuestion>(
  (ref) => AdvancePracticeQuestion(
    ref.watch(practiceRepositoryProvider),
    ref.watch(operationIdProvider),
  ),
);

final abandonPracticeSessionProvider = Provider<AbandonPracticeSession>(
  (ref) => AbandonPracticeSession(
    ref.watch(practiceRepositoryProvider),
    ref.watch(operationIdProvider),
  ),
);
