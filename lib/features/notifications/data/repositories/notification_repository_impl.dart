import 'package:karine_app/core/config/client_build.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/core/firebase/callable_envelope.dart';
import 'package:karine_app/core/firebase/callable_failure.dart';
import 'package:karine_app/features/notifications/data/datasources/notification_remote_data_source.dart';
import 'package:karine_app/features/notifications/data/mappers/notification_mapper.dart';
import 'package:karine_app/features/notifications/domain/entities/app_notification.dart';
import 'package:karine_app/features/notifications/domain/repositories/notification_repository.dart';

final class NotificationRepositoryImpl implements NotificationRepository {
  const NotificationRepositoryImpl(this._remote, this._client);

  final NotificationRemoteDataSource _remote;
  final ClientBuild _client;

  Future<Result<T>> _call<T>(
    String name,
    Map<String, Object?> payload,
    T Function(Map<String, Object?> data, DateTime serverTime) parse, {
    String? operationId,
  }) async {
    try {
      final response = await _remote.call(
        name,
        callableRequest(
          operationId: operationId,
          client: _client,
          payload: payload,
        ),
      );
      final (:data, :serverTime) = parseTimedCallableData(
        response,
        operationId: operationId,
      );
      return Success(parse(data, serverTime));
    } on Exception catch (error) {
      return Failure(mapCallException(error, operationId: operationId));
    }
  }

  @override
  Future<Result<NotificationPage>> getPage(String? cursor) => _call(
    'getNotifications',
    {'cursor': cursor},
    (data, serverTime) => parseNotificationPage(data, serverTime: serverTime),
  );

  @override
  Future<Result<ReadReceipt>> markRead(
    String operationId,
    String notificationId,
  ) => _call(
    'markNotificationRead',
    {'notificationId': notificationId},
    (data, _) => parseReadReceipt(data, notificationId: notificationId),
    operationId: operationId,
  );

  @override
  Future<Result<BulkReadStep>> markAllRead(String operationId) => _call(
    'markAllNotificationsRead',
    const {},
    (data, _) => parseBulkReadStep(data),
    operationId: operationId,
  );

  @override
  Future<Result<NotificationTarget>> getTarget(String notificationId) => _call(
    'getNotificationTarget',
    {'notificationId': notificationId},
    (data, _) => parseNotificationTarget(data),
  );
}
