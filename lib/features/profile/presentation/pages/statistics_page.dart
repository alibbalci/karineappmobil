import 'package:flutter/material.dart';

import 'package:karine_app/features/profile/domain/entities/profile_overview.dart';
import 'package:karine_app/features/profile/presentation/widgets/profile_frame.dart';
import 'package:karine_app/features/profile/presentation/widgets/profile_parts.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/light_surfaces.dart';

enum _Segment {
  practice('Bireysel'),
  friendly('Arkadaş düellosu'),
  ranked('Lig düellosu');

  const _Segment(this.label);

  final String label;
}

/// UI-PROFILE-002. The three kinds of results always stay apart.
final class StatisticsPage extends StatefulWidget {
  const StatisticsPage({
    super.key,
    required this.uid,
    required this.onBack,
    required this.onOpenLeague,
  });

  final String uid;
  final VoidCallback onBack;
  final VoidCallback onOpenLeague;

  @override
  State<StatisticsPage> createState() => _StatisticsPageState();
}

final class _StatisticsPageState extends State<StatisticsPage> {
  _Segment _segment = _Segment.practice;

  @override
  Widget build(BuildContext context) => ProfileFrame(
    uid: widget.uid,
    title: 'İstatistikler',
    onBack: widget.onBack,
    builder: (_, overview) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final segment in _Segment.values)
              _SegmentButton(
                label: segment.label,
                isSelected: segment == _segment,
                onSelect: () => setState(() => _segment = segment),
              ),
          ],
        ),
        const SizedBox(height: 16),
        switch (_segment) {
          _Segment.practice => _Practice(overview: overview),
          _Segment.friendly => _Duels(totals: overview.friendly),
          _Segment.ranked => _Duels(
            totals: overview.ranked,
            onOpenLeague: widget.onOpenLeague,
          ),
        },
      ],
    ),
  );
}

final class _SegmentButton extends StatelessWidget {
  const _SegmentButton({
    required this.label,
    required this.isSelected,
    required this.onSelect,
  });

  final String label;
  final bool isSelected;
  final VoidCallback onSelect;

  @override
  Widget build(BuildContext context) => Semantics(
    selected: isSelected,
    inMutuallyExclusiveGroup: true,
    child: OutlinedButton(
      onPressed: onSelect,
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(48, 48),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        backgroundColor: isSelected ? KarineColors.primary : null,
        foregroundColor: isSelected ? KarineColors.surface : null,
        textStyle: Theme.of(context).textTheme.labelMedium,
      ),
      child: Text(label, textAlign: TextAlign.center),
    ),
  );
}

final class _Practice extends StatelessWidget {
  const _Practice({required this.overview});

  final ProfileOverview overview;

  @override
  Widget build(BuildContext context) {
    final answers = overview.practice;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        CardStrip(
          children: [
            NumberCard(
              label: 'Toplam soru',
              value: '${answers.total}',
              valueSize: 29,
            ),
            NumberCard(
              label: 'Başarı oranı',
              value: percentText(answers.accuracyPercent),
              valueSize: 29,
            ),
          ],
        ),
        const SizedBox(height: 10),
        if (answers.total == 0)
          const _Empty('Henüz cevaplanmış sorun yok.')
        else
          LightCard(child: _AnswerShares(answers: answers)),
        const SizedBox(height: 10),
        CardStrip(
          children: [
            NumberCard(
              label: 'Tamamlanan oturum',
              value: '${overview.completedSessions}',
            ),
            NumberCard(
              label: 'Yarım kalan oturum',
              value: '${overview.abandonedSessions}',
            ),
          ],
        ),
        const LightHeading('Ders performansı'),
        if (overview.courses.isEmpty)
          const LightDetail('Henüz aktif ders yok.'),
        for (final course in overview.courses) ...[
          _CourseCard(course: course),
          const SizedBox(height: 10),
        ],
      ],
    );
  }
}

final class _CourseCard extends StatelessWidget {
  const _CourseCard({required this.course});

  final CoursePerformance course;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final answers = course.answers;
    return MergeSemantics(
      child: LightCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(course.name, style: textTheme.titleMedium),
                ),
                const SizedBox(width: 10),
                Text(
                  percentText(answers.accuracyPercent),
                  style: textTheme.titleMedium,
                ),
              ],
            ),
            if (!course.isActive) ...[
              const SizedBox(height: 6),
              const Align(
                alignment: Alignment.centerLeft,
                child: LightTag('Arşivlenen ders'),
              ),
            ],
            const SizedBox(height: 6),
            LightDetail('${answers.total} soru'),
            if (answers.total > 0) ...[
              const SizedBox(height: 6),
              _AnswerShares(answers: answers),
            ],
          ],
        ),
      ),
    );
  }
}

final class _AnswerShares extends StatelessWidget {
  const _AnswerShares({required this.answers});

  final AnswerTotals answers;

  @override
  Widget build(BuildContext context) => _Shares(
    parts: [
      ('Doğru', answers.correct, KarineColors.successText),
      ('Yanlış', answers.wrong, KarineColors.errorOutline),
      ('Boş', answers.blank, KarineColors.darkMuted),
    ],
  );
}

final class _Duels extends StatelessWidget {
  const _Duels({required this.totals, this.onOpenLeague});

  final DuelTotals totals;

  /// Only set for the league duels.
  final VoidCallback? onOpenLeague;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      CardStrip(
        children: [
          NumberCard(
            label: 'Toplam düello',
            value: '${totals.total}',
            valueSize: 29,
          ),
          NumberCard(
            label: 'Galibiyet oranı',
            value: percentText(totals.winRatePercent),
            valueSize: 29,
          ),
        ],
      ),
      const SizedBox(height: 10),
      if (totals.total == 0)
        const _Empty('Henüz sonuçlanmış düellon yok.')
      else
        LightCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _Shares(
                parts: [
                  ('Galibiyet', totals.wins, KarineColors.successText),
                  ('Beraberlik', totals.draws, KarineColors.darkMuted),
                  ('Mağlubiyet', totals.losses, KarineColors.errorOutline),
                ],
              ),
              const SizedBox(height: 10),
              LightDetail('Galibiyetlerin ${totals.forfeitWins} tanesi hükmen'),
              LightDetail(
                'Mağlubiyetlerin ${totals.forfeitLosses} tanesi hükmen',
              ),
            ],
          ),
        ),
      if (onOpenLeague != null) ...[
        const SizedBox(height: 10),
        OutlinedButton(
          onPressed: onOpenLeague,
          child: const Text('Haftalık ligine git'),
        ),
      ],
    ],
  );
}

/// Real numbers with one bar of their shares; the bar only decorates.
final class _Shares extends StatelessWidget {
  const _Shares({required this.parts});

  final List<(String, int, Color)> parts;

  @override
  Widget build(BuildContext context) {
    final style = Theme.of(context).textTheme.labelMedium;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(5),
          child: SizedBox(
            height: 9,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final (_, count, color) in parts)
                  if (count > 0)
                    Expanded(
                      flex: count,
                      child: ColoredBox(color: color),
                    ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 16,
          runSpacing: 6,
          children: [
            for (final (label, count, color) in parts)
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  CircleAvatar(radius: 5, backgroundColor: color),
                  const SizedBox(width: 6),
                  Flexible(child: Text('$label $count', style: style)),
                ],
              ),
          ],
        ),
      ],
    );
  }
}

final class _Empty extends StatelessWidget {
  const _Empty(this.text);

  final String text;

  @override
  Widget build(BuildContext context) =>
      LightCard(child: LightDetail(text, textAlign: TextAlign.center));
}
