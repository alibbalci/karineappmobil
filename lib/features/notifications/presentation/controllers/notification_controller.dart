import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/notifications_providers.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/app_failure.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/notifications/domain/entities/app_notification.dart';

/// What the last own action could not do.
enum NotificationMessage { openFailed, targetUnavailable }

/// "Mark all" between its first batch and its end. After [paused] and
/// [failed] the same operation can go on.
enum BulkRead { idle, running, paused, failed }

/// Whether the text of one announcement may be shown now.
enum AnnouncementAccess { checking, open, unavailable, failed }

typedef AnnouncementCheck = ({
  String notificationId,
  AnnouncementAccess access,

  /// Shown from an earlier confirmation, because the server is out of reach.
  bool isStale,
});

final class NotificationsState {
  const NotificationsState({
    this.uid,
    this.page,
    this.receivedAt = Duration.zero,
    this.failure,
    this.isLoading = false,
    this.openingId,
    this.message,
    this.bulk = BulkRead.idle,
    this.announcement,
  });

  /// The account that everything here belongs to.
  final String? uid;

  /// All loaded pages as one, with the newest count; null before the first
  /// answer.
  final NotificationPage? page;

  /// When the time in [page] was given, on the device's monotonic clock.
  final Duration receivedAt;

  /// The result of the last finished load; null when it succeeded.
  final AppFailure? failure;
  final bool isLoading;

  /// The notification that is being marked and opened.
  final String? openingId;
  final NotificationMessage? message;
  final BulkRead bulk;
  final AnnouncementCheck? announcement;

  bool get isOffline => failure?.code.isConnectionProblem ?? false;
  bool get isAccessLost => failure?.code.isAccessRefusal ?? false;

  /// Only one change runs at a time, and none without the server.
  bool get canOpen =>
      !isOffline && openingId == null && bulk != BulkRead.running;
  bool get canMarkAll =>
      canOpen && bulk == BulkRead.idle && (page?.unreadCount ?? 0) > 0;

  /// What has not expired at the monotonic time [now].
  List<AppNotification> visibleAt(Duration now) {
    final page = this.page;
    if (page == null) {
      return const [];
    }
    final time = page.serverTime.add(now - receivedAt);
    return [
      for (final item in page.items)
        if (item.expiresAt.isAfter(time)) item,
    ];
  }

  /// The loaded announcement with this notification ID, or null.
  AppNotification? announcementAt(String notificationId, Duration now) {
    for (final item in visibleAt(now)) {
      if (item.notificationId == notificationId &&
          item.kind == NotificationKind.announcement) {
        return item;
      }
    }
    return null;
  }
}

final notificationControllerProvider =
    NotifierProvider<NotificationController, NotificationsState>(
      NotificationController.new,
    );

/// Holds the notifications of one account in memory only.
final class NotificationController extends Notifier<NotificationsState> {
  /// Automatic batches of one tap; then the viewer decides to go on.
  static const _batchesPerTap = 5;

  Future<void>? _loading;

  /// Grows whenever the account changes; an older answer is dropped.
  int _generation = 0;

  /// Grows with every accepted change, so a page read before it is stale.
  int _changes = 0;

  @override
  NotificationsState build() => const NotificationsState();

  void clear() {
    _generation++;
    _loading = null;
    ref.read(notificationActionsProvider).forget();
    state = const NotificationsState();
  }

  /// Whether [uid] has this announcement in its loaded list right now.
  bool hasAnnouncement(String? uid, String notificationId) =>
      state.uid == uid &&
      state.announcementAt(
            notificationId,
            ref.read(notificationClockProvider)(),
          ) !=
          null;

  /// Loads the first page of [uid] again; a running load is shared.
  Future<void> load(String uid) {
    if (state.uid != uid) {
      clear();
      state = NotificationsState(uid: uid);
    }
    return _loading ??= _load(isMore: false);
  }

  Future<void> loadMore() async {
    if (_loading == null && state.page?.nextCursor != null) {
      await (_loading = _load(isMore: true));
    }
  }

  Future<void> _load({required bool isMore}) async {
    final generation = _generation;
    _set(isLoading: true);
    Result<NotificationPage> result;
    int changes;
    do {
      changes = _changes;
      result = await ref
          .read(notificationActionsProvider)
          .getPage(isMore ? state.page?.nextCursor : null);
      if (!_isCurrent(generation)) {
        return;
      }
    } while (changes != _changes);
    _loading = null;
    final before = state.page;
    switch (result) {
      case Success(value: final page):
        _set(
          page: isMore && before != null ? _joined(before, page) : page,
          receivedAt: ref.read(notificationClockProvider)(),
          failure: () => null,
          isLoading: false,
        );
      case Failure(:final error) when error.code.isAccessRefusal:
        _lose(error);
      // The anchor of the next page is gone, so the list starts again.
      case Failure(:final error)
          when isMore && error.code == AppErrorCode.invalidInput:
        await (_loading = _load(isMore: false));
      case Failure(:final error):
        _set(failure: () => error, isLoading: false);
    }
  }

  /// New events may have moved a known row onto the next page.
  static NotificationPage _joined(
    NotificationPage before,
    NotificationPage next,
  ) {
    final known = {for (final item in before.items) item.notificationId};
    return NotificationPage(
      items: [
        ...before.items,
        for (final item in next.items)
          if (!known.contains(item.notificationId)) item,
      ],
      nextCursor: next.nextCursor,
      unreadCount: next.unreadCount,
      serverTime: next.serverTime,
    );
  }

