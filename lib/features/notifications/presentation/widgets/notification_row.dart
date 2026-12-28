import 'package:flutter/material.dart';

import 'package:karine_app/core/config/istanbul_time.dart';
import 'package:karine_app/features/notifications/domain/entities/app_notification.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/light_feedback.dart';
import 'package:karine_app/shared/widgets/light_surfaces.dart';

IconData _iconOf(NotificationKind kind) => switch (kind) {
  NotificationKind.duelInvite ||
  NotificationKind.duelInviteAccepted ||
  NotificationKind.duelInviteRejected => Icons.mail_outline,
  NotificationKind.rankedMatchFound => Icons.gavel,
  NotificationKind.duelResult => Icons.balance,
  NotificationKind.duelDeadlineReminder => Icons.schedule,
  NotificationKind.leaguePromoted => Icons.arrow_upward,
  NotificationKind.leagueDemoted => Icons.arrow_downward,
  NotificationKind.titleEarned => Icons.school_outlined,
  NotificationKind.badgeEarned => Icons.emoji_events_outlined,
  NotificationKind.announcement => Icons.campaign_outlined,
  NotificationKind.unknown => Icons.notifications_none,
};

/// One notification; the whole row is its only button.
final class NotificationRow extends StatelessWidget {
  const NotificationRow({
    super.key,
    required this.notification,
    required this.isOpening,
    required this.onOpen,
  });

  final AppNotification notification;
  final bool isOpening;

  /// Null while nothing can be opened.
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final AppNotification(:kind, :title, :body, :createdAt, :isRead) =
        notification;
    return MergeSemantics(
      child: LightCard(
        onTap: onOpen,
        color: isRead ? KarineColors.surface : KarineColors.softSurface,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 13),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(
                color: KarineColors.letterSurface,
                borderRadius: BorderRadius.circular(11),
              ),
              child: Icon(
                _iconOf(kind),
                size: 20,
                color: KarineColors.letterText,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: textTheme.titleMedium?.copyWith(fontSize: 16),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    body,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: textTheme.bodyMedium,
                  ),
                  const SizedBox(height: 5),
                  Text(
                    istanbulDateTimeText(createdAt),
                    style: textTheme.bodyMedium?.copyWith(
                      fontSize: 12,
                      color: KarineColors.muted,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            if (!isRead)
              Semantics(
                label: 'Okunmadı',
                child: Container(
                  width: 9,
                  height: 9,
                  margin: const EdgeInsets.only(top: 7, right: 4),
                  decoration: const BoxDecoration(
                    color: KarineColors.bronze,
                    shape: BoxShape.circle,
                  ),
                ),
              ),
            SizedBox.square(
              dimension: 22,
              child: isOpening
                  ? const Center(child: LightSpinner())
                  : const Icon(
                      Icons.chevron_right,
                      size: 22,
                      color: KarineColors.muted,
                    ),
            ),
          ],
        ),
      ),
    );
  }
}
