import 'package:flutter_test/flutter_test.dart';

import 'package:karine_app/features/notifications/data/mappers/notification_mapper.dart';
import 'package:karine_app/features/notifications/domain/entities/app_notification.dart';

typedef _Json = Map<String, Object?>;

const _duelId = '33333333-3333-4333-8333-333333333333';
const _createdAt = '2026-01-15T09:00:00.000Z';
const _expiresAt = '2026-04-15T09:00:00.000Z';
final _now = DateTime.utc(2026, 1, 15, 9);
final _id = 'a1' * 32;

final _Json _item = {
  'notificationId': _id,
  'type': 'DUEL_INVITE',
  'title': 'Yeni düello daveti',
  'body': 'bora_test seni düelloya davet etti.',
  'targetType': 'DUEL',
  'targetId': _duelId,
  'readAt': null,
  'createdAt': _createdAt,
  'expiresAt': _expiresAt,
};

NotificationPage _page(_Json item) => parseNotificationPage({
  'items': [item],
  'nextCursor': null,
  'unreadCount': 1,
}, serverTime: _now);

/// Every mutation of [valid] must be refused; so must a missing and an extra
/// field.
void _expectStrict(
  Object? Function(_Json data) parse,
  _Json valid,
  List<_Json> mutations,
) {
  parse(valid);
  for (final data in [
    ...mutations.map((mutation) => {...valid, ...mutation}),
    {...valid, 'extra': 1},
    for (final name in valid.keys) {...valid}..remove(name),
  ]) {
    expect(() => parse(data), throwsFormatException, reason: '$data');
  }
}

