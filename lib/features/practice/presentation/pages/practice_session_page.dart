import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/features/practice/domain/entities/practice_session.dart';
import 'package:karine_app/features/practice/presentation/controllers/practice_session_controller.dart';
import 'package:karine_app/features/practice/presentation/widgets/practice_feedback.dart';
import 'package:karine_app/features/practice/presentation/widgets/question_view.dart';
import 'package:karine_app/shared/widgets/light_feedback.dart';
import 'package:karine_app/shared/widgets/light_frame.dart';

/// UI-PRACTICE-002. The router gives every [sessionKey] its own widget key.
final class PracticeSessionPage extends ConsumerStatefulWidget {
  const PracticeSessionPage({
    super.key,
    required this.sessionKey,
    required this.courseNameOf,
    required this.backLabel,
    required this.onBack,
    required this.onFinished,
    required this.onAccessLost,
  });

  final PracticeSessionKey sessionKey;
  final String? Function(String courseId) courseNameOf;

  /// Names the page that [onBack] leads to.
  final String backLabel;
  final VoidCallback onBack;
  final VoidCallback onFinished;
  final VoidCallback onAccessLost;

  @override
  ConsumerState<PracticeSessionPage> createState() =>
      _PracticeSessionPageState();
}

final class _PracticeSessionPageState
    extends ConsumerState<PracticeSessionPage> {
  final _scroll = ScrollController();

  PracticeSessionController get _controller =>
      ref.read(practiceSessionControllerProvider(widget.sessionKey).notifier);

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
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _confirmBlank() async {
    final isConfirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        scrollable: true,
        title: const Text('Bu soruyu boş bırakmak istiyor musun?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Vazgeç'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Boş bırak'),
          ),
        ],
      ),
    );
    if (mounted && (isConfirmed ?? false)) {
      await _controller.leaveBlank();
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = practiceSessionControllerProvider(widget.sessionKey);
    ref
      ..listen(provider.select((state) => state.isAccessLost), (_, isLost) {
        if (isLost) {
          widget.onAccessLost();
        }
      })
      ..listen(provider.select((state) => state.session?.isActive), (
        _,
        isActive,
      ) {
        if (isActive == false) {
          widget.onFinished();
        }
      })
      ..listen(provider.select((state) => state.session?.currentIndex), (_, _) {
        if (_scroll.hasClients) {
          _scroll.jumpTo(0);
        }
      });
    final state = ref.watch(provider);
    final session = state.session;
    final question = session?.question;
    return LightFrame(
      title: 'Soru çöz',
      onBack: widget.onBack,
      scrollController: _scroll,
      footer: question == null
          ? null
          : _Actions(
              state: state,
              controller: _controller,
              onLeaveBlank: _confirmBlank,
            ),
      child: session != null && question != null
          ? QuestionView(
              courseName: widget.courseNameOf(session.summary.courseId),
              summary: session.summary,
              questionIndex: session.currentIndex,
              question: question,
              lockedAnswer: session.lockedAnswer,
              selected: state.selected,
              onSelect: state.canAct ? _controller.select : null,
            )
          : _placeholder(state),
    );
  }

  Widget _placeholder(PracticeSessionState state) {
    final failure = state.failure;
    if (failure == null || state.isLoading) {
      return const LightSkeleton();
    }
    return LightMessage(
      text: practiceFailureText(failure),
      actionLabel: failure.code == AppErrorCode.contentWithdrawn
          ? 'Yenile'
          : 'Tekrar dene',
      onAction: _controller.load,
      secondaryLabel: widget.backLabel,
      onSecondary: widget.onBack,
    );
  }
}

final class _Actions extends StatelessWidget {
  const _Actions({
    required this.state,
    required this.controller,
    required this.onLeaveBlank,
  });

  final PracticeSessionState state;
  final PracticeSessionController controller;
  final VoidCallback onLeaveBlank;

  @override
  Widget build(BuildContext context) {
    final session = state.session!;
    final failure = state.failure;
    // After an uncertain request, only that same request may go out again.
    final mustRetry =
        failure != null &&
        state.pending == null &&
        (state.uncertain != null || failure.code.isConnectionProblem);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (failure != null) ...[
          LightNotice(text: practiceFailureText(failure), isError: true),
          const SizedBox(height: 10),
        ] else if (state.wasReplaced) ...[
          const LightNotice(
            text:
                'Oturum başka bir cihazda güncellendi. '
                'Güncel oturum gösteriliyor.',
          ),
          const SizedBox(height: 10),
        ],
        if (mustRetry)
          FilledButton(
            onPressed: state.isLoading ? null : controller.retry,
            child: const Text('Tekrar dene'),
          )
        else if (session.isOpen)
          ..._openActions()
        else
          _advanceButton(session),
      ],
    );
  }

  List<Widget> _openActions() => [
    FilledButton.icon(
      onPressed: state.canAct && state.selected != null
          ? controller.lock
          : null,
      icon: state.pending == null
          ? const Icon(Icons.lock_outline, size: 20)
          : const LightSpinner(),
      label: Text(
        state.pending == null ? 'Cevabı kilitle' : 'Cevap kaydediliyor…',
      ),
    ),
    const SizedBox(height: 4),
    TextButton(
      onPressed: state.canAct ? onLeaveBlank : null,
      child: const Text('Boş bırak'),
    ),
  ];

  Widget _advanceButton(PracticeSession session) => FilledButton.icon(
    onPressed: state.canAct ? controller.advance : null,
    iconAlignment: IconAlignment.end,
    icon: state.pending == null
        ? const Icon(Icons.arrow_forward, size: 20)
        : const LightSpinner(),
    label: Text(session.isLastQuestion ? 'Sonucu gör' : 'İleri'),
  );
}
