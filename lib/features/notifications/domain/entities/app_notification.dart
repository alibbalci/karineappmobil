/// The events of PDD-11 11.2; a later one is shown but leads nowhere.
enum NotificationKind {
  duelInvite,
  duelInviteAccepted,
  duelInviteRejected,
  rankedMatchFound,
  duelResult,
  duelDeadlineReminder,
  leaguePromoted,
  leagueDemoted,
  titleEarned,
  badgeEarned,
  announcement,
  unknown,
}

/// One own notification; its texts are plain and come from the server.
final class AppNotification {
  const AppNotification({
    required this.notificationId,
    required this.kind,
    required this.title,
    required this.body,
    required this.readAt,
    required this.createdAt,
    required this.expiresAt,
  });

  final String notificationId;
  final NotificationKind kind;
  final String title;
  final String body;

  /// The first reading that the server accepted; null while unread.
  final DateTime? readAt;
  final DateTime createdAt;
  final DateTime expiresAt;

  bool get isRead => readAt != null;

  AppNotification readOn(DateTime readAt) => AppNotification(
    notificationId: notificationId,
    kind: kind,
    title: title,
    body: body,
    readAt: readAt,
    createdAt: createdAt,
    expiresAt: expiresAt,
  );
}

/// One page, newest first, with the unread count of the same moment.
final class NotificationPage {
  NotificationPage({
    required List<AppNotification> items,
    required this.nextCursor,
    required this.unreadCount,
    required this.serverTime,
  }) : items = List.unmodifiable(items);

  final List<AppNotification> items;
  final String? nextCursor;
  final int unreadCount;
  final DateTime serverTime;
}

final class ReadReceipt {
  const ReadReceipt({required this.readAt, required this.unreadCount});

  final DateTime readAt;
  final int unreadCount;
}

/// One batch of "mark all". Even a finished one may leave newer ones unread.
final class BulkReadStep {
  const BulkReadStep({required this.isDone, required this.unreadCount});

  final bool isDone;
  final int unreadCount;
}

/// Where the server lets a notification lead right now.
sealed class NotificationTarget {
  const NotificationTarget();
}

final class DuelTarget extends NotificationTarget {
  const DuelTarget(this.duelId);

  final String duelId;
}

final class ExpiredInviteTarget extends NotificationTarget {
  const ExpiredInviteTarget();
}

final class LeagueWeekTarget extends NotificationTarget {
  const LeagueWeekTarget(this.seasonId);

  final String seasonId;
}

final class TitlesTarget extends NotificationTarget {
  const TitlesTarget();
}

final class BadgesTarget extends NotificationTarget {
  const BadgesTarget();
}

final class AnnouncementTarget extends NotificationTarget {
  const AnnouncementTarget();
}

final class UnavailableTarget extends NotificationTarget {
  const UnavailableTarget();
}
