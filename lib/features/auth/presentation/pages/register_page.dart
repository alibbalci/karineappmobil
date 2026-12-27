import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/features/auth/presentation/widgets/auth_field.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_layout.dart';

final class RegisterPage extends StatefulWidget {
  const RegisterPage({super.key});

  @override
  State<RegisterPage> createState() => _RegisterPageState();
}

final class _RegisterPageState extends State<RegisterPage> {
  final _firstNameController = TextEditingController();
  final _lastNameController = TextEditingController();
  final _usernameController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _passwordConfirmController = TextEditingController();

  @override
  void dispose() {
    _firstNameController.dispose();
    _lastNameController.dispose();
    _usernameController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _passwordConfirmController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AuthLayout(
      title: 'Hesap oluştur',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          AuthField(label: 'Ad', controller: _firstNameController),
          const SizedBox(height: 16),
          AuthField(label: 'Soyad', controller: _lastNameController),
          const SizedBox(height: 16),
          AuthField(
            label: 'Kullanıcı adı',
            helper: '3–20 karakter; küçük harf, rakam veya _',
            controller: _usernameController,
          ),
          const SizedBox(height: 16),
          AuthField(
            label: 'E-posta',
            hint: 'ornek@eposta.com',
            controller: _emailController,
            keyboardType: TextInputType.emailAddress,
          ),
          const SizedBox(height: 16),
          AuthField(
            label: 'Şifre',
            helper: 'En az 8 karakter, büyük harf, küçük harf ve rakam.',
            controller: _passwordController,
            isPassword: true,
          ),
          const SizedBox(height: 16),
          AuthField(
            label: 'Şifre tekrarı',
            controller: _passwordConfirmController,
            isPassword: true,
          ),
          const SizedBox(height: 16),
          const Text('Kullanıcı adını daha sonra değiştiremezsin.'),
          const SizedBox(height: 16),
          const FilledButton(onPressed: null, child: Text('Kayıt ol')),
          const SizedBox(height: 8),
          const Text(AuthLayout.previewNotice, textAlign: TextAlign.center),
          const SizedBox(height: 16),
          OutlinedButton(
            onPressed: () => context.goNamed('ui-auth-002'),
            child: const Text('Giriş ekranına dön'),
          ),
        ],
      ),
    );
  }
}
