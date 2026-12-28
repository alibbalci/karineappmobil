import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/home/domain/entities/home_overview.dart';
import 'package:karine_app/features/home/presentation/controllers/home_controller.dart';
import 'package:karine_app/features/home/presentation/widgets/continue_card.dart';
import 'package:karine_app/features/home/presentation/widgets/course_row.dart';
import 'package:karine_app/features/home/presentation/widgets/duel_hero.dart';
import 'package:karine_app/features/home/presentation/widgets/home_skeleton.dart';
import 'package:karine_app/features/home/presentation/widgets/practice_card.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/karine_brand.dart';

/// UI-HOME-001. The router supplies the verified [uid] and the navigation;
/// this page starts nothing by itself.
final class HomePage extends ConsumerStatefulWidget {
  const HomePage({
    super.key,
    required this.uid,
    required this.onOpenNotifications,
    required this.onOpenDuel,
    required this.onOpenPractice,
    required this.onOpenCourse,
    required this.onContinuePractice,
  });

  final String uid;
  final VoidCallback onOpenNotifications;
  final VoidCallback onOpenDuel;
  final VoidCallback onOpenPractice;
  final ValueChanged<String> onOpenCourse;
  final ValueChanged<String> onContinuePractice;

  @override
  ConsumerState<HomePage> createState() => _HomePageState();
}

final class _HomePageState extends ConsumerState<HomePage> {
  @override
  void initState() {
    super.initState();
    _loadAfterBuild();
  }