void main() {
  test('reads one notification and refuses contradictions', () {
    final item = _page(_item).items.single;
    expect(item.notificationId, _id);
    expect(item.kind, NotificationKind.duelInvite);
    expect(item.title, 'Yeni düello daveti');
    expect(item.isRead, isFalse);
    expect(item.expiresAt, DateTime.utc(2026, 4, 15, 9));
    expect(
      _page({..._item, 'readAt': _createdAt}).items.single.readAt,
      DateTime.utc(2026, 1, 15, 9),
    );
    _expectStrict(_page, _item, [
      {'notificationId': 'x'},
      {'title': ''},
      {'body': null},
      {'type': ''},
      {'targetType': 'PROFILE'},
      {'targetId': 5},
      {'readAt': '15.01.2026'},
      {'expiresAt': '2026-04-15T09:00:00.001Z'},
    ]);
  });

  test('knows every type and keeps a later one without a destination', () {
    for (final (type, target, kind) in [
      ('DUEL_INVITE_ACCEPTED', 'DUEL', NotificationKind.duelInviteAccepted),
      ('DUEL_INVITE_REJECTED', 'DUEL', NotificationKind.duelInviteRejected),
      ('RANKED_MATCH_FOUND', 'DUEL', NotificationKind.rankedMatchFound),
      ('DUEL_RESULT', 'DUEL', NotificationKind.duelResult),
      ('DUEL_DEADLINE_REMINDER', 'DUEL', NotificationKind.duelDeadlineReminder),
      ('LEAGUE_PROMOTED', 'LEAGUE', NotificationKind.leaguePromoted),
      ('LEAGUE_DEMOTED', 'LEAGUE', NotificationKind.leagueDemoted),
      ('TITLE_EARNED', 'PROFILE', NotificationKind.titleEarned),
      ('BADGE_EARNED', 'BADGES', NotificationKind.badgeEarned),
      ('APP_ANNOUNCEMENT', 'ANNOUNCEMENT', NotificationKind.announcement),
      ('LATER_EVENT', 'LATER_TARGET', NotificationKind.unknown),
    ]) {
      final item = {..._item, 'type': type, 'targetType': target};
      expect(_page(item).items.single.kind, kind, reason: type);
    }
  });

  // UI-NOTIF-TC-009
  test('refuses a page that breaks its contract', () {
    NotificationPage parse(_Json data) =>
        parseNotificationPage(data, serverTime: _now);
    final valid = <String, Object?>{
      'items': [_item],
      'nextCursor': _id,
      'unreadCount': 3,
    };
    expect(parse(valid).nextCursor, _id);
    expect(parse(valid).unreadCount, 3);
    _expectStrict(parse, valid, [
      {'items': null},
      {
        'items': [_item, _item],
      },
      {
        'items': [
          for (var index = 10; index < 31; index++)
            {..._item, 'notificationId': '$index' * 32},
        ],
      },
      {'nextCursor': 'next'},
      {'unreadCount': -1},
      {'unreadCount': '3'},
    ]);
    expect(
      () => parseNotificationPage(
        valid,
        serverTime: DateTime.utc(2026, 4, 15, 9),
      ),
      throwsFormatException,
    );
  });

  test('reads the answers to both ways of marking', () {
    ReadReceipt receipt(_Json data) =>
        parseReadReceipt(data, notificationId: _id);
    final read = <String, Object?>{
      'notificationId': _id,
      'readAt': _createdAt,
      'unreadCount': 2,
    };
    expect(receipt(read).unreadCount, 2);
    _expectStrict(receipt, read, [
      {'notificationId': 'b2' * 32},
      {'readAt': null},
      {'unreadCount': -1},
    ]);

    const bulk = <String, Object?>{
      'status': 'PENDING',
      'markedCount': 200,
      'unreadCount': 1,
    };
    expect(parseBulkReadStep(bulk).isDone, isFalse);
    expect(parseBulkReadStep({...bulk, 'status': 'COMPLETED'}).isDone, isTrue);
    _expectStrict(parseBulkReadStep, bulk, [
      {'status': 'SUCCEEDED'},
      {'markedCount': -1},
      {'unreadCount': null},
    ]);
  });

  test('follows only a destination of the fixed table', () {
    _Json target(
      String type,
      Object? id, [
      String disposition = 'OPEN',
      String? code,
    ]) => {
      'targetType': type,
      'targetId': id,
      'disposition': disposition,
      'messageCode': code,
    };
    const expired = 'DUEL_INVITE_EXPIRED';
    const unavailable = 'NOTIFICATION_TARGET_UNAVAILABLE';
    NotificationTarget parse(_Json data) => parseNotificationTarget(data);

    final duel = parse(target('DUEL', _duelId));
    expect(duel, isA<DuelTarget>());
    expect((duel as DuelTarget).duelId, _duelId);
    final league = parse(target('LEAGUE', '2026-01-12'));
    expect((league as LeagueWeekTarget).seasonId, '2026-01-12');
    expect(parse(target('PROFILE', null)), isA<TitlesTarget>());
    expect(parse(target('BADGES', null)), isA<BadgesTarget>());
    expect(parse(target('ANNOUNCEMENT', _duelId)), isA<AnnouncementTarget>());
    expect(
      parse(target('DUEL', _duelId, 'LOBBY_FALLBACK', expired)),
      isA<ExpiredInviteTarget>(),
    );
    for (final type in ['DUEL', 'ANNOUNCEMENT', 'LATER_TARGET']) {
      expect(
        parse(target(type, null, 'UNAVAILABLE', unavailable)),
        isA<UnavailableTarget>(),
      );
    }
    for (final data in [
      target('DUEL', null),
      target('DUEL', '../profile'),
      target('DUEL', _duelId, 'OPEN', expired),
      target('DUEL', _duelId, 'UNAVAILABLE', unavailable),
      target('DUEL', null, 'UNAVAILABLE'),
      target('LEAGUE', _duelId, 'LOBBY_FALLBACK', expired),
      target('LEAGUE', 'https://example.test'),
      target('PROFILE', 'uid-b'),
      target('LATER_TARGET', null),
      {...target('PROFILE', null), 'url': 'https://example.test'},
    ]) {
      expect(() => parse(data), throwsFormatException, reason: '$data');
    }
  });
}
