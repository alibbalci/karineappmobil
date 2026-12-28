import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_play_controller.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_arena.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_feedback.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_frame.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_option_card.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_question_card.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_texts.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// UI-DUEL-004. The router gives every [duelKey] its own widget key.
final class DuelPlayPage extends ConsumerStatefulWidget {
  const DuelPlayPage({
    super.key,
    required this.duelKey,
    required this.courseNameOf,
    required this.onBack,
    required this.onExit,
    required this.onAccessLost,
  });

  final DuelKey duelKey;
  final String? Function(String courseId) courseNameOf;
  final VoidCallback onBack;

  /// Called when there is nothing to play here any more.
  final ValueChanged<DuelPlayExit> onExit;
  final VoidCallback onAccessLost;

  @override
  ConsumerState<DuelPlayPage> createState() => _DuelPlayPageState();
}

final class _DuelPlayPageState extends ConsumerState<DuelPlayPage> {
  final _scroll = ScrollController();

  DuelPlayController get _controller =>
      ref.read(duelPlayControllerProvider(widget.duelKey).notifier);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        unawaited(_controller.load());
      }
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _leave(BuildContext context) async {
    final state = ref.read(duelPlayControllerProvider(widget.duelKey));
    // Nothing runs while the question itself is not known.
    final isConfirmed =
        state.duel == null ||
        await confirmDuelStep(
          context,
          title: 'Lobiye dönmek istiyor musun?',
          text:
              'Lobiye dönersen açık sorunun süresi durmaz. '
              'Süre dolmadan yeniden bağlanabilirsin.',
          confirmLabel: 'Lobiye dön',
          cancelLabel: 'Düelloda kal',
        );
    if (mounted && isConfirmed) {
      widget.onBack();
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = duelPlayControllerProvider(widget.duelKey);
    ref
      ..listen(provider.select((state) => state.isAccessLost), (_, isLost) {
        if (isLost) {
          widget.onAccessLost();
        }
      })
      ..listen(provider.select((state) => state.exit), (_, exit) {
        if (exit != null) {
          widget.onExit(exit);
        }
      })
      ..listen(provider.select((state) => state.duel?.currentIndex), (_, _) {
        if (_scroll.hasClients) {
          _scroll.jumpTo(0);
        }
      });
    final state = ref.watch(provider);
    final duel = state.duel;
    return DuelFrame(
      title: 'Hukuk Düellosu',
      subtitle: 'Her soru 30 sn',
      trailing: duel == null
          ? null
          : _Position(questionIndex: duel.currentIndex),
      onBack: () => unawaited(_leave(context)),
      scrollController: _scroll,
      footer: duel == null ? null : (_) => _Status(state, _controller.retry),
      builder: (_) => duel == null ? _placeholder(state) : _question(state),
    );
  }

  Widget _question(DuelPlayState state) {
    final duel = state.duel!;
    final item = duel.item!;
    final question = duel.question!;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        DuelArena(opponentName: item.opponent.username, timer: state.timer),
        const SizedBox(height: 12),
        DuelQuestionCard(
          courseName: widget.courseNameOf(item.courseId),
          stem: question.stem,
        ),
        const SizedBox(height: 12),
        for (final option in question.options) ...[
          DuelOptionCard(
            option: option,
            mark: option.key == state.selected
                ? DuelOptionMark.selected
                : DuelOptionMark.none,
            onSelect: state.canAnswer
                ? () => _controller.answer(option.key)
                : null,
          ),
          const SizedBox(height: 8),
        ],
      ],
    );
  }

  Widget _placeholder(DuelPlayState state) => switch (state.failure) {
    null => const DuelSkeleton(blockHeights: [120, 110, 57, 57, 57, 57, 57]),
    final failure => DuelMessage(
      text: duelFailureText(failure),
      actionLabel: 'Tekrar dene',
      onAction: _controller.retry,
      secondaryLabel: 'Lobiye dön',
      onSecondary: widget.onBack,
    ),
  };
}

final class _Position extends StatelessWidget {
  const _Position({required this.questionIndex});

  final int questionIndex;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
    decoration: BoxDecoration(
      color: KarineColors.darkSoftSurface,
      borderRadius: BorderRadius.circular(20),
    ),
    child: Text(
      '${questionIndex + 1} / $duelQuestionCount',
      semanticsLabel: '$duelQuestionCount sorudan ${questionIndex + 1}.',
      style: Theme.of(context).textTheme.labelMedium?.copyWith(fontSize: 13),
    ),
  );
}

/// What happens to the choice. It never says whether it is right.
final class _Status extends StatelessWidget {
  const _Status(this.state, this.onRetry);

  final DuelPlayState state;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final failure = state.failure;
    if (failure != null) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          DuelNotice(
            text: failure.code.isConnectionProblem
                ? 'Bağlantı kesildi. '
                      'Açık sorunun süresi işlemeye devam ediyor.'
                : duelFailureText(failure),
            isError: true,
          ),
          const SizedBox(height: 10),
          FilledButton(onPressed: onRetry, child: const Text('Tekrar dene')),
        ],
      );
    }
    final (icon, text) = switch (state.phase) {
      DuelPlayPhase.answering => (
        Icons.lock_outline,
        'Seçtiğin şık anında kilitlenir.',
      ),
      DuelPlayPhase.submitting => (
        Icons.hourglass_empty,
        'Cevap gönderiliyor…',
      ),
      DuelPlayPhase.locked => (Icons.lock, 'Cevap kilitlendi'),
      DuelPlayPhase.timeUp => (Icons.timer_off_outlined, 'Süre doldu.'),
      DuelPlayPhase.leftBlank => (
        Icons.timer_off_outlined,
        'Süre doldu · Boş bırakıldı',
      ),
      DuelPlayPhase.loading => (Icons.sync, 'Durum kontrol ediliyor…'),
    };
    return Semantics(
      container: true,
      liveRegion: true,
      child: Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(icon, size: 19, color: KarineColors.darkMuted),
          const SizedBox(width: 8),
          Flexible(
            child: Text(
              text,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.labelMedium,
            ),
          ),
        ],
      ),
    );
  }
}
