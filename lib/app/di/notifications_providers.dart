import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/auth_providers.dart';
import 'package:karine_app/features/notifications/data/datasources/notification_remote_data_source.dart';
import 'package:karine_app/features/notifications/data/repositories/notification_repository_impl.dart';
import 'package:karine_app/features/notifications/domain/repositories/notification_repository.dart';
import 'package:karine_app/features/notifications/domain/usecases/notification_actions.dart';

final notificationRepositoryProvider = Provider<NotificationRepository>(
  (ref) => NotificationRepositoryImpl(
    NotificationRemoteDataSource(ref.watch(firebaseAppProvider)),
    ref.watch(clientBuildProvider),
  ),
);

final notificationActionsProvider = Provider<NotificationActions>(
  (ref) => NotificationActions(
    ref.watch(notificationRepositoryProvider),
    ref.watch(operationIdProvider),
  ),
);

/// Time that passed on the device, whatever its wall clock says.
final notificationClockProvider = Provider<Duration Function()>(
  (ref) => ref.watch(monotonicClockProvider),
);