  /// Marks the notification as read, then asks where it leads. A reading that
  /// was accepted stays, whatever the target says. Null means: stay here.
  Future<NotificationTarget?> open(String notificationId) async {
    if (!state.canOpen) {
      return null;
    }
    final generation = _generation;
    final actions = ref.read(notificationActionsProvider);
    _set(openingId: () => notificationId, message: () => null);
    final marked = await actions.markRead(notificationId);
    if (!_isCurrent(generation)) {
      return null;
    }
    switch (marked) {
      case Failure(:final error):
        return _refuse(error);
      case Success(:final value):
        _changes++;
        _set(
          page: _changed(
            unreadCount: value.unreadCount,
            change: (item) => item.notificationId == notificationId
                ? item.readOn(value.readAt)
                : item,
          ),
        );
    }
    final target = await actions.getTarget(notificationId);
    if (!_isCurrent(generation)) {
      return null;
    }
    switch (target) {
      case Failure(:final error):
        return _refuse(error);
      case Success(value: UnavailableTarget()):
        _set(
          openingId: () => null,
          message: () => NotificationMessage.targetUnavailable,
        );
        return null;
      case Success(:final value):
        _set(
          openingId: () => null,
          announcement: value is AnnouncementTarget
              ? (
                  notificationId: notificationId,
                  access: AnnouncementAccess.open,
                  isStale: false,
                )
              : null,
        );
        return value;
    }
  }

  NotificationTarget? _refuse(AppFailure error) {
    if (error.code.isAccessRefusal) {
      _lose(error);
    } else {
      _set(
        openingId: () => null,
        // It expired between the list and the tap.
        message: () => error.code == AppErrorCode.resourceNotFound
            ? NotificationMessage.targetUnavailable
            : NotificationMessage.openFailed,
      );
    }
    return null;
  }

  /// Marks everything that existed at the first tap, batch by batch, or goes
  /// on with an operation that stopped on the way.
  Future<void> markAll() async {
    final goesOn =
        state.canOpen &&
        (state.bulk == BulkRead.paused || state.bulk == BulkRead.failed);
    if (!goesOn && !state.canMarkAll) {
      return;
    }
    final generation = _generation;
    final uid = state.uid;
    _set(bulk: BulkRead.running, message: () => null);
    var next = BulkRead.paused;
    for (var batch = 0; batch < _batchesPerTap; batch++) {
      final result = await ref
          .read(notificationActionsProvider)
          .markNextBatch();
      if (!_isCurrent(generation)) {
        return;
      }
      // Without an answer some rows may have been marked as well.
      _changes++;
      if (result case Failure(:final error)) {
        if (error.code.isAccessRefusal) {
          _lose(error);
          return;
        }
        next = BulkRead.failed;
        break;
      }
      final step = (result as Success<BulkReadStep>).value;
      _set(page: _changed(unreadCount: step.unreadCount));
      if (step.isDone) {
        next = BulkRead.idle;
        break;
      }
    }
    _set(bulk: next);
    // Which rows were marked, only the server knows.
    if (next != BulkRead.failed && uid != null) {
      await load(uid);
    }
  }

  /// Confirms that the announcement may (still) be read. A text that was
  /// confirmed before stays visible only while the server is out of reach.
  Future<void> checkAnnouncement(String notificationId) async {
    final generation = _generation;
    final before = state.announcement;
    final wasOpen =
        before?.notificationId == notificationId &&
        before?.access == AnnouncementAccess.open;
    void show(AnnouncementAccess access, {bool isStale = false}) => _set(
      announcement: (
        notificationId: notificationId,
        access: access,
        isStale: isStale,
      ),
    );
    if (!wasOpen) {
      show(AnnouncementAccess.checking);
    }
    final result = await ref
        .read(notificationActionsProvider)
        .getTarget(notificationId);
    if (!_isCurrent(generation) ||
        state.announcement?.notificationId != notificationId) {
      return;
    }
    switch (result) {
      case Success(value: AnnouncementTarget()):
        show(AnnouncementAccess.open);
      case Success():
        show(AnnouncementAccess.unavailable);
      case Failure(:final error) when error.code.isAccessRefusal:
        _lose(error);
      case Failure(:final error) when error.code.isConnectionProblem && wasOpen:
        show(AnnouncementAccess.open, isStale: true);
      case Failure(:final error):
        show(
          error.code == AppErrorCode.resourceNotFound
              ? AnnouncementAccess.unavailable
              : AnnouncementAccess.failed,
        );
    }
  }

  bool _isCurrent(int generation) => ref.mounted && generation == _generation;

  /// The server withdrew the access, so nothing private stays.
  void _lose(AppFailure error) {
    final uid = state.uid;
    clear();
    state = NotificationsState(uid: uid, failure: error);
  }

  NotificationPage? _changed({
    required int unreadCount,
    AppNotification Function(AppNotification item)? change,
  }) => switch (state.page) {
    null => null,
    final page => NotificationPage(
      items: change == null ? page.items : page.items.map(change).toList(),
      nextCursor: page.nextCursor,
      unreadCount: unreadCount,
      serverTime: page.serverTime,
    ),
  };

  /// Changes only what is given.
  void _set({
    NotificationPage? page,
    Duration? receivedAt,
    AppFailure? Function()? failure,
    bool? isLoading,
    String? Function()? openingId,
    NotificationMessage? Function()? message,
    BulkRead? bulk,
    AnnouncementCheck? announcement,
  }) {
    state = NotificationsState(
      uid: state.uid,
      page: page ?? state.page,
      receivedAt: receivedAt ?? state.receivedAt,
      failure: failure == null ? state.failure : failure(),
      isLoading: isLoading ?? state.isLoading,
      openingId: openingId == null ? state.openingId : openingId(),
      message: message == null ? state.message : message(),
      bulk: bulk ?? state.bulk,
      announcement: announcement ?? state.announcement,
    );
  }
}