  @override
  void didUpdateWidget(HomePage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.uid != widget.uid) {
      _loadAfterBuild();
    }
  }

  void _loadAfterBuild() => WidgetsBinding.instance.addPostFrameCallback((_) {
    if (mounted) {
      unawaited(_load());
    }
  });

  Future<void> _load() =>
      ref.read(homeControllerProvider.notifier).load(widget.uid);

  @override
  Widget build(BuildContext context) {
    final current = ref.watch(homeControllerProvider);
    // A summary of another account is never shown, not even for one frame.
    final state = current.uid == widget.uid ? current : const HomeState();
    final margin = MediaQuery.sizeOf(context).width < 360 ? 16.0 : 18.0;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: ColoredBox(
        color: KarineColors.background,
        child: SafeArea(
          bottom: false,
          child: Column(
            children: [
              _AppBar(
                margin: margin,
                unreadCount: state.overview?.unreadNotificationCount ?? 0,
                onOpenNotifications: widget.onOpenNotifications,
              ),
              Expanded(
                child: RefreshIndicator(
                  onRefresh: _load,
                  child: SingleChildScrollView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: EdgeInsets.fromLTRB(
                      margin,
                      4,
                      margin,
                      16 + MediaQuery.paddingOf(context).bottom,
                    ),
                    child: _content(state),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _content(HomeState state) {
    if (state.overview case final overview?) {
      return _Overview(
        overview: overview,
        notice: _noticeText(state),
        isLoading: state.isLoading,
        onRetry: state.failure == null || state.isLoading ? null : _load,
        // Without a connection no new work may start (TC-HOME-021/023).
        actions: state.isOffline ? null : widget,
      );
    }
    if (state.failure == null || state.isLoading) {
      return const HomeSkeleton();
    }
    return _LoadError(isOffline: state.isOffline, onRetry: _load);
  }

  static String? _noticeText(HomeState state) {
    if (state.isOffline) {
      return 'İnternet bağlantısı yok. '
          'Gösterilen bilgiler güncel olmayabilir.';
    }
    return state.isLoading || state.failure != null
        ? 'Gösterilen bilgiler güncel olmayabilir.'
        : null;
  }
}

final class _AppBar extends StatelessWidget {
  const _AppBar({
    required this.margin,
    required this.unreadCount,
    required this.onOpenNotifications,
  });

  final double margin;
  final int unreadCount;
  final VoidCallback onOpenNotifications;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(margin, 6, margin - 8, 6),
    child: Row(
      children: [
        const Expanded(
          child: Align(
            alignment: Alignment.centerLeft,
            child: FittedBox(fit: BoxFit.scaleDown, child: KarineBrand()),
          ),
        ),
        const SizedBox(width: 12),
        Semantics(
          container: true,
          button: true,
          label: unreadCount > 0
              ? 'Bildirimler, $unreadCount okunmamış'
              : 'Bildirimler',
          onTap: onOpenNotifications,
          excludeSemantics: true,
          child: IconButton(
            onPressed: onOpenNotifications,
            constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
            icon: Badge(
              isLabelVisible: unreadCount > 0,
              backgroundColor: KarineColors.bronze,
              textColor: KarineColors.surface,
              label: Text(unreadCount > 99 ? '99+' : '$unreadCount'),
              child: const Icon(
                Icons.notifications_none,
                size: 27,
                color: KarineColors.primary,
              ),
            ),
          ),
        ),
      ],
    ),
  );
}

final class _Overview extends StatelessWidget {
  const _Overview({
    required this.overview,
    required this.notice,
    required this.isLoading,
    required this.onRetry,
    required this.actions,
  });

  final HomeOverview overview;
  final String? notice;
  final bool isLoading;
  final Future<void> Function()? onRetry;

  /// Null while nothing may be opened.
  final HomePage? actions;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final actions = this.actions;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (notice case final notice?)
          _Notice(text: notice, isLoading: isLoading, onRetry: onRetry),
        Semantics(
          header: true,
          child: Text(
            'Merhaba, ${overview.firstName}.',
            style: textTheme.headlineMedium,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          'Bugün hangi dosyayı açıyoruz?',
          style: textTheme.bodyLarge?.copyWith(color: KarineColors.muted),
        ),
        const SizedBox(height: 16),
        DuelHero(leagueCard: overview.leagueCard, onOpen: actions?.onOpenDuel),
        const SizedBox(height: 16),
        PracticeCard(onOpen: actions?.onOpenPractice),
        if (overview.activePractice case final practice?) ...[
          const SizedBox(height: 16),
          ContinueCard(
            courseName: overview.courseById(practice.courseId)?.name,
            currentIndex: practice.currentIndex,
            onOpen: actions == null
                ? null
                : () => actions.onContinuePractice(practice.sessionId),
          ),
        ],
        const SizedBox(height: 10),
        _CourseSection(courses: overview.courses, actions: actions),
      ],
    );
  }
}

final class _CourseSection extends StatelessWidget {
  const _CourseSection({required this.courses, required this.actions});

  final List<HomeCourse> courses;
  final HomePage? actions;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final actions = this.actions;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Semantics(
              header: true,
              child: Text(
                'Derslerim',
                style: textTheme.titleMedium?.copyWith(
                  fontSize: 19,
                  fontVariations: const [FontVariation('wght', 800)],
                ),
              ),
            ),
            TextButton(
              onPressed: actions?.onOpenPractice,
              child: const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Flexible(child: Text('Tüm konular')),
                  Icon(Icons.chevron_right, size: 20),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 4),
        Material(
          color: KarineColors.surface,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
            side: const BorderSide(color: KarineColors.outline),
          ),
          clipBehavior: Clip.antiAlias,
          child: courses.isEmpty
              ? Padding(
                  padding: const EdgeInsets.all(18),
                  child: Text(
                    'Henüz aktif ders yok.',
                    style: textTheme.bodyLarge?.copyWith(
                      color: KarineColors.muted,
                    ),
                  ),
                )
              : Column(
                  children: [
                    for (final (position, course) in courses.indexed) ...[
                      if (position > 0)
                        const Divider(
                          height: 1,
                          indent: 14,
                          endIndent: 14,
                          color: KarineColors.outline,
                        ),
                      CourseRow(
                        course: course,
                        position: position,
                        onOpen: actions == null
                            ? null
                            : () => actions.onOpenCourse(course.courseId),
                      ),
                    ],
                  ],
                ),
        ),
      ],
    );
  }
}

/// Tells that the summary below may be old.
final class _Notice extends StatelessWidget {
  const _Notice({
    required this.text,
    required this.isLoading,
    required this.onRetry,
  });

  final String text;
  final bool isLoading;
  final Future<void> Function()? onRetry;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    liveRegion: true,
    child: Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        children: [
          if (isLoading) ...[
            const SizedBox.square(
              dimension: 16,
              child: CircularProgressIndicator(strokeWidth: 2),
            ),
            const SizedBox(width: 10),
          ],
          Expanded(
            child: Text(
              text,
              style: Theme.of(context).textTheme.bodyMedium
                  ?.copyWith(fontSize: 13, color: KarineColors.muted),
            ),
          ),
          if (onRetry != null)
            TextButton(onPressed: onRetry, child: const Text('Tekrar dene')),
        ],
      ),
    ),
  );
}

final class _LoadError extends StatelessWidget {
  const _LoadError({required this.isOffline, required this.onRetry});

  final bool isOffline;
  final Future<void> Function() onRetry;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 40),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(
          container: true,
          liveRegion: true,
          child: Text(
            isOffline
                ? 'Çevrimdışıyken gösterilecek kayıtlı bilgi yok.'
                : 'Ana sayfa yüklenemedi.',
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.titleMedium,
          ),
        ),
        const SizedBox(height: 18),
        FilledButton(onPressed: onRetry, child: const Text('Tekrar dene')),
      ],
    ),
  );
}
