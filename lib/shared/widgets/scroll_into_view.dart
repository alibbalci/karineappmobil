import 'dart:async';

import 'package:flutter/material.dart';

/// Brings [child] into view once, as soon as it is the target.
final class ScrollIntoView extends StatefulWidget {
  const ScrollIntoView({super.key, required this.child, this.isTarget = true});

  final Widget child;
  final bool isTarget;

  @override
  State<ScrollIntoView> createState() => _ScrollIntoViewState();
}

final class _ScrollIntoViewState extends State<ScrollIntoView> {
  @override
  void initState() {
    super.initState();
    _scroll();
  }

  @override
  void didUpdateWidget(ScrollIntoView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!oldWidget.isTarget) {
      _scroll();
    }
  }

  void _scroll() {
    if (widget.isTarget) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          unawaited(Scrollable.ensureVisible(context));
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
