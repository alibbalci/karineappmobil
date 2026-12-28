import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/core/config/istanbul_time.dart';
import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_lobby_controller.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/light_feedback.dart';
import 'package:karine_app/shared/widgets/light_frame.dart';
import 'package:karine_app/shared/widgets/light_surfaces.dart';

/// UI-PROFILE-004, the finished duels that the lobby also lists. The router
/// gives every [uid] its own widget key.
final class DuelHistoryPage extends ConsumerStatefulWidget {
  const DuelHistoryPage({
    super.key,
    required this.uid,
    required this.courseNameOf,
    required this.onBack,
    required this.onOpenResult,
    required this.onOpenLobby,
    required this.onAccessLost,
  });

  final String uid;
  final String? Function(String courseId) courseNameOf;
  final VoidCallback onBack;
  final ValueChanged<String> onOpenResult;
  final VoidCallback onOpenLobby;
  final VoidCallback onAccessLost;

  @override
  ConsumerState<DuelHistoryPage> createState() => _DuelHistoryPageState();
}

final class _DuelHistoryPageState extends ConsumerState<DuelHistoryPage> {
  DuelLobbyController get _controller =>
      ref.read(duelLobbyControllerProvider(widget.uid).notifier);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        unawaited(_controller.loadHistory());
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final provider = duelLobbyControllerProvider(widget.uid);
    ref.listen(provider.select((state) => state.isAccessLost), (_, isLost) {
      if (isLost) {
        widget.onAccessLost();
      }
    });
    final state = ref.watch(provider);
    return LightFrame(
      title: 'Düello geçmişi',
      onBack: widget.onBack,
      onRefresh: _controller.loadHistory,
      child: switch (state.history) {
        final history? => _content(state, history),
        null when state.historyFailure == null || state.isHistoryLoading =>
          const LightSkeleton(blockHeights: [170, 170, 170]),
        null => LightMessage(
          text: _failureText(state)!,
          actionLabel: 'Tekrar dene',
          onAction: _controller.loadHistory,
        ),
      },
    );
  }

  static String? _failureText(DuelLobbyState state) =>
      switch (state.historyFailure) {
        null => null,
        final failure when failure.code.isConnectionProblem =>
          'İnternet bağlantısı yok. Geçmişin güncel olmayabilir.',
        _ => 'Düello geçmişin yüklenemedi.',
      };

  Widget _content(DuelLobbyState state, DuelHistory history) =>
      history.items.isEmpty && state.historyFailure == null
      ? LightMessage(
          text: 'Henüz düello geçmişin yok.',
          actionLabel: 'Düello lobisine git',
          onAction: widget.onOpenLobby,
        )
      : Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (final item in history.items) ...[
              _DuelCard(
                item: item,
                courseName: widget.courseNameOf(item.courseId),
                onOpen: () => widget.onOpenResult(item.duelId),
              ),
              const SizedBox(height: 12),
            ],
            LightListEnd(
              isLoading: state.isHistoryLoading,
              failureText: _failureText(state),
              hasMore: history.nextCursor != null,
              onMore: _controller.loadMoreHistory,
              onReload: _controller.loadHistory,
            ),
          ],
        );
}

final class _DuelCard extends StatelessWidget {
  const _DuelCard({
    required this.item,
    required this.courseName,
    required this.onOpen,
  });

  final DuelHistoryItem item;
  final String? courseName;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final isWin = item.outcome == DuelOutcome.win;
    final type = switch (item.type) {
      DuelType.friendly => 'Arkadaş',
      DuelType.ranked => 'Lig',
    };
    return LightCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              LightAvatar(name: item.opponentUsername, size: 44),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      item.opponentUsername ?? 'Silinmiş kullanıcı',
                      style: textTheme.titleMedium,
                    ),
                    const SizedBox(height: 2),
                    LightDetail([type, ?courseName].join(' · ')),
                    LightDetail(istanbulDateTimeText(item.resolvedAt)),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 10,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              LightTag(
                _decisionText(item),
                color: isWin
                    ? KarineColors.successSurface
                    : KarineColors.softSurface,
                textColor: isWin
                    ? KarineColors.successText
                    : KarineColors.onSurface,
              ),
              Text(switch (item.lpDelta) {
                final points? => '+$points LP',
                null => 'LP değişmedi',
              }, style: textTheme.labelMedium),
            ],
          ),
          const SizedBox(height: 10),
          OutlinedButton(
            onPressed: onOpen,
            child: const Text('Kararı görüntüle'),
          ),
        ],
      ),
    );
  }
}

String _decisionText(DuelHistoryItem item) =>
    switch ((item.outcome, item.resolution)) {
      (DuelOutcome.win, DuelResolution.forfeit) => 'Hükmen galibiyet',
      (DuelOutcome.loss, DuelResolution.forfeit) => 'Hükmen mağlubiyet',
      (DuelOutcome.win, _) => 'Lehine karar',
      (DuelOutcome.draw, _) => 'Uzlaşma',
      (DuelOutcome.loss, _) => 'Aleyhine karar',
      (null, _) => 'İptal edildi',
    };
