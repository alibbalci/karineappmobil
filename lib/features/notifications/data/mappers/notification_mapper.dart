import 'package:karine_app/core/firebase/callable_envelope.dart';
import 'package:karine_app/features/notifications/domain/entities/app_notification.dart';

const _maxPageSize = 20;
const _retention = Duration(days: 90);
final _hashId = RegExp(r'^[0-9a-f]{64}$');
final _seasonId = RegExp(r'^\d{4}-\d{2}-\d{2}$');

const _itemKeys = {
  ...['notificationId', 'type', 'title', 'body', 'targetType', 'targetId'],
  ...['readAt', 'createdAt', 'expiresAt'],
};

/// Every known type with the one kind of target it may have (PDD-11 11.2).
const _kinds = {
  'DUEL_INVITE': (NotificationKind.duelInvite, 'DUEL'),
  'DUEL_INVITE_ACCEPTED': (NotificationKind.duelInviteAccepted, 'DUEL'),
  'DUEL_INVITE_REJECTED': (NotificationKind.duelInviteRejected, 'DUEL'),
  'RANKED_MATCH_FOUND': (NotificationKind.rankedMatchFound, 'DUEL'),
  'DUEL_RESULT': (NotificationKind.duelResult, 'DUEL'),
  'DUEL_DEADLINE_REMINDER': (NotificationKind.duelDeadlineReminder, 'DUEL'),
  'LEAGUE_PROMOTED': (NotificationKind.leaguePromoted, 'LEAGUE'),
  'LEAGUE_DEMOTED': (NotificationKind.leagueDemoted, 'LEAGUE'),
  'TITLE_EARNED': (NotificationKind.titleEarned, 'PROFILE'),
  'BADGE_EARNED': (NotificationKind.badgeEarned, 'BADGES'),
  'APP_ANNOUNCEMENT': (NotificationKind.announcement, 'ANNOUNCEMENT'),
};

/// The parsers throw [FormatException] for anything outside the contract.
NotificationPage parseNotificationPage(
  Map<String, Object?> data, {
  required DateTime serverTime,
}) {
  final fields = parseWireMap(data, const {
    'items',
    'nextCursor',
    'unreadCount',
  });
  final rows = fields['items'];
  final cursor = fields['nextCursor'];
  _require(rows is List);
  final items = [
    for (final Object? row in rows! as List) _notification(row, serverTime),
  ];
  _require(items.length <= _maxPageSize);
  _require(
    {for (final item in items) item.notificationId}.length == items.length,
  );
  _require(cursor == null || (cursor is String && _hashId.hasMatch(cursor)));
  return NotificationPage(
    items: items,
    nextCursor: cursor as String?,
    unreadCount: _count(fields['unreadCount']),
    serverTime: serverTime,
  );
}

AppNotification _notification(Object? value, DateTime serverTime) {
  final fields = parseWireMap(value, _itemKeys);
  final targetId = fields['targetId'];
  final (kind, targetType) =
      _kinds[fields['type']] ?? (NotificationKind.unknown, null);
  final notification = AppNotification(
    notificationId: _text(fields['notificationId']),
    kind: kind,
    title: _text(fields['title']),
    body: _text(fields['body']),
    readAt: switch (fields['readAt']) {
      null => null,
      final value => parseWireTime(value),
    },
    createdAt: parseWireTime(fields['createdAt']),
    expiresAt: parseWireTime(fields['expiresAt']),
  );
  _text(fields['type']);
  _require(_hashId.hasMatch(notification.notificationId));
  _require(targetId == null || targetId is String);
  _require(targetType == null || _text(fields['targetType']) == targetType);
  _require(
    notification.expiresAt == notification.createdAt.add(_retention) &&
        notification.expiresAt.isAfter(serverTime),
  );
  return notification;
}

ReadReceipt parseReadReceipt(
  Map<String, Object?> data, {
  required String notificationId,
}) {
  final fields = parseWireMap(data, const {
    'notificationId',
    'readAt',
    'unreadCount',
  });
  _require(fields['notificationId'] == notificationId);
  return ReadReceipt(
    readAt: parseWireTime(fields['readAt']),
    unreadCount: _count(fields['unreadCount']),
  );
}

BulkReadStep parseBulkReadStep(Map<String, Object?> data) {
  final fields = parseWireMap(data, const {
    'status',
    'markedCount',
    'unreadCount',
  });
  _count(fields['markedCount']);
  return BulkReadStep(
    isDone: switch (fields['status']) {
      'COMPLETED' => true,
      'PENDING' => false,
      _ => throw const FormatException('bulk status'),
    },
    unreadCount: _count(fields['unreadCount']),
  );
}

NotificationTarget parseNotificationTarget(Map<String, Object?> data) {
  final fields = parseWireMap(data, const {
    'targetType',
    'targetId',
    'disposition',
    'messageCode',
  });
  final targetId = fields['targetId'];
  _text(fields['targetType']);
  return switch ((
    fields['disposition'],
    fields['messageCode'],
    fields['targetType'],
    targetId,
  )) {
    ('OPEN', null, 'DUEL', final String duelId) when isWireUuid(duelId) =>
      DuelTarget(duelId),
    ('OPEN', null, 'LEAGUE', final String seasonId)
        when _seasonId.hasMatch(seasonId) =>
      LeagueWeekTarget(seasonId),
    ('OPEN', null, 'PROFILE', null) => const TitlesTarget(),
    ('OPEN', null, 'BADGES', null) => const BadgesTarget(),
    ('OPEN', null, 'ANNOUNCEMENT', _) when isWireUuid(targetId) =>
      const AnnouncementTarget(),
    ('LOBBY_FALLBACK', 'DUEL_INVITE_EXPIRED', 'DUEL', _)
        when isWireUuid(targetId) =>
      const ExpiredInviteTarget(),
    ('UNAVAILABLE', 'NOTIFICATION_TARGET_UNAVAILABLE', _, null) =>
      const UnavailableTarget(),
    _ => throw const FormatException('notification target'),
  };
}

void _require(bool condition) {
  if (!condition) {
    throw const FormatException('notification');
  }
}

String _text(Object? value) {
  _require(value is String && value.isNotEmpty);
  return value! as String;
}

int _count(Object? value) {
  _require(value is int && value >= 0);
  return value! as int;
}
