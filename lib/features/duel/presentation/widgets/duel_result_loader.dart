import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/duel/presentation/controllers/duel_controller.dart';
import 'package:karine_app/features/duel/presentation/controllers/duel_result_controller.dart';

/// Loads the decision for the result and its question reviews.
final class DuelResultLoader extends ConsumerStatefulWidget {
  const DuelResultLoader({
    super.key,
    required this.duelKey,
    required this.onNotReady,
    required this.onAccessLost,
    required this.builder,
  });

  final DuelKey duelKey;

  /// Called while the duel still runs.
  final VoidCallback onNotReady;
  final VoidCallback onAccessLost;
  final Widget Function(DuelResultState state, VoidCallback reload) builder;

  @override
  ConsumerState<DuelResultLoader> createState() => _DuelResultLoaderState();
}

final class _DuelResultLoaderState extends ConsumerState<DuelResultLoader> {
  DuelResultController get _controller =>
      ref.read(duelResultControllerProvider(widget.duelKey).notifier);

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
    final provider = duelResultControllerProvider(widget.duelKey);
    ref
      ..listen(provider.select((state) => state.isAccessLost), (_, isLost) {
        if (isLost) {
          widget.onAccessLost();
        }
      })
      ..listen(provider.select((state) => state.isNotReady), (_, isNotReady) {
        if (isNotReady) {
          widget.onNotReady();
        }
      });
    return widget.builder(ref.watch(provider), _controller.load);
  }
}
