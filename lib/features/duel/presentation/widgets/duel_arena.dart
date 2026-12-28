import 'package:flutter/material.dart';

import 'package:karine_app/features/duel/presentation/controllers/duel_play_controller.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_surfaces.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_timer.dart';

/// Both players around the timer. Nothing here depends on how either of them
/// is doing.
final class DuelArena extends StatelessWidget {
  const DuelArena({super.key, required this.opponentName, required this.timer});

  final String opponentName;
  final QuestionTimer? timer;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Expanded(child: _Player(name: 'Sen', isOwn: true)),
          DuelTimer(timer: timer),
          Expanded(child: _Player(name: opponentName)),
        ],
      ),
      // Keeps the turned picture off the time warning above it.
      const SizedBox(height: 10),
      const DuelGavel(width: 76),
    ],
  );
}

final class _Player extends StatelessWidget {
  const _Player({required this.name, this.isOwn = false});

  final String name;
  final bool isOwn;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(4, 14, 4, 0),
    child: Column(
      children: [
        DuelAvatar(size: 56, isOwn: isOwn),
        const SizedBox(height: 6),
        Text(
          name,
          textAlign: TextAlign.center,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: Theme.of(context).textTheme.labelMedium
              ?.copyWith(fontSize: 13),
        ),
      ],
    ),
  );
}
