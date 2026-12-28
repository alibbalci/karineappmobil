import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_controller.dart';
import 'package:karine_app/shared/widgets/dark_feedback.dart';
import 'package:karine_app/shared/widgets/dark_frame.dart';
import 'package:karine_app/shared/widgets/dark_surfaces.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_texts.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// UI-DUEL-002. The router gives every [duelKey] its own widget key.
final class DuelDetailPage extends ConsumerStatefulWidget {
  const DuelDetailPage({
    super.key,
    required this.duelKey,
    required this.courseNameOf,
    required this.isMaintenance,
    required this.onBack,
    required this.onPlay,
    required this.onWait,
    required this.onFinished,
    required this.onAccessLost,
  });

  final DuelKey duelKey;
  final String? Function(String courseId) courseNameOf;

  /// Whether only running work may go on (PDD-11 11.6).
  final bool isMaintenance;
  final VoidCallback onBack;
  final VoidCallback onPlay;
  final VoidCallback onWait;
  final VoidCallback onFinished;
  final VoidCallback onAccessLost;

  @override
  ConsumerState<DuelDetailPage> createState() => _DuelDetailPageState();
}

final class _DuelDetailPageState extends ConsumerState<DuelDetailPage> {
  DuelController get _controller =>
      ref.read(duelControllerProvider(widget.duelKey).notifier);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        unawaited(_controller.load());
      }
    });
  }

  Future<void> _reject(BuildContext context) async {
    final isConfirmed = await confirmDarkStep(
      context,
      title: 'Bu daveti reddetmek istiyor musun?',
      confirmLabel: 'Reddet',
      cancelLabel: 'Vazgeç',
    );
    if (mounted && isConfirmed) {
      await _controller.decide(DuelDecision.reject);
    }
  }

  Future<void> _withdraw(BuildContext context) async {
    final isConfirmed = await confirmDarkStep(
      context,
      title: 'Daveti geri çekmek istiyor musun?',
      text: 'Düello iptal edilir ve sonuç oluşmaz.',
      confirmLabel: 'Geri çek',
      cancelLabel: 'Vazgeç',
    );
    if (mounted && isConfirmed) {
      await _controller.decide(DuelDecision.withdraw);
    }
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
      ..listen(provider.select((state) => state.duel?.isTerminal), (
        _,
        isTerminal,
      ) {
        if (isTerminal ?? false) {
          widget.onFinished();
        }
      });
    final state = ref.watch(provider);
    final item = state.duel?.item;
    return DarkFrame(
      title: 'Düello detayı',
      onBack: widget.onBack,
      onRefresh: _controller.load,
      footer: item == null ? null : (context) => _actions(context, state, item),
      builder: (context) => item != null
          ? _Details(item: item, courseName: widget.courseNameOf(item.courseId))
          : _placeholder(state),
    );
  }

  Widget _placeholder(DuelViewState state) {
    final failure = state.failure;
    // A finished duel leads on to its result at once.
    if (failure == null || state.isLoading) {
      return const DarkSkeleton(blockHeights: [260, 90]);
    }
    return DarkMessage(
      text: duelFailureText(failure),
      actionLabel: 'Tekrar dene',
      onAction: _controller.load,
      secondaryLabel: 'Geri dön',
      onSecondary: widget.onBack,
    );
  }

  Widget _actions(BuildContext context, DuelViewState state, DuelItem item) {
    final canAct = !state.isBusy;
    final awaitsVerdict = state.duel?.awaitsVerdict ?? false;
    final notice = awaitsVerdict ? 'Karar hazırlanıyor.' : _notice(item);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (state.failure case final failure?) ...[
          DarkNotice(text: duelFailureText(failure), isError: true),
          const SizedBox(height: 10),
        ] else if (notice != null) ...[
          DarkNotice(text: notice),
          const SizedBox(height: 10),
        ],
        if (item.isIncomingInvitation) ...[
          FilledButton(
            onPressed: canAct && _canAccept(item)
                ? () => _controller.decide(DuelDecision.accept)
                : null,
            child: Text(
              state.pending == DuelDecision.accept
                  ? 'Kabul ediliyor…'
                  : 'Daveti kabul et',
            ),
          ),
          const SizedBox(height: 10),
          OutlinedButton(
            onPressed: canAct && item.canReject ? () => _reject(context) : null,
            child: Text(
              state.pending == DuelDecision.reject ? 'Reddediliyor…' : 'Reddet',
            ),
          ),
        ] else if (item.ownProgress == DuelProgress.completed)
          FilledButton(
            onPressed: canAct ? widget.onWait : null,
            child: const Text('Karşı tarafı bekle'),
          )
        else if (awaitsVerdict)
          FilledButton(
            onPressed: canAct ? _controller.load : null,
            child: Text(canAct ? 'Durumu yenile' : 'Kontrol ediliyor…'),
          )
        else
          FilledButton.icon(
            onPressed: canAct && _canPlay(item) ? widget.onPlay : null,
            iconAlignment: IconAlignment.end,
            icon: const Icon(Icons.arrow_forward, size: 20),
            label: Text(
              item.ownProgress == DuelProgress.notStarted
                  ? 'Düelloya başla'
                  : 'Düelloya devam et',
            ),
          ),
        if (item.canCancelInvitation) ...[
          const SizedBox(height: 4),
          TextButton(
            onPressed: canAct ? () => _withdraw(context) : null,
            child: Text(
              state.pending == DuelDecision.withdraw
                  ? 'Geri çekiliyor…'
                  : 'Daveti geri çek',
            ),
          ),
        ],
      ],
    );
  }

  // Maintenance may have started after this item was read.
  bool _canAccept(DuelItem item) => item.canAccept && !widget.isMaintenance;

  bool _canPlay(DuelItem item) =>
      item.canStartOrResume &&
      !(widget.isMaintenance && item.status == DuelStatus.pendingAcceptance);

  String? _notice(DuelItem item) {
    if (item.isIncomingInvitation) {
      return _canAccept(item)
          ? 'Kabul edince iki taraf için ortak 24 saatlik çözüm süresi başlar.'
          : widget.isMaintenance
          ? 'Bakım sırasında yeni düello kabul edilemez.'
          : '3 aktif arkadaş düellon var. '
                'Yer açıldığında süre dolmadan kabul edebilirsin.';
    }
    if (item.ownProgress == DuelProgress.completed) {
      return null;
    }
    return _canPlay(item)
        ? 'Açılan sorunun süresi, uygulamadan çıksan da işler.'
        : widget.isMaintenance
        ? 'Bakım sırasında kabul edilmemiş düello oynanamaz.'
        : null;
  }
}

