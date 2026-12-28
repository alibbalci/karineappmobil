import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_invite_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_lobby_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/ranked_queue_controller.dart';
import 'package:karine_app/shared/widgets/dark_feedback.dart';
import 'package:karine_app/shared/widgets/dark_frame.dart';
import 'package:karine_app/shared/widgets/dark_surfaces.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_texts.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_tiles.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_modes.dart';
import 'package:karine_app/features/duel/presentation/widgets/invite_form.dart';
import 'package:karine_app/features/duel/presentation/widgets/ranked_form.dart';

/// UI-DUEL-001. The router gives every [uid] its own widget key.
final class DuelLobbyPage extends ConsumerStatefulWidget {
  const DuelLobbyPage({
    super.key,
    required this.uid,
    required this.initialMode,
    required this.onOpenDuel,
    required this.onOpenQueue,
    required this.onOpenResult,
    required this.onMembershipPending,
    required this.onAccessLost,
    this.notice,
  });

  final String uid;

  /// The form shown first; the viewer may choose the other one.
  final DuelType initialMode;
  final ValueChanged<String> onOpenDuel;
  final VoidCallback onOpenQueue;
  final ValueChanged<String> onOpenResult;

  /// Called when this week's league group does not exist yet.
  final VoidCallback onMembershipPending;
  final VoidCallback onAccessLost;

  /// Why the viewer was brought here instead of to one duel, or null.
  final String? notice;

  @override
  ConsumerState<DuelLobbyPage> createState() => _DuelLobbyPageState();
}

final class _DuelLobbyPageState extends ConsumerState<DuelLobbyPage> {
  late DuelType _mode = widget.initialMode;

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

  @override
  void didUpdateWidget(DuelLobbyPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialMode != widget.initialMode) {
      _mode = widget.initialMode;
    }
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
    final queueProvider = rankedQueueControllerProvider(widget.uid);
    void onAccess(bool? _, bool isLost) {
      if (isLost) {
        widget.onAccessLost();
      }
    }

    ref
      ..listen(lobbyProvider.select((state) => state.isAccessLost), onAccess)
      ..listen(inviteProvider.select((state) => state.isAccessLost), onAccess)
      ..listen(queueProvider.select((state) => state.isAccessLost), onAccess);
    final state = ref.watch(lobbyProvider);
    return DarkFrame(
      title: 'Düello lobisi',
      onRefresh: _load,
      builder: (context) => _content(context, state),
    );
  }

  Widget _content(BuildContext context, DuelLobbyState state) {
    final notice = widget.notice;
    return notice == null
        ? _lobby(context, state)
        : Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              DarkNotice(text: notice),
              const SizedBox(height: 16),
              _lobby(context, state),
            ],
          );
  }

  Widget _lobby(BuildContext context, DuelLobbyState state) {
    final lobby = state.lobby;
    if (lobby == null) {
      return state.failure == null || state.isLoading
          ? const DarkSkeleton(blockHeights: [29, 20, 180, 320, 90])
          : DarkMessage(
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
        const DarkDetail('Aynı 5 soruyu farklı zamanlarda çözün.'),
        const SizedBox(height: 16),
        if (failure != null) ...[
          DarkNotice(text: duelFailureText(failure), isError: true),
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
        const DarkHeading('Yeni düello'),
        _newDuel(lobby, isEnabled: failure == null),
        const SizedBox(height: 22),
        const DarkHeading('Süren düellolar'),
        if (lobby.running.isEmpty)
          const DarkDetail('Aktif düellon yok.')
        else
          for (final item in lobby.running) _tile(item),
        const SizedBox(height: 22),
        ..._history(state),
      ],
    );
  }

  Widget _newDuel(DuelLobby lobby, {required bool isEnabled}) {
    final isRunning =
        ref.watch(
          duelInviteControllerProvider(widget.uid)
              .select((state) => state.pending == DuelInviteTask.send),
        ) ||
        ref.watch(
          rankedQueueControllerProvider(widget.uid)
              .select((state) => state.pending != null),
        );
    return DarkCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          DuelModes(
            selected: _mode,
            onSelect: isRunning ? null : (mode) => setState(() => _mode = mode),
          ),
          const SizedBox(height: 16),
          switch (_mode) {
            DuelType.friendly => InviteForm(
              uid: widget.uid,
              usedCount: lobby.friendlyUsedCount,
              limit: lobby.friendlyLimit,
              isEnabled: isEnabled,
              onInvited: widget.onOpenDuel,
              onRefused: _controller.load,
            ),
            DuelType.ranked => RankedForm(
              uid: widget.uid,
              lobby: lobby,
              isEnabled: isEnabled,
              onOpenDuel: widget.onOpenDuel,
              onOpenQueue: widget.onOpenQueue,
              onMembershipPending: widget.onMembershipPending,
              onRefused: _controller.load,
            ),
          },
        ],
      ),
    );
  }

  List<Widget> _incoming(DuelLobbyState state, DuelLobby lobby) => [
    const DarkHeading('Gelen tebligatlar'),
    if (lobby.incoming.isEmpty && lobby.incomingNextCursor == null)
      const DarkDetail('Henüz gelen tebligat yok.'),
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
      const DarkHeading('Son düellolar'),
      if (state.historyFailure case final failure?) ...[
        DarkNotice(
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
        const DarkSkeleton(blockHeights: [90])
      else if (history.items.isEmpty)
        const DarkDetail('Tamamlanan düellon yok.'),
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
