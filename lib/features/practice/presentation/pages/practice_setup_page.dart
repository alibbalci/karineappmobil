import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_setup_controller.dart';
import 'package:karine_app/features/practice/presentation/widgets/practice_feedback.dart';
import 'package:karine_app/features/practice/presentation/widgets/practice_hero.dart';
import 'package:karine_app/features/practice/presentation/widgets/setup_form.dart';
import 'package:karine_app/shared/widgets/light_feedback.dart';
import 'package:karine_app/shared/widgets/light_frame.dart';

/// UI-PRACTICE-001. The router supplies the verified [uid].
final class PracticeSetupPage extends ConsumerStatefulWidget {
  const PracticeSetupPage({
    super.key,
    required this.uid,
    required this.courseId,
    required this.onBack,
    required this.onOpenSession,
    required this.onAccessLost,
  });

  final String uid;

  /// The course that was tapped on Home, or null.
  final String? courseId;
  final VoidCallback onBack;
  final ValueChanged<String> onOpenSession;
  final VoidCallback onAccessLost;

  @override
  ConsumerState<PracticeSetupPage> createState() => _PracticeSetupPageState();
}

enum _ActiveSessionChoice { resume, end }

final class _PracticeSetupPageState extends ConsumerState<PracticeSetupPage> {
  PracticeSetupController get _controller =>
      ref.read(practiceSetupControllerProvider(widget.uid).notifier);

  @override
  void initState() {
    super.initState();
    _loadAfterBuild();
  }

  @override
  void didUpdateWidget(PracticeSetupPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.uid != widget.uid ||
        (widget.courseId != null && oldWidget.courseId != widget.courseId)) {
      _loadAfterBuild();
    }
  }

  void _loadAfterBuild() => WidgetsBinding.instance.addPostFrameCallback((_) {
    if (mounted) {
      unawaited(_controller.load(preselectedCourseId: widget.courseId));
    }
  });

  Future<void> _start() async {
    final sessionId = await _controller.start();
    if (!mounted) {
      return;
    }
    if (sessionId != null) {
      widget.onOpenSession(sessionId);
      return;
    }
    final failure = ref
        .read(practiceSetupControllerProvider(widget.uid))
        .failure;
    if (failure?.activeSessionId case final activeSessionId?) {
      await _offerActiveSession(activeSessionId);
    }
  }

  Future<void> _offerActiveSession(String sessionId) async {
    final choice = await showDialog<_ActiveSessionChoice>(
      context: context,
      builder: (context) => AlertDialog(
        scrollable: true,
        title: const Text('Devam eden bir oturumun var.'),
        actions: [
          FilledButton(
            onPressed: () =>
                Navigator.pop(context, _ActiveSessionChoice.resume),
            child: const Text('Devam et'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, _ActiveSessionChoice.end),
            child: const Text('Oturumu sonlandır'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Vazgeç'),
          ),
        ],
      ),
    );
    if (!mounted || choice == null) {
      return;
    }
    if (choice == _ActiveSessionChoice.resume) {
      widget.onOpenSession(sessionId);
      return;
    }
    if (!await _confirmEnd() || !mounted) {
      return;
    }
    final hasEnded = await _controller.abandon(sessionId);
    if (!mounted || hasEnded) {
      return;
    }
    // Every question is locked already, so the session leads to its result.
    final failure = ref
        .read(practiceSetupControllerProvider(widget.uid))
        .failure;
    if (failure?.code == AppErrorCode.invalidState) {
      widget.onOpenSession(sessionId);
    }
  }

  Future<bool> _confirmEnd() async =>
      await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          scrollable: true,
          title: const Text('Oturum sonlandırılsın mı?'),
          content: const Text(
            'Kayıtlı cevapların korunacak. '
            'Kalan sorular cevaplanmamış olarak kalacak.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Vazgeç'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: const Text('Sonlandır'),
            ),
          ],
        ),
      ) ??
      false;

  @override
  Widget build(BuildContext context) {
    final provider = practiceSetupControllerProvider(widget.uid);
    ref.listen(provider.select((state) => state.isAccessLost), (_, isLost) {
      if (isLost) {
        widget.onAccessLost();
      }
    });
    final state = ref.watch(provider);
    return LightFrame(
      title: 'Soru çöz',
      onBack: widget.onBack,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          PracticeHero(courseName: state.course?.name),
          const SizedBox(height: 16),
          ..._content(state),
        ],
      ),
    );
  }

  List<Widget> _content(PracticeSetupState state) {
    final failure = state.failure;
    final courses = state.courses;
    if (courses == null) {
      return [
        if (failure == null || state.isLoading)
          const LightSkeleton(blockHeights: [290, 49])
        else
          LightMessage(
            text: practiceFailureText(failure),
            actionLabel: 'Tekrar dene',
            onAction: _controller.load,
          ),
      ];
    }
    if (courses.courses.isEmpty) {
      return [
        LightMessage(
          text: 'Henüz aktif ders yok.',
          actionLabel: 'Tekrar dene',
          onAction: _controller.load,
        ),
      ];
    }
    // Without the topics only loading again can help.
    final mustReload =
        failure != null &&
        !state.isLoading &&
        state.courseId != null &&
        state.topics == null;
    return [
      SetupForm(
        state: state,
        onSelectCourse: _controller.selectCourse,
        onSelectTopic: _controller.selectTopic,
        onSelectCount: _controller.selectRequestedCount,
      ),
      const SizedBox(height: 16),
      if (failure != null) ...[
        LightNotice(text: practiceFailureText(failure), isError: true),
        const SizedBox(height: 12),
      ] else if (state.wasAbandoned) ...[
        const LightNotice(text: 'Önceki oturum sonlandırıldı.'),
        const SizedBox(height: 12),
      ],
      if (mustReload)
        FilledButton(
          onPressed: _controller.load,
          child: const Text('Tekrar dene'),
        )
      else
        FilledButton.icon(
          onPressed: state.canStart ? _start : null,
          iconAlignment: IconAlignment.end,
          icon: state.isSending
              ? const LightSpinner()
              : const Icon(Icons.arrow_forward, size: 20),
          label: Text(
            state.isSending
                ? 'Oturum hazırlanıyor…'
                : state.isStartUncertain
                ? 'Tekrar dene'
                : 'Soru çözmeye başla',
          ),
        ),
    ];
  }
}