final class _Details extends StatelessWidget {
  const _Details({required this.item, required this.courseName});

  final DuelItem item;
  final String? courseName;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return DarkCard(
      radius: 23,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Center(child: Gavel(width: 132)),
          const SizedBox(height: 14),
          Text(
            item.isIncomingInvitation
                ? 'Gelen tebligat'
                : item.status == DuelStatus.pendingAcceptance
                ? 'Davet kabul edilmeyi bekliyor'
                : duelTypeText(item.type),
            textAlign: TextAlign.center,
            style: textTheme.labelMedium?.copyWith(color: KarineColors.peach),
          ),
          const SizedBox(height: 6),
          Semantics(
            header: true,
            child: Text(
              item.opponent.username,
              textAlign: TextAlign.center,
              style: textTheme.headlineMedium?.copyWith(fontSize: 26),
            ),
          ),
          DarkDetail(
            '${item.opponent.leagueTier.fullName} · '
            '${playerTitleText(item.opponent.title)}',
            textAlign: TextAlign.center,
          ),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 16),
            child: Divider(height: 1, color: KarineColors.darkOutline),
          ),
          for (final (icon, text) in [
            (
              item.type == DuelType.ranked
                  ? Icons.emoji_events_outlined
                  : Icons.people_outline,
              duelTypeText(item.type),
            ),
            if (courseName case final name?) (Icons.menu_book_outlined, name),
            (Icons.timer_outlined, '5 soru · Her soru 30 sn'),
            (Icons.event_outlined, deadlineText(item)),
          ])
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(icon, size: 20, color: KarineColors.darkMuted),
                  const SizedBox(width: 10),
                  Expanded(child: Text(text, style: textTheme.bodyLarge)),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
