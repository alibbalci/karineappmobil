import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_state.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_controller.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_feedback.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_frame.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_surfaces.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_texts.dart';

const _pollInterval = Duration(seconds: 15);

/// UI-DUEL-005. The router gives every [duelKey] its own widget key.
final class DuelWaitPage extends ConsumerStatefulWidget {
  const DuelWaitPage({
    super.key,
    required this.duelKey,
    required this.backLabel,
    required this.onBack,
    required this.onNotCompleted,
    required this.onFinished,
    required this.onAccessLost,
  });

  final DuelKey duelKey;

  /// Names the page that [onBack] leads to.
  final String backLabel;
  final VoidCallback onBack;

  /// Called when own questions are still left.
  final VoidCallback onNotCompleted;
  final VoidCallback onFinished;
  final VoidCallback onAccessLost;

  @override
  ConsumerState<DuelWaitPage> createState() => _DuelWaitPageState();
}

final class _DuelWaitPageState extends ConsumerState<DuelWaitPage> {
  late final AppLifecycleListener _lifecycle;
  Timer? _poll;

  DuelController get _controller =>
      ref.read(duelControllerProvider(widget.duelKey).notifier);

  @override
  void initState() {
    super.initState();
    // The app itself loads again after a return to the foreground.
    _lifecycle = AppLifecycleListener(
      onHide: () => _poll?.cancel(),
      onShow: _startPolling,
    );
    _startPolling();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        unawaited(_controller.load());
      }
    });
  }

  @override
  void dispose() {
    _poll?.cancel();
    _lifecycle.dispose();
    super.dispose();
  }

  void _startPolling() {
    _poll?.cancel();
    _poll = Timer.periodic(_pollInterval, (_) => unawaited(_controller.load()));
  }

  @override
  Widget build(BuildContext context) {
    final provider = duelControllerProvider(widget.duelKey);
    ref
      ..listen(provider.select((state) => state.isAccessLost), (_, isLost) {
        if (isLost) {
          widget.onAccessLost();
        }
      })
      ..listen(provider.select((state) => state.duel), (_, duel) {
        if (duel == null) {
          return;
        }
        if (duel.isTerminal) {
          widget.onFinished();
        } else if (!duel.isCompleted) {
          widget.onNotCompleted();
        }
      });
    final state = ref.watch(provider);
    final duel = state.duel;
    return DuelFrame(
      title: 'Karar bekleniyor',
      onBack: widget.onBack,
      builder: (context) => duel != null && duel.isCompleted && !duel.isTerminal
          ? _Waiting(
              duel: duel,
              state: state,
              backLabel: widget.backLabel,
              onBack: widget.onBack,
              onRefresh: _controller.load,
            )
          : _placeholder(state),
    );
  }

  Widget _placeholder(DuelViewState state) =>
      state.failure == null || state.isLoading
      ? const DuelSkeleton(blockHeights: [300, 49, 49])
      : DuelMessage(
          text: 'Karar şu anda kontrol edilemiyor.',
          actionLabel: 'Tekrar dene',
          onAction: _controller.load,
          secondaryLabel: widget.backLabel,
          onSecondary: widget.onBack,
        );
}

final class _Waiting extends StatelessWidget {
  const _Waiting({
    required this.duel,
    required this.state,
    required this.backLabel,
    required this.onBack,
    required this.onRefresh,
  });

  final DuelState duel;
  final DuelViewState state;
  final String backLabel;
  final VoidCallback onBack;
  final VoidCallback onRefresh;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        DuelCard(
          radius: 23,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
          child: Column(
            children: [
              const DuelGavel(width: 146),
              const SizedBox(height: 16),
              Semantics(
                header: true,
                child: Text(
                  'Düellonu tamamladın',
                  textAlign: TextAlign.center,
                  style: textTheme.headlineMedium?.copyWith(fontSize: 25),
                ),
              ),
              const SizedBox(height: 10),
              Semantics(
                liveRegion: true,
                child: Text(
                  duel.opponentCompleted
                      ? 'Karar hazırlanıyor.'
                      : duel.status == DuelStatus.pendingAcceptance
                      ? 'Davetin kabul edilmesi bekleniyor.'
                      : 'Karşı tarafın tamamlaması bekleniyor.',
                  textAlign: TextAlign.center,
                  style: textTheme.bodyLarge,
                ),
              ),
              if (duel.item case final item?) ...[
                const SizedBox(height: 14),
                DuelDetail(item.opponent.username),
                DuelDetail(deadlineText(item), textAlign: TextAlign.center),
              ],
            ],
          ),
        ),
        const SizedBox(height: 16),
        if (state.failure != null) ...[
          const DuelNotice(
            text: 'Karar şu anda kontrol edilemiyor.',
            isError: true,
          ),
          const SizedBox(height: 12),
        ],
        FilledButton(
          onPressed: state.isBusy ? null : onRefresh,
          child: Text(state.isBusy ? 'Kontrol ediliyor…' : 'Durumu yenile'),
        ),
        const SizedBox(height: 10),
        OutlinedButton(onPressed: onBack, child: Text(backLabel)),
      ],
    );
  }
}
