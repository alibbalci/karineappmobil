import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_field.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_layout.dart';

final class LoginPage extends ConsumerStatefulWidget {
  const LoginPage({super.key});

  @override
  ConsumerState<LoginPage> createState() => _LoginPageState();
}

final class _LoginPageState extends ConsumerState<LoginPage> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  String? _emailError;
  String? _passwordError;

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  void _submit() {
    final email = _emailController.text;
    final password = _passwordController.text;
    setState(() {
      _emailError = emailErrorText(email);
      _passwordError = password.isEmpty ? 'Şifreni gir.' : null;
    });
    if (_emailError == null && _passwordError == null) {
      unawaited(
        ref.read(authControllerProvider.notifier).signIn(email, password),
      );
    }
  }

  /// The covered page must not keep a typed password.
  void _open(String routeName) {
    _passwordController.clear();
    setState(() => _emailError = _passwordError = null);
    ref.read(authControllerProvider.notifier).clearFeedback();
    unawaited(context.pushNamed(routeName));
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(authControllerProvider);
    final isSubmitting = state.pending == AuthTask.signIn;
    return AuthLayout(
      title: 'Tekrar hoş geldin',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (state.feedback case AuthFeedback(
            task: AuthTask.signIn,
            :final failure?,
          ))
            AuthNotice(
              text: authFailureText(AuthTask.signIn, failure),
              isError: true,
            ),
          AuthField(
            label: 'E-posta',
            hint: 'ornek@eposta.com',
            controller: _emailController,
            keyboardType: TextInputType.emailAddress,
            errorText: _emailError,
            isPending: isSubmitting,
            onChanged: (_) => setState(() => _emailError = null),
          ),
          const SizedBox(height: 16),
          AuthField(
            label: 'Şifre',
            controller: _passwordController,
            isPassword: true,
            errorText: _passwordError,
            isPending: isSubmitting,
            onChanged: (_) => setState(() => _passwordError = null),
          ),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: state.isBusy ? null : () => _open('ui-auth-005'),
              child: const Text('Şifremi unuttum'),
            ),
          ),
          const SizedBox(height: 8),
          FilledButton(
            onPressed: state.isBusy ? null : _submit,
            child: isSubmitting
                ? const Text('Giriş yapılıyor…')
                : const Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Flexible(child: Text('Giriş yap')),
                      SizedBox(width: 8),
                      Icon(Icons.arrow_forward_rounded, size: 21),
                    ],
                  ),
          ),
          const SizedBox(height: 16),
          OutlinedButton(
            onPressed: state.isBusy ? null : () => _open('ui-auth-003'),
            child: const Text('Hesap oluştur'),
          ),
        ],
      ),
    );
  }
}
