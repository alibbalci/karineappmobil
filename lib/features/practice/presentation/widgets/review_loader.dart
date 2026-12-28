import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/practice/presentation/controllers/practice_review_controller.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_session_controller.dart';

/// Loads the finished session for the result and its question reviews.
final class ReviewLoader extends ConsumerStatefulWidget {
  const ReviewLoader({
    super.key,
    required this.sessionKey,
    required this.onStillActive,
    required this.onAccessLost,
    required this.builder,
  });

  final PracticeSessionKey sessionKey;
  final VoidCallback onStillActive;
  final VoidCallback onAccessLost;
  final Widget Function(
    BuildContext context,
    PracticeReviewState state,
    VoidCallback reload,
  )
  builder;

  @override
  ConsumerState<ReviewLoader> createState() => _ReviewLoaderState();
}

final class _ReviewLoaderState extends ConsumerState<ReviewLoader> {
  PracticeReviewController get _controller =>
      ref.read(practiceReviewControllerProvider(widget.sessionKey).notifier);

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
    final provider = practiceReviewControllerProvider(widget.sessionKey);
    ref
      ..listen(provider.select((state) => state.isAccessLost), (_, isLost) {
        if (isLost) {
          widget.onAccessLost();
        }
      })
      ..listen(provider.select((state) => state.isStillActive), (_, isActive) {
        if (isActive) {
          widget.onStillActive();
        }
      });
    return widget.builder(context, ref.watch(provider), _controller.load);
  }
}
