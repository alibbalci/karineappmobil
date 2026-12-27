import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/features/auth/presentation/widgets/auth_field.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_layout.dart';

final class ForgotPasswordPage extends StatefulWidget {
  const ForgotPasswordPage({super.key});

  @override
  State<ForgotPasswordPage> createState() => _ForgotPasswordPageState();
}

final class _ForgotPasswordPageState extends State<ForgotPasswordPage> {
  final _emailController = TextEditingController();

  @override
  void dispose() {
    _emailController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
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
          AuthField(
            label: 'E-posta',
            hint: 'ornek@eposta.com',
            controller: _emailController,
            keyboardType: TextInputType.emailAddress,
          ),
          const SizedBox(height: 16),
          const FilledButton(onPressed: null, child: Text('Bağlantı gönder')),
          const SizedBox(height: 8),
          const Text(AuthLayout.previewNotice, textAlign: TextAlign.center),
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
