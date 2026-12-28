import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/duel/domain/entities/ranked_queue.dart';
import 'package:karine_app/features/duel/presentation/controllers/ranked_queue_controller.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_texts.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/dark_feedback.dart';
import 'package:karine_app/shared/widgets/dark_frame.dart';
import 'package:karine_app/shared/widgets/dark_surfaces.dart';

const _pollInterval = Duration(seconds: 15);

/// UI-DUEL-003. It only shows the search that the server keeps; leaving the
/// page ends nothing. The router gives every [uid] its own widget key.
final class RankedQueuePage extends ConsumerStatefulWidget {
  const RankedQueuePage({
    super.key,
    required this.uid,
    required this.courseNameOf,
    required this.backLabel,
    required this.onBack,
    required this.onOpenDuel,
    required this.onAccessLost,
  });

  final String uid;
  final String? Function(String courseId) courseNameOf;

  /// Names the page that [onBack] leads to.
  final String backLabel;
  final VoidCallback onBack;
  final ValueChanged<String> onOpenDuel;
  final VoidCallback onAccessLost;

  @override
  ConsumerState<RankedQueuePage> createState() => _RankedQueuePageState();
}

final class _RankedQueuePageState extends ConsumerState<RankedQueuePage> {
  late final AppLifecycleListener _lifecycle;
  Timer? _poll;

  RankedQueueController get _controller =>
      ref.read(rankedQueueControllerProvider(widget.uid).notifier);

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

  /// Asks again only while an opponent is still being searched.
  void _startPolling() {
    _poll?.cancel();
    _poll = Timer.periodic(_pollInterval, (_) {
      final state = ref.read(rankedQueueControllerProvider(widget.uid));
      if (state.queue?.isWaiting ?? false) {
        unawaited(_controller.load());
      }
    });
  }

  Future<void> _leave(BuildContext context) async {
    final isConfirmed = await confirmDarkStep(
      context,
      title: 'Rakip aramasını iptal etmek istiyor musun?',
      confirmLabel: 'Aramayı iptal et',
      cancelLabel: 'Vazgeç',
    );
    if (mounted && isConfirmed) {
      await _controller.leave();
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = rankedQueueControllerProvider(widget.uid);
    ref.listen(provider.select((state) => state.isAccessLost), (_, isLost) {
      if (isLost) {
        widget.onAccessLost();
      }
    });
    final state = ref.watch(provider);
    final queue = state.queue;
    return DarkFrame(
      title: 'Lig eşleşmesi',
      onBack: widget.onBack,
      onRefresh: _controller.load,
      builder: (context) => queue == null
          ? _placeholder(state)
          : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _StatusCard(queue: queue, courseNameOf: widget.courseNameOf),
                const SizedBox(height: 16),
                if (state.failure case final failure?) ...[
                  DarkNotice(
                    text: failure.code.isOutcomeUnknown
                        ? 'Eşleşme durumu şu anda güncellenemiyor.'
                        : duelFailureText(failure),
                    isError: true,
                  ),
                  TextButton(
                    onPressed: state.pending == null ? _controller.load : null,
                    child: const Text('Tekrar dene'),
                  ),
                  const SizedBox(height: 4),
                ],
                ..._actions(context, state, queue),
              ],
            ),
    );
  }

  Widget _placeholder(RankedQueueState state) {
    final failure = state.failure;
    return failure == null || state.pending != null
        ? const DarkSkeleton(blockHeights: [300, 49])
        : DarkMessage(
            text: duelFailureText(failure),
            actionLabel: 'Tekrar dene',
            onAction: _controller.load,
            secondaryLabel: widget.backLabel,
            onSecondary: widget.onBack,
          );
  }

  List<Widget> _actions(
    BuildContext context,
    RankedQueueState state,
    RankedQueue queue,
  ) {
    if (queue.matchedDuelId case final duelId?) {
      return [
        FilledButton(
          onPressed: () => widget.onOpenDuel(duelId),
          child: const Text('Düelloya git'),
        ),
        const SizedBox(height: 10),
        OutlinedButton(onPressed: widget.onBack, child: Text(widget.backLabel)),
      ];
    }
    if (!queue.isWaiting) {
      return [
        FilledButton(onPressed: widget.onBack, child: Text(widget.backLabel)),
      ];
    }
    return [
      OutlinedButton(
        onPressed: state.pending == null ? () => _leave(context) : null,
        child: Text(
          state.pending == RankedQueueTask.leave
              ? 'İptal ediliyor…'
              : 'Aramayı iptal et',
        ),
      ),
      const SizedBox(height: 10),
      const DarkDetail(
        'Beklerken lobiden ayrılabilirsin.',
        textAlign: TextAlign.center,
      ),
    ];
  }
}

final class _StatusCard extends StatelessWidget {
  const _StatusCard({required this.queue, required this.courseNameOf});

  final RankedQueue queue;
  final String? Function(String courseId) courseNameOf;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final (icon, title, text) = switch (queue.status) {
      RankedQueueStatus.waiting => (
        Icons.hourglass_top,
        'Rakip aranıyor',
        'Aynı ligde ve aynı derste uygun bir oyuncu aranıyor.',
      ),
      RankedQueueStatus.matched => (Icons.gavel, 'Rakip bulundu', null),
      RankedQueueStatus.cancelled => (
        Icons.event_busy_outlined,
        'Arama iptal edildi.',
        null,
      ),
      RankedQueueStatus.expired => (
        Icons.event_busy_outlined,
        '24 saat içinde eşleşme bulunamadı.',
        null,
      ),
      RankedQueueStatus.none => (
        Icons.search_off,
        'Aktif eşleşme talebin yok.',
        null,
      ),
    };
    final request = queue.request;
    return DarkCard(
      radius: 23,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Icon(icon, size: 56, color: KarineColors.peach),
          const SizedBox(height: 14),
          Semantics(
            header: true,
            liveRegion: true,
            child: Text(
              title,
              textAlign: TextAlign.center,
              style: textTheme.headlineMedium?.copyWith(fontSize: 25),
            ),
          ),
          if (text != null) ...[
            const SizedBox(height: 10),
            Text(text, textAlign: TextAlign.center, style: textTheme.bodyLarge),
          ],
          if (request != null) ...[
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 16),
              child: Divider(height: 1, color: KarineColors.darkOutline),
            ),
            DarkDetail(
              [
                ?courseNameOf(request.courseId),
                request.leagueTier.fullName,
              ].join(' · '),
              textAlign: TextAlign.center,
            ),
            if (queue.isWaiting) ...[
              const SizedBox(height: 4),
              DarkDetail(
                'Arama için son tarih: ${istanbulTimeText(request.expiresAt)}',
                textAlign: TextAlign.center,
              ),
            ],
          ],
        ],
      ),
    );
  }
}
