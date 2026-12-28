import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/core/config/istanbul_time.dart';
import 'package:karine_app/features/practice/domain/entities/practice_review.dart';
import 'package:karine_app/features/practice/domain/entities/practice_session.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_history_controller.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/light_feedback.dart';
import 'package:karine_app/shared/widgets/light_frame.dart';
import 'package:karine_app/shared/widgets/light_surfaces.dart';

/// UI-PROFILE-003. The router gives every [uid] its own widget key.
final class PracticeHistoryPage extends ConsumerStatefulWidget {
  const PracticeHistoryPage({
    super.key,
    required this.uid,
    required this.courseNameOf,
    required this.onBack,
    required this.onOpenResult,
    required this.onPractice,
    required this.onAccessLost,
  });

  final String uid;
  final String? Function(String courseId) courseNameOf;
  final VoidCallback onBack;
  final ValueChanged<String> onOpenResult;
  final VoidCallback onPractice;
  final VoidCallback onAccessLost;

  @override
  ConsumerState<PracticeHistoryPage> createState() =>
      _PracticeHistoryPageState();
}

final class _PracticeHistoryPageState
    extends ConsumerState<PracticeHistoryPage> {
  PracticeHistoryController get _controller =>
      ref.read(practiceHistoryControllerProvider(widget.uid).notifier);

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
    final provider = practiceHistoryControllerProvider(widget.uid);
    ref.listen(provider.select((state) => state.isAccessLost), (_, isLost) {
      if (isLost) {
        widget.onAccessLost();
      }
    });
    final state = ref.watch(provider);
    return LightFrame(
      title: 'Soru çözüm geçmişi',
      onBack: widget.onBack,
      onRefresh: _controller.load,
      child: switch (state.history) {
        final history? => _content(state, history),
        null when state.failure == null || state.isLoading =>
          const LightSkeleton(blockHeights: [150, 150, 150]),
        null => LightMessage(
          text: _failureText(state)!,
          actionLabel: 'Tekrar dene',
          onAction: _controller.load,
        ),
      },
    );
  }

  static String? _failureText(PracticeHistoryState state) =>
      switch (state.failure) {
        null => null,
        final failure when failure.code.isConnectionProblem =>
          'İnternet bağlantısı yok. Geçmişin güncel olmayabilir.',
        _ => 'Geçmiş oturumların yüklenemedi.',
      };

  Widget _content(PracticeHistoryState state, PracticeHistory history) =>
      history.items.isEmpty && state.failure == null
      ? LightMessage(
          text: 'Henüz geçmiş oturumun yok.',
          actionLabel: 'Soru çöz',
          onAction: widget.onPractice,
        )
      : Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (final item in history.items) ...[
              _SessionCard(
                item: item,
                courseName: widget.courseNameOf(item.summary.courseId),
                onOpen: () => widget.onOpenResult(item.summary.sessionId),
              ),
              const SizedBox(height: 12),
            ],
            LightListEnd(
              isLoading: state.isLoading,
              failureText: _failureText(state),
              hasMore: history.nextCursor != null,
              onMore: _controller.loadMore,
              onReload: _controller.load,
            ),
          ],
        );
}

final class _SessionCard extends StatelessWidget {
  const _SessionCard({
    required this.item,
    required this.courseName,
    required this.onOpen,
  });

  final PracticeHistoryItem item;
  final String? courseName;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final PracticeSummary(
      :status,
      :actualCount,
      :evaluatedCount,
      :excludedIndexes,
      :counts,
    ) = item.summary;
    // An active session is refused when the answer is parsed.
    final (label, action) = switch (status) {
      PracticeStatus.completed => ('Tamamlandı', 'Sonucu incele'),
      PracticeStatus.abandoned => ('Yarım kaldı', 'Kayıtlı cevapları incele'),
      PracticeStatus.cancelled ||
      PracticeStatus.active => ('İptal edildi', null),
    };
    final isCompleted = status == PracticeStatus.completed;
    return LightCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Wrap(
            spacing: 10,
            runSpacing: 6,
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(
                courseName ?? 'Bireysel oturum',
                style: textTheme.titleMedium,
              ),
              LightTag(
                label,
                color: isCompleted
                    ? KarineColors.successSurface
                    : KarineColors.softSurface,
                textColor: isCompleted
                    ? KarineColors.successText
                    : KarineColors.onSurface,
              ),
            ],
          ),
          const SizedBox(height: 4),
          LightDetail(istanbulDateTimeText(item.createdAt)),
          const SizedBox(height: 8),
          if (action == null)
            LightDetail(_cancellationText(item.summary.cancellationReason))
          else ...[
            Text(
              isCompleted
                  ? '%${item.accuracyPercent} başarı · '
                        '$evaluatedCount geçerli soru'
                  : '${counts.answered}/$actualCount soru cevaplandı',
              style: textTheme.labelMedium,
            ),
            const SizedBox(height: 2),
            LightDetail(
              'Doğru ${counts.correct} · Yanlış ${counts.wrong} · '
              'Boş ${counts.blank}',
            ),
          ],
          if (excludedIndexes.isNotEmpty) ...[
            const SizedBox(height: 2),
            LightDetail('${excludedIndexes.length} soru değerlendirme dışı'),
          ],
          if (action != null) ...[
            const SizedBox(height: 10),
            OutlinedButton(onPressed: onOpen, child: Text(action)),
          ],
        ],
      ),
    );
  }
}

String _cancellationText(CancellationReason? reason) => switch (reason) {
  CancellationReason.contentWithdrawn =>
    'Sorular geri çekildiği için oturum değerlendirilmedi.',
  CancellationReason.accountSuspended || null => 'Oturum değerlendirilmedi.',
};
