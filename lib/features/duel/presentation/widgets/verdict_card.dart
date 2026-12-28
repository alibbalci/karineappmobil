import 'package:flutter/material.dart';

import 'package:karine_app/features/duel/domain/entities/duel.dart';
import 'package:karine_app/features/duel/domain/entities/duel_result.dart';
import 'package:karine_app/shared/widgets/dark_surfaces.dart';
import 'package:karine_app/features/duel/presentation/widgets/duel_texts.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';

/// The server's decision with both sides' totals.
final class VerdictCard extends StatelessWidget {
  const VerdictCard({
    super.key,
    required this.result,
    required this.opponentName,
    required this.courseName,
  });

  final DuelResult result;
  final String opponentName;

  /// Null when the course is not known here.
  final String? courseName;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final own = result.own;
    final isWin = result.outcome == DuelOutcome.win;
    return DarkCard(
      radius: 23,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Icon(
            switch (result.outcome) {
              DuelOutcome.win => Icons.emoji_events_outlined,
              DuelOutcome.draw => Icons.handshake_outlined,
              DuelOutcome.loss => Icons.gavel,
              null => Icons.event_busy_outlined,
            },
            size: 44,
            color: isWin ? KarineColors.peach : KarineColors.linen,
          ),
          const SizedBox(height: 10),
          Semantics(
            header: true,
            child: Text(
              verdictText(result.outcome, result.resolution),
              textAlign: TextAlign.center,
              style: textTheme.headlineMedium,
            ),
          ),
          const SizedBox(height: 8),
          DarkDetail(
            [?courseName, '$duelQuestionCount soru'].join(' · '),
            textAlign: TextAlign.center,
          ),
          if (result.cancellation case final reason?) ...[
            const SizedBox(height: 10),
            Text(
              cancellationText(reason),
              textAlign: TextAlign.center,
              style: textTheme.bodyLarge,
            ),
          ],
          if (result.resolution == DuelResolution.forfeit) ...[
            const SizedBox(height: 10),
            Text(
              'Çözüm süresi sonunda yalnız bir taraf düelloyu tamamladı.',
              textAlign: TextAlign.center,
              style: textTheme.bodyLarge,
            ),
          ],
          if (own != null) ...[
            const SizedBox(height: 18),
            _Totals(
              own: own,
              opponent: result.opponent,
              opponentName: opponentName,
            ),
          ],
          const SizedBox(height: 18),
          if (result.lpDelta case final points?) ...[
            Text(
              '+$points LP',
              textAlign: TextAlign.center,
              style: textTheme.headlineMedium?.copyWith(
                fontSize: 25,
                color: KarineColors.peach,
              ),
            ),
            const SizedBox(height: 4),
            DarkDetail(duelTypeText(result.type), textAlign: TextAlign.center),
          ] else
            DarkDetail(
              result.status == DuelStatus.cancelled
                  ? 'Lig puanı değişmedi'
                  : 'Arkadaş düellosu · Lig puanı değişmez',
              textAlign: TextAlign.center,
            ),
        ],
      ),
    );
  }
}

final class _Totals extends StatelessWidget {
  const _Totals({
    required this.own,
    required this.opponent,
    required this.opponentName,
  });

  final DuelScore own;

  /// Null once the opponent's account is gone; its score stays unknown.
  final DuelScore? opponent;
  final String opponentName;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      Semantics(
        container: true,
        label:
            'Doğru sayısı: sen ${own.correct}, '
            '$opponentName ${opponent?.correct ?? 'bilinmiyor'}',
        excludeSemantics: true,
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(
            '${own.correct} : ${opponent?.correct ?? '–'}',
            style: Theme.of(context).textTheme.headlineMedium?.copyWith(
              fontSize: 44,
              letterSpacing: 0,
              fontFeatures: const [FontFeature.tabularFigures()],
            ),
          ),
        ),
      ),
      const SizedBox(height: 14),
      Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: _Side(name: 'Sen', score: own, isOwn: true),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: _Side(name: opponentName, score: opponent),
          ),
        ],
      ),
    ],
  );
}

final class _Side extends StatelessWidget {
  const _Side({required this.name, required this.score, this.isOwn = false});

  final String name;
  final DuelScore? score;
  final bool isOwn;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    child: Column(
      children: [
        DarkAvatar(size: 56, isOwn: isOwn),
        const SizedBox(height: 6),
        Text(
          name,
          textAlign: TextAlign.center,
          style: Theme.of(context).textTheme.labelMedium,
        ),
        const SizedBox(height: 6),
        if (score case final score?)
          for (final line in [
            '${score.answered}/$duelQuestionCount soru',
            '${score.correct} doğru',
            '${score.wrong} yanlış',
            '${score.blank} boş',
          ])
            DarkDetail(line, textAlign: TextAlign.center)
        else
          const DarkDetail('Sonuç bilgisi yok', textAlign: TextAlign.center),
      ],
    ),
  );
}

/// The own answers only; the opponent's stay private.
final class OwnAnswers extends StatelessWidget {
  const OwnAnswers({super.key, required this.answers, required this.onOpen});

  final List<ReviewedDuelAnswer> answers;
  final ValueChanged<int> onOpen;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      const DarkHeading('Senin cevapların'),
      for (final answer in answers) ...[
        _AnswerRow(answer: answer, onOpen: onOpen),
        const SizedBox(height: 8),
      ],
    ],
  );
}

final class _AnswerRow extends StatelessWidget {
  const _AnswerRow({required this.answer, required this.onOpen});

  final ReviewedDuelAnswer answer;
  final ValueChanged<int> onOpen;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final (icon, text) = switch (answer) {
      WithdrawnDuelAnswer() => (null, 'İçerik geri çekildi'),
      AvailableDuelAnswer(:final result) => switch (result) {
        AnswerResult.correct => (Icons.check, 'Doğru'),
        AnswerResult.wrong => (Icons.close, 'Yanlış'),
        AnswerResult.blank => (Icons.remove, 'Boş'),
      },
    };
    return DarkCard(
      radius: 16,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      onTap: icon == null ? null : () => onOpen(answer.questionIndex),
      child: Row(
        children: [
          Expanded(
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 12,
              runSpacing: 4,
              children: [
                Text(
                  '${answer.questionIndex + 1}. soru',
                  style: textTheme.labelMedium,
                ),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (icon != null) ...[
                      Icon(icon, size: 18, color: KarineColors.peach),
                      const SizedBox(width: 5),
                    ],
                    Flexible(child: Text(text, style: textTheme.labelMedium)),
                  ],
                ),
              ],
            ),
          ),
          if (icon != null)
            const Icon(
              Icons.chevron_right,
              size: 20,
              color: KarineColors.darkMuted,
            ),
        ],
      ),
    );
  }
}
