import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/notifications_providers.dart';
import 'package:karine_app/core/config/istanbul_time.dart';
import 'package:karine_app/features/notifications/domain/entities/app_notification.dart';
import 'package:karine_app/features/notifications/presentation/controllers/notification_controller.dart';
import 'package:karine_app/shared/widgets/light_feedback.dart';
import 'package:karine_app/shared/widgets/light_frame.dart';
import 'package:karine_app/shared/widgets/light_surfaces.dart';

/// UI-NOTIF-002: the full plain text of one announcement in the own list. The
/// server confirms on every entry that it may still be read.
final class AnnouncementPage extends ConsumerStatefulWidget {
  const AnnouncementPage({
    super.key,
    required this.uid,
    required this.notificationId,
    required this.onBack,
  });

  final String uid;
  final String notificationId;
  final VoidCallback onBack;

  @override
  ConsumerState<AnnouncementPage> createState() => _AnnouncementPageState();
}

final class _AnnouncementPageState extends ConsumerState<AnnouncementPage> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        unawaited(_check());
      }
    });
  }

  Future<void> _check() => ref
      .read(notificationControllerProvider.notifier)
      .checkAnnouncement(widget.notificationId);

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(notificationControllerProvider);
    final announcement = state.uid == widget.uid
        ? state.announcementAt(
            widget.notificationId,
            ref.read(notificationClockProvider)(),
          )
        : null;
    final check = state.announcement?.notificationId == widget.notificationId
        ? state.announcement
        : null;
    return LightFrame(
      title: 'Duyuru',
      onBack: widget.onBack,
      child: switch (check?.access) {
        _ when announcement == null => _unavailable(),
        null || AnnouncementAccess.checking => const LightSkeleton(
          blockHeights: [30, 18, 160],
        ),
        AnnouncementAccess.unavailable => _unavailable(),
        AnnouncementAccess.failed => LightMessage(
          text: 'Duyuru açılamadı.',
          actionLabel: 'Tekrar dene',
          onAction: _check,
          secondaryLabel: 'Bildirimlere dön',
          onSecondary: widget.onBack,
        ),
        AnnouncementAccess.open => _text(announcement, check!.isStale),
      },
    );
  }

  Widget _unavailable() => LightMessage(
    text: 'Duyuru artık kullanılamıyor.',
    actionLabel: 'Bildirimlere dön',
    onAction: widget.onBack,
  );

  Widget _text(AppNotification announcement, bool isStale) {
    final textTheme = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (isStale) ...[
          const LightNotice(text: 'Bildirimlerin güncel olmayabilir.'),
          const SizedBox(height: 14),
        ],
        Semantics(
          header: true,
          child: Text(announcement.title, style: textTheme.headlineMedium),
        ),
        const SizedBox(height: 6),
        LightDetail(istanbulDateTimeText(announcement.createdAt)),
        const SizedBox(height: 18),
        Text(
          announcement.body,
          style: textTheme.bodyLarge?.copyWith(fontSize: 16),
        ),
        const SizedBox(height: 28),
        OutlinedButton(
          onPressed: widget.onBack,
          child: const Text('Bildirimlere dön'),
        ),
      ],
    );
  }
}
