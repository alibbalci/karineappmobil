import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_layout.dart';

final class VerifyEmailPage extends ConsumerWidget {
  const VerifyEmailPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final textTheme = Theme.of(context).textTheme;
    final state = ref.watch(authControllerProvider);
    final controller = ref.read(authControllerProvider.notifier);
    final waitSeconds = state.resendWaitSeconds;
    return AuthLayout(
      title: 'E-posta adresini doğrula',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'E-postana gönderilen doğrulama bağlantısını aç. Ardından buraya '
            'dönüp doğrulamayı kontrol et.',
            style: textTheme.bodyLarge,
          ),
          const SizedBox(height: 12),
          Text(state.session?.email ?? '', style: textTheme.titleMedium),
          const SizedBox(height: 20),
          if (state.feedback case final feedback?) _notice(feedback),
          FilledButton(
            onPressed: state.isBusy
                ? null
                : () => unawaited(controller.checkVerification()),
            child: Text(
              state.pending == AuthTask.checkVerification
                  ? 'Kontrol ediliyor…'
                  : 'Doğruladım, kontrol et',
            ),
          ),
          const SizedBox(height: 12),
          OutlinedButton(
            onPressed: state.isBusy || waitSeconds != 0
                ? null
                : () => unawaited(controller.sendVerification()),
            child: Text(
              state.pending == AuthTask.sendVerification
                  ? 'Gönderiliyor…'
                  : waitSeconds != null && waitSeconds > 0
                  ? 'Yeniden gönder ($waitSeconds sn)'
                  : 'Yeniden gönder',
            ),
          ),
          const SizedBox(height: 8),
          TextButton(
            onPressed: state.isBusy
                ? null
                : () => unawaited(controller.signOut()),
            child: const Text('Oturumu kapat'),
          ),
        ],
      ),
    );
  }

  Widget _notice(AuthFeedback feedback) {
    if (feedback.failure case final failure?) {
      return AuthNotice(
        text: authFailureText(feedback.task, failure),
        isError: true,
      );
    }
    return feedback.task == AuthTask.checkVerification
        ? const AuthNotice(
            text: 'E-posta adresin henüz doğrulanmadı.',
            isError: true,
          )
        : const AuthNotice(text: 'Doğrulama e-postası gönderildi.');
  }
}
