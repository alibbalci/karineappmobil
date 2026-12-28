import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_invite_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_lobby_controller.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_feedback.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_frame.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_surfaces.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_texts.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_tiles.dart';
import 'package:karine_app/features/duel/presentation/widgets/invite_form.dart';

/// UI-DUEL-001. The router gives every [uid] its own widget key.
final class DuelLobbyPage extends ConsumerStatefulWidget {
  const DuelLobbyPage({
    super.key,
    required this.uid,
    required this.onOpenDuel,
    required this.onOpenResult,
    required this.onAccessLost,
  });

  final String uid;
  final ValueChanged<String> onOpenDuel;
  final ValueChanged<String> onOpenResult;
  final VoidCallback onAccessLost;

  @override
  ConsumerState<DuelLobbyPage> createState() => _DuelLobbyPageState();
}

final class _DuelLobbyPageState extends ConsumerState<DuelLobbyPage> {
  DuelLobbyController get _controller =>
      ref.read(duelLobbyControllerProvider(widget.uid).notifier);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        unawaited(_load());
      }
    });
  }

  Future<void> _load() => Future.wait([
    _controller.load(),
    _controller.loadHistory(),
    ref.read(duelInviteControllerProvider(widget.uid).notifier).loadCourses(),
  ]);

  @override
  Widget build(BuildContext context) {
    final lobbyProvider = duelLobbyControllerProvider(widget.uid);
    final inviteProvider = duelInviteControllerProvider(widget.uid);
    void onAccess(bool? _, bool isLost) {
      if (isLost) {
        widget.onAccessLost();
      }
    }

    ref
      ..listen(lobbyProvider.select((state) => state.isAccessLost), onAccess)
      ..listen(inviteProvider.select((state) => state.isAccessLost), onAccess);
    final state = ref.watch(lobbyProvider);
    return DuelFrame(
      title: 'Düello lobisi',
      onRefresh: _load,
      builder: (context) => _content(context, state),
    );
  }

  Widget _content(BuildContext context, DuelLobbyState state) {
    final lobby = state.lobby;
    if (lobby == null) {
      return state.failure == null || state.isLoading
          ? const DuelSkeleton(blockHeights: [29, 20, 180, 320, 90])
          : DuelMessage(
              text: 'Düello lobisi yüklenemedi.',
              actionLabel: 'Tekrar dene',
              onAction: _load,
            );
    }
    final failure = state.failure;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text(
            'Duruşma sırası',
            style: Theme.of(context).textTheme.headlineMedium,
          ),
        ),
        const SizedBox(height: 6),
        const DuelDetail('Aynı 5 soruyu farklı zamanlarda çözün.'),
        const SizedBox(height: 16),
        if (failure != null) ...[
          DuelNotice(text: duelFailureText(failure), isError: true),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: state.isLoading ? null : _load,
              child: const Text('Tekrar dene'),
            ),
          ),
        ],
        ..._incoming(state, lobby),
        const SizedBox(height: 22),
        const DuelHeading('Yeni düello'),
        InviteForm(
          uid: widget.uid,
          usedCount: lobby.friendlyUsedCount,
          limit: lobby.friendlyLimit,
          isEnabled: failure == null,
          onInvited: widget.onOpenDuel,
          onRefused: _controller.load,
        ),
        const SizedBox(height: 22),
        const DuelHeading('Süren düellolar'),
        if (lobby.outgoing.isEmpty && lobby.active.isEmpty)
          const DuelDetail('Aktif düellon yok.')
        else
          for (final item in [...lobby.outgoing, ...lobby.active]) _tile(item),
        const SizedBox(height: 22),
        ..._history(state),
      ],
    );
  }

  List<Widget> _incoming(DuelLobbyState state, DuelLobby lobby) => [
    const DuelHeading('Gelen tebligatlar'),
    if (lobby.incoming.isEmpty && lobby.incomingNextCursor == null)
      const DuelDetail('Henüz gelen tebligat yok.'),
    for (final (index, item) in lobby.incoming.indexed)
      if (index == 0)
        Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: InvitationCard(
            item: item,
            courseName: _courseName(item.courseId),
            onOpen: () => widget.onOpenDuel(item.duelId),
          ),
        )
      else
        _tile(item),
    if (lobby.incomingNextCursor != null)
      _MoreButton(
        isLoading: state.isLoading,
        onPressed: _controller.loadMoreInvites,
      ),
  ];

  List<Widget> _history(DuelLobbyState state) {
    final history = state.history;
    return [
      const DuelHeading('Son düellolar'),
      if (state.historyFailure case final failure?) ...[
        DuelNotice(
          text: failure.code.isConnectionProblem
              ? duelFailureText(failure)
              : 'Son düellolar yüklenemedi.',
          isError: true,
        ),
        Align(
          alignment: Alignment.centerRight,
          child: TextButton(
            onPressed: _controller.loadHistory,
            child: const Text('Tekrar dene'),
          ),
        ),
      ] else if (history == null)
        const DuelSkeleton(blockHeights: [90])
      else if (history.items.isEmpty)
        const DuelDetail('Tamamlanan düellon yok.'),
      for (final item in history?.items ?? const <DuelHistoryItem>[])
        Padding(
          padding: const EdgeInsets.only(bottom: 10),
          child: DuelHistoryTile(
            item: item,
            courseName: _courseName(item.courseId),
            onOpen: () => widget.onOpenResult(item.duelId),
          ),
        ),
      if (history?.nextCursor != null)
        _MoreButton(
          isLoading: state.isHistoryLoading,
          onPressed: _controller.loadMoreHistory,
        ),
    ];
  }

  Widget _tile(DuelItem item) => Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: DuelItemTile(
      item: item,
      courseName: _courseName(item.courseId),
      onOpen: () => widget.onOpenDuel(item.duelId),
    ),
  );

  String? _courseName(String courseId) {
    final courses = ref.watch(
      duelInviteControllerProvider(widget.uid).select((state) => state.courses),
    );
    for (final course in courses ?? const <DuelCourse>[]) {
      if (course.courseId == courseId) {
        return course.name;
      }
    }
    return null;
  }
}

final class _MoreButton extends StatelessWidget {
  const _MoreButton({required this.isLoading, required this.onPressed});

  final bool isLoading;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => TextButton(
    onPressed: isLoading ? null : onPressed,
    child: Text(isLoading ? 'Yükleniyor…' : 'Daha fazla göster'),
  );
}
