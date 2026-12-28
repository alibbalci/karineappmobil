import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_field.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_layout.dart';

final class ForgotPasswordPage extends ConsumerStatefulWidget {
  const ForgotPasswordPage({super.key});

  @override
  ConsumerState<ForgotPasswordPage> createState() => _ForgotPasswordPageState();
}

final class _ForgotPasswordPageState extends ConsumerState<ForgotPasswordPage> {
  final _emailController = TextEditingController();
  String? _emailError;

  @override
  void dispose() {
    _emailController.dispose();
    super.dispose();
  }

  void _submit() {
    final email = _emailController.text;
    setState(() => _emailError = emailErrorText(email));
    if (_emailError == null) {
      unawaited(
        ref.read(authControllerProvider.notifier).requestPasswordReset(email),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final state = ref.watch(authControllerProvider);
    return AuthLayout(
      title: 'Şifremi unuttum',
      showBanner: false,
      showBackHeader: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(
            header: true,
            child: Text('Şifreni sıfırla', style: textTheme.headlineMedium),
          ),
          const SizedBox(height: 12),
          Text(
            'E-posta adresini gir. Uygunsa şifre sıfırlama bağlantısı '
            'gönderilecek.',
            style: textTheme.bodyLarge,
          ),
          const SizedBox(height: 20),
          if (state.feedback case AuthFeedback(
            task: AuthTask.resetPassword,
            :final failure,
          ))
            AuthNotice(
              text: failure == null
                  ? 'Bu e-posta adresiyle bir hesap varsa şifre sıfırlama '
                        'bağlantısı gönderilecektir.'
                  : authFailureText(AuthTask.resetPassword, failure),
              isError: failure != null,
            ),
          AuthField(
            label: 'E-posta',
            hint: 'ornek@eposta.com',
            controller: _emailController,
            keyboardType: TextInputType.emailAddress,
            errorText: _emailError,
            isPending: state.isBusy,
            onChanged: (_) => setState(() => _emailError = null),
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: state.isBusy ? null : _submit,
            child: Text(
              state.pending == AuthTask.resetPassword
                  ? 'Gönderiliyor…'
                  : 'Bağlantı gönder',
            ),
          ),
          const SizedBox(height: 8),
          TextButton(
            onPressed: () => context.goNamed('ui-auth-002'),
            child: const Text('Giriş ekranına dön'),
          ),
        ],
      ),
    );
  }
}
