import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/league_providers.dart';
import 'package:karine_app/core/config/league.dart';
import 'package:karine_app/features/league/domain/entities/league.dart';
import 'package:karine_app/features/league/presentation/controllers/league_controller.dart';
import 'package:karine_app/features/league/presentation/widgets/league_hero.dart';
import 'package:karine_app/features/league/presentation/widgets/league_ranking.dart';
import 'package:karine_app/features/league/presentation/widgets/league_texts.dart';
import 'package:karine_app/features/league/presentation/widgets/league_tiers.dart';
import 'package:karine_app/shared/widgets/dark_feedback.dart';
import 'package:karine_app/shared/widgets/dark_frame.dart';
import 'package:karine_app/shared/widgets/dark_surfaces.dart';

const _pollInterval = Duration(seconds: 15);

const _offlineText =
    'İnternet bağlantısı yok. Lig bilgileri güncel olmayabilir.';

/// UI-LEAGUE-001. The router gives every [uid] its own widget key.
final class LeaguePage extends ConsumerStatefulWidget {
  const LeaguePage({
    super.key,
    required this.uid,
    required this.onFindOpponent,
    required this.onOpenHistory,
    required this.onAccessLost,
  });

  final String uid;
  final VoidCallback onFindOpponent;
  final VoidCallback onOpenHistory;
  final VoidCallback onAccessLost;

  @override
  ConsumerState<LeaguePage> createState() => _LeaguePageState();
}

final class _LeaguePageState extends ConsumerState<LeaguePage> {
  late final AppLifecycleListener _lifecycle;
  Timer? _ticker;
  Timer? _poll;

  /// The shown rest of the week; the page is built again when it changes.
  String _remaining = '';

  @override
  void initState() {
    super.initState();
    // The app itself loads again after a return to the foreground.
    _lifecycle = AppLifecycleListener(onHide: _stop, onShow: _start);
    _start();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        unawaited(_load());
      }
    });
  }

  @override
  void dispose() {
    _stop();
    _lifecycle.dispose();
    super.dispose();
  }

  void _start() {
    _stop();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) => _tick());
    _poll = Timer.periodic(_pollInterval, (_) {
      final state = _own(ref.read(leagueControllerProvider));
      if (state.overview != null && _standingNow(state) == null) {
        unawaited(_load());
      }
    });
  }

  void _stop() {
    _ticker?.cancel();
    _poll?.cancel();
  }

  void _tick() {
    final state = _own(ref.read(leagueControllerProvider));
    if (state.overview != null && _remainingOf(state) != _remaining) {
      setState(() {});
      // The week has just ended; only the server knows what comes next. The
      // next poll follows a full interval later.
      if (_left(state) == Duration.zero) {
        _start();
        unawaited(_load());
      }
    }
  }

  Future<void> _load() =>
      ref.read(leagueControllerProvider.notifier).load(widget.uid);

  /// The league of another account is never shown, not even for one frame.
  LeagueState _own(LeagueState state) =>
      state.uid == widget.uid ? state : const LeagueState();

  Duration _left(LeagueState state) =>
      state.remainingAt(ref.read(leagueClockProvider)());

  String _remainingOf(LeagueState state) => remainingText(_left(state));

  /// The old week's ranking must not look like the one of the new week.
  LeagueStanding? _standingNow(LeagueState state) =>
      _left(state) == Duration.zero ? null : state.overview?.standing;

  @override
  Widget build(BuildContext context) {
    ref.listen(leagueControllerProvider.select((state) => state.isAccessLost), (
      _,
      isLost,
    ) {
      if (isLost) {
        widget.onAccessLost();
      }
    });
    final state = _own(ref.watch(leagueControllerProvider));
    return DarkFrame(
      title: 'Haftalık sıralama',
      onRefresh: _load,
      builder: (_) => switch (state.overview) {
        final overview? => _content(state, overview),
        null when state.failure == null || state.isLoading =>
          const DarkSkeleton(blockHeights: [164, 64, 29, 220]),
        null => DarkMessage(
          text: state.isOffline ? _offlineText : 'Lig bilgileri yüklenemedi.',
          actionLabel: 'Tekrar dene',
          onAction: _load,
        ),
      },
    );
  }

  Widget _content(LeagueState state, LeagueOverview overview) {
    _remaining = _remainingOf(state);
    final standing = _standingNow(state);
    final tier = overview.leagueTier;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (state.failure != null) ...[
          DarkNotice(
            text: state.isOffline ? _offlineText : 'Lig bilgileri yüklenemedi.',
            isError: true,
          ),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: state.isLoading ? null : _load,
              child: const Text('Tekrar dene'),
            ),
          ),
        ],
        LeagueHero(
          tier: tier,
          season: overview.season,
          remaining: _remaining,
          standing: standing,
        ),
        const SizedBox(height: 16),
        LeagueTiers(current: tier),
        const SizedBox(height: 16),
        if (standing != null && tier != null)
          ..._ranking(state, tier, standing)
        else
          ..._pending(state),
        const SizedBox(height: 10),
        OutlinedButton(
          onPressed: widget.onOpenHistory,
          child: const Text('Geçmiş dönemler'),
        ),
      ],
    );
  }

  List<Widget> _ranking(
    LeagueState state,
    LeagueTier tier,
    LeagueStanding standing,
  ) => [
    const DarkHeading('Sıralama'),
    DarkDetail('Lig puanı · ${standing.groupSize}/$leagueGroupCapacity oyuncu'),
    const SizedBox(height: 10),
    LeagueRanking(tier: tier, rows: standing.rows),
    const SizedBox(height: 14),
    if (standing.zone != PromotionZone.notApplicable)
      DarkNotice(text: standing.zone.text),
    for (final text in groupRuleTexts(tier, standing.groupSize)) ...[
      const SizedBox(height: 6),
      DarkDetail(text),
    ],
    const SizedBox(height: 6),
    const DarkDetail(
      'Hafta sonunda ilk 3, en az 6 kişilik uygun grupta pozitif LP ile '
      'yükselir; son 2 uygun alt kademeye düşer.',
    ),
    const SizedBox(height: 18),
    FilledButton.icon(
      onPressed: state.isOffline ? null : widget.onFindOpponent,
      icon: const Icon(Icons.search, size: 20),
      label: const Text('Rakip bul'),
    ),
  ];

  List<Widget> _pending(LeagueState state) => [
    DarkCard(
      child: Semantics(
        liveRegion: true,
        child: Text(
          _left(state) == Duration.zero
              ? 'Dönem kapanıyor. Yeni haftanın sıralaması hazırlanıyor.'
              : 'Lig grubun hazırlanıyor.',
          textAlign: TextAlign.center,
          style: Theme.of(context).textTheme.bodyLarge,
        ),
      ),
    ),
    const SizedBox(height: 16),
    FilledButton(
      onPressed: state.isLoading ? null : _load,
      child: Text(state.isLoading ? 'Kontrol ediliyor…' : 'Durumu yenile'),
    ),
  ];
}
