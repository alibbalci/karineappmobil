import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/app/di/duel_providers.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_play_controller.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

const _urgentSeconds = 10;

/// The remaining time of the open question; it only shows, it never decides.
final class DuelTimer extends ConsumerStatefulWidget {
  const DuelTimer({super.key, required this.timer});

  /// Null while no question is open.
  final QuestionTimer? timer;

  @override
  ConsumerState<DuelTimer> createState() => _DuelTimerState();
}

final class _DuelTimerState extends ConsumerState<DuelTimer> {
  Timer? _ticker;

  @override
  void initState() {
    super.initState();
    _tick();
  }

  @override
  void didUpdateWidget(DuelTimer oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.timer != widget.timer) {
      _tick();
    }
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  Duration get _now => ref.read(duelClockProvider)();

  void _tick() {
    _ticker?.cancel();
    final timer = widget.timer;
    if (timer != null && timer.remainingAt(_now) > Duration.zero) {
      _ticker = Timer.periodic(const Duration(milliseconds: 200), (ticker) {
        if (timer.remainingAt(_now) == Duration.zero) {
          ticker.cancel();
        }
        setState(() {});
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final timer = widget.timer;
    final now = _now;
    final seconds = timer?.secondsAt(now);
    final fraction = timer?.fractionAt(now) ?? 0;
    final isUrgent = seconds != null && seconds <= _urgentSeconds;
    final color = isUrgent ? KarineColors.peach : KarineColors.linen;
    final textTheme = Theme.of(context).textTheme;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        // Only the thresholds are announced, not every second.
        Semantics(
          container: true,
          liveRegion: true,
          label: switch (seconds) {
            null => 'Süre henüz başlamadı',
            0 => 'Süre doldu',
            _ when isUrgent => 'Süre azalıyor',
            _ => 'Süre işliyor',
          },
          excludeSemantics: true,
          child: SizedBox.square(
            dimension: 88,
            child: Stack(
              fit: StackFit.expand,
              children: [
                CircularProgressIndicator(
                  value: fraction,
                  strokeWidth: 6,
                  strokeAlign: BorderSide.strokeAlignInside,
                  color: color,
                  backgroundColor: KarineColors.darkOutline,
                ),
                Padding(
                  padding: const EdgeInsets.all(14),
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Column(
                      children: [
                        Text(
                          seconds?.toString() ?? '–',
                          style: textTheme.headlineMedium?.copyWith(
                            fontSize: 26,
                            color: color,
                            letterSpacing: 0,
                            fontFeatures: const [FontFeature.tabularFigures()],
                          ),
                        ),
                        Text(
                          'sn',
                          style: textTheme.labelMedium?.copyWith(
                            fontSize: 13,
                            color: color,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 6),
        // Keeps its height, so the page does not jump.
        Visibility.maintain(
          visible: isUrgent && seconds > 0,
          child: ExcludeSemantics(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 112),
              child: Text(
                'Süre azalıyor',
                textAlign: TextAlign.center,
                style: textTheme.labelMedium?.copyWith(
                  fontSize: 13,
                  color: KarineColors.peach,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
