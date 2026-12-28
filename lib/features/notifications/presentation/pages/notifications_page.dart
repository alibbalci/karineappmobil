import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/notifications_providers.dart';
import 'package:karine_app/features/notifications/domain/entities/app_notification.dart';
import 'package:karine_app/features/notifications/presentation/controllers/notification_controller.dart';
import 'package:karine_app/features/notifications/presentation/widgets/notification_row.dart';
import 'package:karine_app/shared/widgets/light_feedback.dart';
import 'package:karine_app/shared/widgets/light_frame.dart';
import 'package:karine_app/shared/widgets/light_surfaces.dart';

/// UI-NOTIF-001. The router supplies the verified [uid] and opens targets.
final class NotificationsPage extends ConsumerStatefulWidget {
  const NotificationsPage({
    super.key,
    required this.uid,
    required this.onBack,
    required this.onOpen,
  });

  final String uid;
  final VoidCallback onBack;

  /// Called with a target that the server has just allowed.
  final void Function(AppNotification notification, NotificationTarget target)
  onOpen;

  @override
  ConsumerState<NotificationsPage> createState() => _NotificationsPageState();
}

final class _NotificationsPageState extends ConsumerState<NotificationsPage> {
  NotificationController get _controller =>
      ref.read(notificationControllerProvider.notifier);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        unawaited(_load());
      }
    });
  }

  Future<void> _load() => _controller.load(widget.uid);

  Future<void> _open(AppNotification notification) async {
    final target = await _controller.open(notification.notificationId);
    if (mounted && target != null) {
      widget.onOpen(notification, target);
    }
  }

  @override
  Widget build(BuildContext context) {
    final current = ref.watch(notificationControllerProvider);
    // The list of another account is never shown, not even for one frame.
    final state = current.uid == widget.uid
        ? current
        : const NotificationsState();
    return LightFrame(
      title: 'Bildirimler',
      onBack: widget.onBack,
      onRefresh: _load,
      footer: _footer(state),
      child: _content(state),
    );
  }

  Widget _content(NotificationsState state) {
    final page = state.page;
    if (page == null) {
      return state.failure == null || state.isLoading
          ? const LightSkeleton(blockHeights: [92, 92, 92, 92, 92])
          : LightMessage(
              text: state.isOffline
                  ? 'Çevrimdışıyken gösterilecek kayıtlı bildirim yok.'
                  : 'Bildirimlerin yüklenemedi.',
              actionLabel: 'Tekrar dene',
              onAction: _load,
            );
    }
    final items = state.visibleAt(ref.read(notificationClockProvider)());
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Align(
          alignment: Alignment.centerRight,
          child: TextButton(
            onPressed: state.canMarkAll ? _controller.markAll : null,
            child: const Text('Tümünü okundu işaretle'),
          ),
        ),
        if (state.isOffline) ...[
          const LightNotice(text: 'Bildirimlerin güncel olmayabilir.'),
          const SizedBox(height: 10),
        ],
        if (items.isEmpty && page.nextCursor == null)
          const Padding(
            padding: EdgeInsets.only(top: 32, bottom: 12),
            child: LightDetail(
              'Henüz bildirimin yok.',
              textAlign: TextAlign.center,
            ),
          ),
        for (final item in items) ...[
          NotificationRow(
            key: ValueKey(item.notificationId),
            notification: item,
            isOpening: state.openingId == item.notificationId,
            onOpen: state.canOpen ? () => unawaited(_open(item)) : null,
          ),
          const SizedBox(height: 10),
        ],
        LightListEnd(
          isLoading: state.isLoading,
          failureText: switch (state.failure) {
            null => null,
            _ when state.isOffline => 'İnternet bağlantısı yok.',
            _ => 'Bildirimlerin yüklenemedi.',
          },
          hasMore: page.nextCursor != null,
          onMore: _controller.loadMore,
          onReload: _load,
        ),
      ],
    );
  }

  /// Answers to the last action stay in sight wherever the list is.
  Widget? _footer(NotificationsState state) => switch (state.bulk) {
    BulkRead.running => const LightNotice(text: 'Bildirimler işaretleniyor…'),
    BulkRead.paused => _BulkRest(
      text: 'Bildirimlerin bir kısmı işaretlendi.',
      actionLabel: 'Devam et',
      onAction: state.canOpen ? _controller.markAll : null,
    ),
    BulkRead.failed => _BulkRest(
      text: 'Bildirimler işaretlenemedi.',
      actionLabel: 'Tekrar dene',
      isError: true,
      onAction: state.canOpen ? _controller.markAll : null,
    ),
    BulkRead.idle => switch (state.message) {
      NotificationMessage.openFailed => const LightNotice(
        text: 'Bildirim açılamadı. Tekrar dene.',
        isError: true,
      ),
      NotificationMessage.targetUnavailable => const LightNotice(
        text: 'Bu bildirimle ilgili içerik artık kullanılamıyor.',
      ),
      null => null,
    },
  };
}

/// An unfinished "mark all" with the way to go on.
final class _BulkRest extends StatelessWidget {
  const _BulkRest({
    required this.text,
    required this.actionLabel,
    required this.onAction,
    this.isError = false,
  });

  final String text;
  final String actionLabel;
  final VoidCallback? onAction;
  final bool isError;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      LightNotice(text: text, isError: isError),
      const SizedBox(height: 8),
      OutlinedButton(onPressed: onAction, child: Text(actionLabel)),
    ],
  );
}
