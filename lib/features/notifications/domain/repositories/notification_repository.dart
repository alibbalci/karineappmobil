import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/notifications/domain/entities/app_notification.dart';

/// The notification operations of PDD-11 11.3. None of them names a user;
/// the server only ever answers about the caller.
abstract interface class NotificationRepository {
  Future<Result<NotificationPage>> getPage(String? cursor);

  Future<Result<ReadReceipt>> markRead(
    String operationId,
    String notificationId,
  );

  Future<Result<BulkReadStep>> markAllRead(String operationId);

  Future<Result<NotificationTarget>> getTarget(String notificationId);
}
