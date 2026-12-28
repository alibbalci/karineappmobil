import 'package:karine_app/core/errors/pending_operation.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/notifications/domain/entities/app_notification.dart';
import 'package:karine_app/features/notifications/domain/repositories/notification_repository.dart';

/// Reads and marks the own notifications.
final class NotificationActions {
  NotificationActions(this._repository, this._newOperationId)
    : _read = PendingOperation(_newOperationId);

  final NotificationRepository _repository;
  final String Function() _newOperationId;
  final PendingOperation<String> _read;
  String? _bulkOperationId;

  Future<Result<NotificationPage>> getPage(String? cursor) =>
      _repository.getPage(cursor);

  Future<Result<ReadReceipt>> markRead(String notificationId) => _read.run(
    notificationId,
    (operationId) => _repository.markRead(operationId, notificationId),
  );

  /// One batch. The operation stays the same until the server has finished
  /// it, so the next call goes on and never counts anything twice.
  Future<Result<BulkReadStep>> markNextBatch() async {
    final operationId = _bulkOperationId ??= _newOperationId();
    final result = await _repository.markAllRead(operationId);
    final isOver = switch (result) {
      Success(:final value) => value.isDone,
      Failure(:final error) => !error.code.isOutcomeUnknown,
    };
    if (isOver && _bulkOperationId == operationId) {
      _bulkOperationId = null;
    }
    return result;
  }

  Future<Result<NotificationTarget>> getTarget(String notificationId) =>
      _repository.getTarget(notificationId);

  /// Drops what another account has started.
  void forget() {
    _read.forget();
    _bulkOperationId = null;
  }
}
