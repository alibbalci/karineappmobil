import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_lobby_controller.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_texts.dart';
import 'package:karine_app/features/home/presentation/controllers/home_controller.dart';
import 'package:karine_app/features/home/presentation/widgets/continue_card.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// The work of [uid] that may go on during maintenance (PDD-11 11.6). It
/// offers nothing new.
final class RunningWorkPanel extends ConsumerStatefulWidget {
  const RunningWorkPanel({
    super.key,
    required this.uid,
    required this.onOpenPractice,
    required this.onOpenDuel,
    required this.onOpenQueue,
  });

  final String uid;
  final ValueChanged<String> onOpenPractice;
  final ValueChanged<String> onOpenDuel;

  /// Opens the own search for a ranked opponent, which can still be ended.
  final VoidCallback onOpenQueue;

  @override
  ConsumerState<RunningWorkPanel> createState() => _RunningWorkPanelState();
}

final class _RunningWorkPanelState extends ConsumerState<RunningWorkPanel> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        unawaited(_load());
      }
    });
  }

  DuelLobbyController get _duels =>
      ref.read(duelLobbyControllerProvider(widget.uid).notifier);

  Future<void> _load() => Future.wait([
    ref.read(homeControllerProvider.notifier).load(widget.uid),
    _duels.load(),
  ]);

  @override
  Widget build(BuildContext context) {
    // "Tekrar kontrol et" also asks for the work again.
    ref.listen(authControllerProvider.select((state) => state.isBusy), (
      wasBusy,
      isBusy,
    ) {
      if ((wasBusy ?? false) && !isBusy) {
        unawaited(_load());
      }
    });
    final current = ref.watch(homeControllerProvider);
    final home = current.uid == widget.uid ? current : const HomeState();
    final duels = ref.watch(duelLobbyControllerProvider(widget.uid));
    final lobby = duels.lobby;
    final practice = home.overview?.activePractice;
    final items = [...?lobby?.running, ...?lobby?.incoming];
    final queue = lobby?.queue;
    final search = queue != null && queue.isWaiting ? queue.request : null;
    final isLoading = home.isLoading || duels.isLoading;
    final hasFailed = home.failure != null || duels.failure != null;
    String? courseNameOf(String courseId) =>
        home.overview?.courseById(courseId)?.name;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          header: true,
          child: Text(
            'Devam eden çalışmalar',
            style: Theme.of(context).textTheme.titleMedium,
          ),
        ),
        const SizedBox(height: 10),
        if (practice != null) ...[
          ContinueCard(
            courseName: courseNameOf(practice.courseId),
            currentIndex: practice.currentIndex,
            onOpen: () => widget.onOpenPractice(practice.sessionId),
          ),
          const SizedBox(height: 10),
        ],
        for (final item in items) ...[
          _WorkRow(
            title: '${item.opponent.username} ile düello',
            lines: [
              [
                ?courseNameOf(item.courseId),
                item.isIncomingInvitation
                    ? 'Gelen tebligat'
                    : ownProgressText(item),
              ].join(' · '),
              deadlineText(item),
            ],
            onOpen: () => widget.onOpenDuel(item.duelId),
          ),
          const SizedBox(height: 10),
        ],
        if (search != null) ...[
          _WorkRow(
            title: 'Rakip aranıyor',
            lines: [
              [
                ?courseNameOf(search.courseId),
                search.leagueTier.fullName,
              ].join(' · '),
            ],
            onOpen: widget.onOpenQueue,
          ),
          const SizedBox(height: 10),
        ],
        if (lobby?.incomingNextCursor != null)
          TextButton(
            onPressed: isLoading ? null : _duels.loadMoreInvites,
            child: const Text('Daha fazla göster'),
          ),
        if (isLoading)
          const _PanelText('Devam eden çalışmalar yükleniyor…')
        else if (hasFailed) ...[
          const _PanelText('Devam eden çalışmaların tamamı yüklenemedi.'),
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton(
              onPressed: _load,
              child: const Text('Çalışmaları yeniden yükle'),
            ),
          ),
        ] else if (practice == null &&
            items.isEmpty &&
            search == null &&
            lobby?.incomingNextCursor == null)
          const _PanelText('Devam eden çalışman yok.'),
      ],
    );
  }
}

final class _WorkRow extends StatelessWidget {
  const _WorkRow({
    required this.title,
    required this.lines,
    required this.onOpen,
  });

  final String title;
  final List<String> lines;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return Semantics(
      container: true,
      button: true,
      child: Material(
        color: KarineColors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: const BorderSide(color: KarineColors.outline),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onOpen,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: Row(
              children: [
                const Icon(Icons.gavel, size: 22, color: KarineColors.bronze),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title, style: textTheme.titleMedium),
                      const SizedBox(height: 2),
                      for (final line in lines) _PanelText(line),
                    ],
                  ),
                ),
                const Icon(Icons.chevron_right, color: KarineColors.muted),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

final class _PanelText extends StatelessWidget {
  const _PanelText(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Text(
    text,
    style: Theme.of(context).textTheme.bodyMedium
        ?.copyWith(color: KarineColors.muted),
  );
}
