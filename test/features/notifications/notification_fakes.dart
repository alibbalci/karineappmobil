import 'dart:async';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/notifications/domain/entities/app_notification.dart';
import 'package:karine_app/features/notifications/domain/repositories/notification_repository.dart';

/// The fixed test time T0 of PDD-08 3.1 as the time of the server.
final serverT0 = DateTime.utc(2026, 1, 15, 9);

Failure<T> notificationFailed<T>(AppErrorCode code) =>
    Failure(AppFailure(code));

/// The notification ID that the tests give number [index].
String noticeId(int index) => index.toRadixString(16).padLeft(64, '0');

AppNotification noticeOf(
  int index, {
  NotificationKind kind = NotificationKind.duelInvite,
  String? title,
  String body = 'Yerel test metni',
  bool isRead = false,
  DateTime? createdAt,
}) {
  final created = createdAt ?? serverT0.subtract(Duration(minutes: index));
  return AppNotification(
    notificationId: noticeId(index),
    kind: kind,
    title: title ?? 'Bildirim $index',
    body: body,
    readAt: isRead ? serverT0 : null,
    createdAt: created,
    expiresAt: created.add(const Duration(days: 90)),
  );
}

NotificationPage pageOf(
  List<AppNotification> items, {
  int? unread,
  String? nextCursor,
}) => NotificationPage(
  items: items,
  nextCursor: nextCursor,
  unreadCount: unread ?? items.where((item) => !item.isRead).length,
  serverTime: serverT0,
);

Success<ReadReceipt> readWith(int unread) =>
    Success(ReadReceipt(readAt: serverT0, unreadCount: unread));

Success<BulkReadStep> bulkOf({required bool isDone, required int unread}) =>
    Success(BulkReadStep(isDone: isDone, unreadCount: unread));

/// Answers with the set results and records every call. A script list is used
/// up one by one, and its last entry stays.
final class FakeNotificationRepository implements NotificationRepository {
  List<Result<NotificationPage>> pages = [Success(pageOf(const []))];
  List<Result<ReadReceipt>> reads = [readWith(0)];
  List<Result<BulkReadStep>> bulks = [bulkOf(isDone: true, unread: 0)];
  List<Result<NotificationTarget>> targets = [
    const Success(UnavailableTarget()),
  ];
  Completer<void>? gate;

  final List<String> calls = [];

  int count(String name) => calls.where((call) => call.startsWith(name)).length;

  Future<T> _answer<T>(String call, List<T> script) async {
    calls.add(call);
    final result = script.length > 1 ? script.removeAt(0) : script.single;
    await gate?.future;
    return result;
  }

  @override
  Future<Result<NotificationPage>> getPage(String? cursor) =>
      _answer('page ${cursor ?? 'first'}', pages);

  @override
  Future<Result<ReadReceipt>> markRead(
    String operationId,
    String notificationId,
  ) => _answer('read $operationId $notificationId', reads);

  @override
  Future<Result<BulkReadStep>> markAllRead(String operationId) =>
      _answer('bulk $operationId', bulks);

  @override
  Future<Result<NotificationTarget>> getTarget(String notificationId) =>
      _answer('target $notificationId', targets);
}
