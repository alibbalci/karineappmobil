import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/league/domain/entities/league.dart';
import 'package:karine_app/features/league/presentation/controllers/league_history_controller.dart';
import 'package:karine_app/features/league/presentation/widgets/league_texts.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/dark_feedback.dart';
import 'package:karine_app/shared/widgets/dark_frame.dart';
import 'package:karine_app/shared/widgets/dark_surfaces.dart';
import 'package:karine_app/shared/widgets/scroll_into_view.dart';

/// UI-LEAGUE-002. The router gives every [uid] its own widget key.
final class LeagueHistoryPage extends ConsumerStatefulWidget {
  const LeagueHistoryPage({
    super.key,
    required this.uid,
    required this.onBack,
    required this.onAccessLost,
    this.focusedSeasonId,
    this.onFocusMissing,
  });

  final String uid;
  final VoidCallback onBack;
  final VoidCallback onAccessLost;

  /// The week a notification is about, or null. It is shown marked, or
  /// [onFocusMissing] is called when the newest weeks do not have it.
  final String? focusedSeasonId;
  final VoidCallback? onFocusMissing;

  @override
  ConsumerState<LeagueHistoryPage> createState() => _LeagueHistoryPageState();
}

final class _LeagueHistoryPageState extends ConsumerState<LeagueHistoryPage> {
  LeagueHistoryController get _controller =>
      ref.read(leagueHistoryControllerProvider(widget.uid).notifier);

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
  Widget build(BuildContext context) {
    final provider = leagueHistoryControllerProvider(widget.uid);
    ref.listen(provider.select((state) => state.isAccessLost), (_, isLost) {
      if (isLost) {
        widget.onAccessLost();
      }
    });
    ref.listen(provider.select((state) => state.history), (_, history) {
      final focused = widget.focusedSeasonId;
      if (history != null &&
          focused != null &&
          history.items.every((item) => item.season.seasonId != focused)) {
        widget.onFocusMissing?.call();
      }
    });
    final state = ref.watch(provider);
    return DarkFrame(
      title: 'Geçmiş lig dönemleri',
      onBack: widget.onBack,
      onRefresh: _controller.load,
      builder: (context) => switch (state.history) {
        final history? => _content(state, history),
        null when state.failure == null || state.isLoading =>
          const DarkSkeleton(blockHeights: [130, 130]),
        null => DarkMessage(
          text: _failureText(state),
          actionLabel: 'Tekrar dene',
          onAction: _controller.load,
        ),
      },
    );
  }

  static String _failureText(LeagueHistoryState state) =>
      state.failure!.code.isConnectionProblem
      ? 'İnternet bağlantısı yok. Geçmiş dönemler güncel olmayabilir.'
      : 'Geçmiş dönemler yüklenemedi.';

  Widget _content(LeagueHistoryState state, LeagueHistory history) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      if (history.items.isEmpty)
        const Padding(
          padding: EdgeInsets.only(top: 24),
          child: DarkDetail(
            'Henüz tamamlanmış lig dönemin yok.',
            textAlign: TextAlign.center,
          ),
        ),
      for (final item in history.items) ...[
        if (item.season.seasonId == widget.focusedSeasonId)
          ScrollIntoView(child: _SeasonCard(item: item, isFocused: true))
        else
          _SeasonCard(item: item),
        const SizedBox(height: 12),
      ],
      if (state.failure != null) ...[
        DarkNotice(text: _failureText(state), isError: true),
        TextButton(
          onPressed: state.isLoading
              ? null
              : history.nextCursor == null
              ? _controller.load
              : _controller.loadMore,
          child: const Text('Tekrar dene'),
        ),
      ] else if (history.nextCursor != null)
        TextButton(
          onPressed: state.isLoading ? null : _controller.loadMore,
          child: Text(state.isLoading ? 'Yükleniyor…' : 'Daha fazla göster'),
        ),
    ],
  );
}

final class _SeasonCard extends StatelessWidget {
  const _SeasonCard({required this.item, this.isFocused = false});

  final LeagueHistoryItem item;
  final bool isFocused;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final LeagueHistoryItem(:leagueTier, :nextTier, :transition) = item;
    final (icon, color) = switch (transition) {
      LeagueTransition.promoted => (Icons.arrow_upward, KarineColors.peach),
      LeagueTransition.demoted => (Icons.arrow_downward, KarineColors.linen),
      LeagueTransition.stayed => (Icons.remove, KarineColors.darkMuted),
    };
    return DarkCard(
      radius: 19,
      padding: const EdgeInsets.all(14),
      isHighlighted: isFocused,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          DarkDetail(seasonDatesText(item.season)),
          const SizedBox(height: 4),
          Text(leagueTier.fullName, style: textTheme.titleMedium),
          const SizedBox(height: 4),
          Text(
            '${item.finalRank}. sıra · ${item.lp} LP',
            style: textTheme.bodyLarge,
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Icon(icon, size: 18, color: color),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  transitionText(transition),
                  style: textTheme.labelMedium?.copyWith(color: color),
                ),
              ),
            ],
          ),
          const SizedBox(height: 2),
          DarkDetail(
            transition == LeagueTransition.stayed
                ? 'Sonraki lig: ${nextTier.fullName}'
                : '${leagueTier.fullName} → ${nextTier.fullName}',
          ),
        ],
      ),
    );
  }
}
