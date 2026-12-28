import 'package:flutter/material.dart';

import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';
import 'package:karine_app/shared/widgets/dark_surfaces.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_texts.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// The newest invitation, with the gavel.
final class InvitationCard extends StatelessWidget {
  const InvitationCard({
    super.key,
    required this.item,
    required this.courseName,
    required this.onOpen,
  });

  final DuelItem item;

  /// Null when the course is no longer listed.
  final String? courseName;
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    // Large text needs the full width, so the gavel is left out.
    final isLarge = MediaQuery.textScalerOf(context).scale(10) > 13;
    return DarkCard(
      radius: 23,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const _Kicker('Gelen tebligat'),
                    const SizedBox(height: 8),
                    Text(
                      item.opponent.username,
                      style: textTheme.headlineMedium?.copyWith(
                        fontSize: 23,
                        letterSpacing: -0.6,
                      ),
                    ),
                    const SizedBox(height: 4),
                    DarkDetail([?courseName, '5 soru'].join(' · ')),
                  ],
                ),
              ),
              if (!isLarge) const Gavel(width: 104),
            ],
          ),
          const SizedBox(height: 8),
          DarkDetail(deadlineText(item)),
          const SizedBox(height: 14),
          FilledButton.icon(
            onPressed: onOpen,
            iconAlignment: IconAlignment.end,
            icon: const Icon(Icons.arrow_forward, size: 20),
            label: const Text('Daveti incele'),
          ),
        ],
      ),
    );
  }
}

/// One running duel or one more invitation.
final class DuelItemTile extends StatelessWidget {
  const DuelItemTile({
    super.key,
    required this.item,
    required this.courseName,
    required this.onOpen,
  });

  final DuelItem item;
  final String? courseName;
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) => _Tile(
    title: item.opponent.username,
    lines: [
      [duelTypeText(item.type), ?courseName].join(' · '),
      if (item.isIncomingInvitation)
        'Gelen tebligat'
      else if (item.status == DuelStatus.pendingAcceptance)
        'Davet kabul edilmedi · ${ownProgressText(item)}'
      else
        ownProgressText(item),
      deadlineText(item),
    ],
    actionText: item.isIncomingInvitation
        ? 'Daveti incele'
        : !item.canStartOrResume
        ? null
        : item.ownProgress == DuelProgress.notStarted
        ? 'Başla'
        : 'Devam et',
    onTap: onOpen,
  );
}

/// One finished duel; the server's verdict is only repeated.
final class DuelHistoryTile extends StatelessWidget {
  const DuelHistoryTile({
    super.key,
    required this.item,
    required this.courseName,
    required this.onOpen,
  });

  final DuelHistoryItem item;
  final String? courseName;
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) => _Tile(
    title: item.opponentUsername ?? unknownOpponent,
    lines: [
      [duelTypeText(item.type), ?courseName].join(' · '),
      [
        verdictText(item.outcome, item.resolution),
        if (item.lpDelta case final points?) '+$points LP',
        istanbulTimeText(item.resolvedAt),
      ].join(' · '),
    ],
    actionText: 'Kararı gör',
    onTap: onOpen,
  );
}

final class _Tile extends StatelessWidget {
  const _Tile({
    required this.title,
    required this.lines,
    required this.actionText,
    required this.onTap,
  });

  final String title;
  final List<String> lines;
  final String? actionText;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    return DarkCard(
      radius: 19,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      onTap: onTap,
      child: Row(
        children: [
          const DarkAvatar(),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: textTheme.titleMedium),
                for (final line in lines) ...[
                  const SizedBox(height: 2),
                  DarkDetail(line),
                ],
                if (actionText case final text?) ...[
                  const SizedBox(height: 6),
                  Text(
                    text,
                    style: textTheme.labelMedium?.copyWith(
                      color: KarineColors.peach,
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: 8),
          const Icon(Icons.chevron_right, color: KarineColors.darkMuted),
        ],
      ),
    );
  }
}

final class _Kicker extends StatelessWidget {
  const _Kicker(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      const Icon(Icons.mail_outline, size: 17, color: KarineColors.peach),
      const SizedBox(width: 6),
      Expanded(
        child: Text(
          text,
          style: Theme.of(context).textTheme.labelMedium
              ?.copyWith(fontSize: 13, color: KarineColors.peach),
        ),
      ),
    ],
  );
}
