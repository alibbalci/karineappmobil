import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/app/di/auth_providers.dart';
import 'package:karine_app/app/di/notifications_providers.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/core/errors/result.dart';
import 'package:karine_app/features/notifications/domain/entities/app_notification.dart';
import 'package:karine_app/features/notifications/presentation/controllers/notification_controller.dart';

import 'notification_fakes.dart';

const _duelId = '33333333-3333-4333-8333-333333333333';

void main() {
  late FakeNotificationRepository repository;
  late ProviderContainer container;
  late Duration now;

  setUp(() {
    repository = FakeNotificationRepository();
    now = Duration.zero;
    var operations = 0;
    container = ProviderContainer(
      overrides: [
        notificationRepositoryProvider.overrideWithValue(repository),
        operationIdProvider.overrideWithValue(() => 'op-${++operations}'),
        monotonicClockProvider.overrideWithValue(() => now),
      ],
    );
    addTearDown(container.dispose);
  });

  NotificationController controller() =>
      container.read(notificationControllerProvider.notifier);
  NotificationsState state() => container.read(notificationControllerProvider);
  List<String> ids() => [
    for (final item in state().visibleAt(now)) item.notificationId,
  ];

  group('list', () {
    // UI-NOTIF-TC-008
    test('joins pages in order without a repeated row', () async {
      repository.pages = [
        Success(pageOf([noticeOf(1), noticeOf(2)], unread: 4, nextCursor: 'c')),
        Success(pageOf([noticeOf(2), noticeOf(3)], unread: 5)),
      ];
      await controller().load('uid-a');
      await controller().loadMore();
      expect(repository.calls, ['page first', 'page c']);
      expect(ids(), [noticeId(1), noticeId(2), noticeId(3)]);
      expect(state().page?.unreadCount, 5);
      await controller().loadMore();
      expect(repository.calls, hasLength(2));
    });

    test('shares one running load', () async {
      repository.gate = Completer();
      final loads = [controller().load('uid-a'), controller().load('uid-a')];
      expect(state().isLoading, isTrue);
      repository.gate!.complete();
      await Future.wait(loads);
      expect(repository.calls, ['page first']);
      expect(state().isLoading, isFalse);
    });

    test('starts again when the place to go on is gone', () async {
      repository.pages = [
        Success(pageOf([noticeOf(1)], nextCursor: 'gone')),
        notificationFailed(AppErrorCode.invalidInput),
        Success(pageOf([noticeOf(5)])),
      ];
      await controller().load('uid-a');
      await controller().loadMore();
      expect(repository.calls, ['page first', 'page gone', 'page first']);
      expect(ids(), [noticeId(5)]);
      expect(state().failure, isNull);
    });

    // UI-NOTIF-TC-009/017
    test('keeps only unexpired rows while offline', () async {
      final old = serverT0.subtract(const Duration(days: 90));
      repository.pages = [
        Success(
          pageOf([
            noticeOf(1),
            noticeOf(2, createdAt: old.add(const Duration(minutes: 5))),
          ]),
        ),
        notificationFailed(AppErrorCode.networkUnavailable),
      ];
      await controller().load('uid-a');
      await controller().load('uid-a');
      expect(state().isOffline, isTrue);
      expect(state().canOpen, isFalse);
      expect(state().canMarkAll, isFalse);
      expect(ids(), hasLength(2));
      now = const Duration(minutes: 5);
      expect(ids(), [noticeId(1)]);
    });
  });

  group('open', () {
    setUp(() async {
      repository.pages = [
        Success(pageOf([noticeOf(1), noticeOf(2)])),
      ];
      await controller().load('uid-a');
      repository.calls.clear();
    });

    // UI-NOTIF-TC-004
    test('marks first and asks for the target after it', () async {
      repository
        ..reads = [readWith(7)]
        ..targets = [const Success(DuelTarget(_duelId))];
      final target = await controller().open(noticeId(1));
      expect(repository.calls, [
        'read op-1 ${noticeId(1)}',
        'target ${noticeId(1)}',
      ]);
      expect((target as DuelTarget?)?.duelId, _duelId);
      expect(state().page?.items.first.readAt, serverT0);
      expect(state().page?.items.last.isRead, isFalse);
      // The count is the server's and never one less than before.
      expect(state().page?.unreadCount, 7);
      expect(state().openingId, isNull);
    });

    // UI-NOTIF-TC-005
    test('a closed target keeps the reading', () async {
      expect(await controller().open(noticeId(1)), isNull);
      expect(state().message, NotificationMessage.targetUnavailable);
      expect(state().page?.items.first.isRead, isTrue);
    });

    test('an unanswered reading is repeated with the same ID', () async {
      repository.reads = [
        notificationFailed(AppErrorCode.timeout),
        readWith(1),
      ];
      expect(await controller().open(noticeId(1)), isNull);
      expect(state().message, NotificationMessage.openFailed);
      expect(state().page?.items.first.isRead, isFalse);
      expect(state().page?.unreadCount, 2);
      expect(repository.count('target'), 0);
      repository.targets = [notificationFailed(AppErrorCode.internalError)];
      expect(await controller().open(noticeId(1)), isNull);
      expect(repository.count('read op-1'), 2);
      expect(state().message, NotificationMessage.openFailed);
      expect(state().page?.items.first.isRead, isTrue);
    });

    test('allows one opening at a time and no bulk beside it', () async {
      repository.gate = Completer();
      final first = controller().open(noticeId(1));
      expect(state().openingId, noticeId(1));
      expect(await controller().open(noticeId(2)), isNull);
      await controller().markAll();
      expect(repository.calls, hasLength(1));
      repository.gate!.complete();
      await first;
      expect(repository.calls, hasLength(2));
    });

    test('a page read before the change is asked for again', () async {
      final gate = repository.gate = Completer();
      final load = controller().load('uid-a');
      repository.gate = null;
      await controller().open(noticeId(1));
      repository.pages = [
        Success(pageOf([noticeOf(1, isRead: true), noticeOf(2)])),
      ];
      gate.complete();
      await load;
      expect(repository.count('page'), 2);
      expect(state().page?.items.first.isRead, isTrue);
      expect(state().page?.unreadCount, 1);
    });

    test('drops everything of an account that lost access or left', () async {
      repository.reads = [notificationFailed(AppErrorCode.accountSuspended)];
      expect(await controller().open(noticeId(1)), isNull);
      expect(state().isAccessLost, isTrue);
      expect(state().page, isNull);

      repository
        ..reads = [readWith(0)]
        ..targets = [const Success(DuelTarget(_duelId))];
      await controller().load('uid-a');
      final gate = repository.gate = Completer();
      final late = controller().open(noticeId(1));
      repository
        ..gate = null
        ..pages = [
          Success(pageOf([noticeOf(9)])),
        ];
      await controller().load('uid-b');
      gate.complete();
      expect(await late, isNull);
      expect(state().uid, 'uid-b');
      expect(ids(), [noticeId(9)]);
      expect(state().page?.unreadCount, 1);
    });
  });

  // UI-NOTIF-TC-007
  group('mark all', () {
    setUp(() async {
      repository.pages = [
        Success(pageOf([noticeOf(1)], unread: 201)),
        Success(pageOf([noticeOf(5), noticeOf(1, isRead: true)])),
      ];
      await controller().load('uid-a');
      repository.calls.clear();
    });

    test('goes on with one ID and keeps what is newer unread', () async {
      final counts = <int?>[];
      container.listen(
        notificationControllerProvider.select(
          (state) => state.page?.unreadCount,
        ),
        (_, count) => counts.add(count),
      );
      repository.bulks = [
        bulkOf(isDone: false, unread: 2),
        bulkOf(isDone: true, unread: 1),
      ];
      await controller().markAll();
      expect(repository.calls, ['bulk op-1', 'bulk op-1', 'page first']);
      expect(counts, [2, 1]);
      expect(state().bulk, BulkRead.idle);
      expect(state().page?.unreadCount, 1);

      await controller().markAll();
      expect(repository.count('bulk op-2'), 1);
    });

    test('pauses after five batches and goes on when asked', () async {
      repository.bulks = [bulkOf(isDone: false, unread: 9)];
      await controller().markAll();
      expect(repository.count('bulk op-1'), 5);
      expect(state().bulk, BulkRead.paused);
      expect(state().canMarkAll, isFalse);
      repository.bulks = [bulkOf(isDone: true, unread: 0)];
      await controller().markAll();
      expect(repository.count('bulk op-1'), 6);
      expect(state().bulk, BulkRead.idle);
    });

    test('repeats an unanswered batch and claims nothing', () async {
      repository.bulks = [
        notificationFailed(AppErrorCode.networkUnavailable),
        bulkOf(isDone: true, unread: 0),
      ];
      await controller().markAll();
      expect(state().bulk, BulkRead.failed);
      expect(state().page?.unreadCount, 201);
      expect(state().page?.items.single.isRead, isFalse);
      await controller().markAll();
      expect(repository.calls, ['bulk op-1', 'bulk op-1', 'page first']);
    });

    test('runs once and never into another account', () async {
      final gate = repository.gate = Completer();
      final running = controller().markAll();
      expect(state().bulk, BulkRead.running);
      expect(state().canOpen, isFalse);
      await controller().markAll();
      expect(repository.calls, hasLength(1));
      controller().clear();
      gate.complete();
      await running;
      expect(state().uid, isNull);
      expect(repository.calls, hasLength(1));

      repository
        ..gate = null
        ..pages = [
          Success(pageOf([noticeOf(3)])),
        ];
      await controller().load('uid-b');
      await controller().markAll();
      expect(repository.calls.last, 'page first');
      expect(repository.count('bulk op-2'), 1);
    });

    test('does nothing without unread notifications', () async {
      repository.pages = [Success(pageOf(const []))];
      await controller().load('uid-a');
      await controller().markAll();
      expect(repository.count('bulk'), 0);
    });
  });

  // UI-NOTIF-TC-015/016
  group('announcement', () {
    final id = noticeId(1);
    AnnouncementAccess? access() => state().announcement?.access;

    setUp(() async {
      repository
        ..pages = [
          Success(pageOf([noticeOf(1, kind: NotificationKind.announcement)])),
        ]
        ..targets = [const Success(AnnouncementTarget())];
      await controller().load('uid-a');
    });

    test('is open only after the server has said so', () async {
      final check = controller().checkAnnouncement(id);
      expect(access(), AnnouncementAccess.checking);
      await check;
      expect(access(), AnnouncementAccess.open);
      repository.targets = [const Success(UnavailableTarget())];
      await controller().checkAnnouncement(id);
      expect(access(), AnnouncementAccess.unavailable);
    });

    test('keeps a confirmed text only while out of reach', () async {
      repository.targets = [
        const Success(AnnouncementTarget()),
        notificationFailed(AppErrorCode.networkUnavailable),
        notificationFailed(AppErrorCode.internalError),
        notificationFailed(AppErrorCode.networkUnavailable),
        notificationFailed(AppErrorCode.resourceNotFound),
      ];
      await controller().checkAnnouncement(id);
      await controller().checkAnnouncement(id);
      expect(access(), AnnouncementAccess.open);
      expect(state().announcement?.isStale, isTrue);
      await controller().checkAnnouncement(id);
      expect(access(), AnnouncementAccess.failed);
      await controller().checkAnnouncement(id);
      expect(access(), AnnouncementAccess.failed);
      await controller().checkAnnouncement(id);
      expect(access(), AnnouncementAccess.unavailable);
    });

    test('is found only among the loaded announcements', () async {
      expect(controller().hasAnnouncement('uid-a', id), isTrue);
      expect(controller().hasAnnouncement('uid-a', noticeId(2)), isFalse);
      expect(controller().hasAnnouncement('uid-b', id), isFalse);
      expect(controller().hasAnnouncement(null, id), isFalse);
      now = const Duration(days: 90);
      expect(controller().hasAnnouncement('uid-a', id), isFalse);
      now = Duration.zero;
      repository.pages = [
        Success(pageOf([noticeOf(1)])),
      ];
      await controller().load('uid-a');
      expect(controller().hasAnnouncement('uid-a', id), isFalse);
    });
  });
}
