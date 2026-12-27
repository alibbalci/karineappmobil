import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/features/auth/presentation/widgets/auth_field.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_layout.dart';

final class LoginPage extends StatefulWidget {
  const LoginPage({super.key});

  @override
  State<LoginPage> createState() => _LoginPageState();
}

final class _LoginPageState extends State<LoginPage> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AuthLayout(
      title: 'Tekrar hoş geldin',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          AuthField(
            label: 'E-posta',
            hint: 'ornek@eposta.com',
            controller: _emailController,
            keyboardType: TextInputType.emailAddress,
          ),
          const SizedBox(height: 16),
          AuthField(
            label: 'Şifre',
            controller: _passwordController,
            isPassword: true,
          ),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: () => unawaited(context.pushNamed('ui-auth-005')),
              child: const Text('Şifremi unuttum'),
            ),
          ),
          const SizedBox(height: 8),
          const FilledButton(
            onPressed: null,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Flexible(child: Text('Giriş yap')),
                SizedBox(width: 8),
                Icon(Icons.arrow_forward_rounded, size: 21),
              ],
            ),
          ),
          const SizedBox(height: 8),
          const Text(AuthLayout.previewNotice, textAlign: TextAlign.center),
          const SizedBox(height: 16),
          OutlinedButton(
            onPressed: () => unawaited(context.pushNamed('ui-auth-003')),
            child: const Text('Hesap oluştur'),
          ),
        ],
      ),
    );
  }
}
