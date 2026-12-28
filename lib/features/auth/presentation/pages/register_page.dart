import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'package:karine_app/core/config/person_name.dart';
import 'package:karine_app/core/errors/app_error_code.dart';
import 'package:karine_app/features/auth/domain/usecases/auth_validation.dart';
import 'package:karine_app/features/auth/domain/usecases/resolve_access.dart';
import 'package:karine_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_field.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_layout.dart';

/// The fields in their fixed order; the last three are for guests only.
enum _Field {
  firstName('Ad'),
  lastName('Soyad'),
  username('Kullanıcı adı', helper: '3–20 karakter; küçük harf, rakam veya _'),
  email('E-posta', hint: 'ornek@eposta.com'),
  password(
    'Şifre',
    helper: 'En az 8 karakter, büyük harf, küçük harf ve rakam.',
  ),
  passwordConfirmation('Şifre tekrarı');

  const _Field(this.label, {this.helper, this.hint});

  final String label;
  final String? helper;
  final String? hint;

  static const profile = [firstName, lastName, username];
}

/// Creates an account, or completes the profile of the signed-in one.
final class RegisterPage extends ConsumerStatefulWidget {
  const RegisterPage({super.key});

  @override
  ConsumerState<RegisterPage> createState() => _RegisterPageState();
}

final class _RegisterPageState extends ConsumerState<RegisterPage> {
  final _controllers = {
    for (final field in _Field.values) field: TextEditingController(),
  };
  final _fieldKeys = {for (final field in _Field.values) field: GlobalKey()};
  Map<_Field, String> _errors = const {};

  String _text(_Field field) => _controllers[field]!.text;

  @override
  void initState() {
    super.initState();
    if (ref.read(authControllerProvider).profileDraft case final draft?) {
      _controllers[_Field.firstName]!.text = draft.firstName;
      _controllers[_Field.lastName]!.text = draft.lastName;
      _controllers[_Field.username]!.text = draft.username;
    }
  }

  @override
  void dispose() {
    for (final controller in _controllers.values) {
      controller.dispose();
    }
    super.dispose();
  }

  String? _validate(_Field field) => switch (field) {
    _Field.firstName when normalizeName(_text(field)) == null =>
      'Ad 2–50 karakter olmalı.',
    _Field.lastName when normalizeName(_text(field)) == null =>
      'Soyad 2–50 karakter olmalı.',
    _Field.username when !isValidUsername(_text(field)) =>
      'Kullanıcı adı yalnız küçük harf, rakam ve alt çizgi içermeli; '
          '3–20 karakter olmalı.',
    _Field.email => emailErrorText(_text(field)),
    _Field.password when !isValidNewPassword(_text(field)) =>
      'Şifre en az 8 karakter olmalı ve büyük harf, küçük harf, rakam '
          'içermeli.',
    _Field.passwordConfirmation
        when _text(field) != _text(_Field.password) || _text(field).isEmpty =>
      'Şifreler eşleşmiyor.',
    _ => null,
  };

  void _submit(List<_Field> fields) {
    final errors = {for (final field in fields) field: ?_validate(field)};
    setState(() => _errors = errors);
    final input = normalizeRegistration(
      firstName: _text(_Field.firstName),
      lastName: _text(_Field.lastName),
      username: _text(_Field.username),
    );
    if (errors.isNotEmpty || input == null) {
      _reveal(errors.keys.firstOrNull);
      return;
    }
    final controller = ref.read(authControllerProvider.notifier);
    unawaited(
      fields.contains(_Field.password)
          ? controller.register(
              input,
              email: _text(_Field.email),
              password: _text(_Field.password),
            )
          : controller.completeProfile(input),
    );
  }

  /// The button is below the form, so the first error may be out of view.
  void _reveal(_Field? field) {
    if (_fieldKeys[field]?.currentContext case final fieldContext?) {
      unawaited(Scrollable.ensureVisible(fieldContext, alignment: 0.1));
    }
  }

  void _forgetPasswords() {
    _controllers[_Field.password]!.clear();
    _controllers[_Field.passwordConfirmation]!.clear();
  }

  @override
  Widget build(BuildContext context) {
    // The account exists now; its password is no longer needed here.
    ref.listen(authControllerProvider.select((state) => state.status), (_, _) {
      _forgetPasswords();
    });
    final state = ref.watch(authControllerProvider);
    final isRecovery = state.status == AccessStatus.profileRequired;
    final fields = isRecovery ? _Field.profile : _Field.values;
    final isSubmitting =
        state.pending == AuthTask.register ||
        state.pending == AuthTask.completeProfile;
    final failure = switch (state.feedback) {
      AuthFeedback(
        task: AuthTask.register || AuthTask.completeProfile,
        :final failure,
      ) =>
        failure,
      _ => null,
    };
    // The refusal stays only as long as the refused name does.
    final isUsernameTaken =
        failure?.code == AppErrorCode.usernameTaken &&
        _text(_Field.username) == state.profileDraft?.username;
    return AuthLayout(
      title: isRecovery ? 'Profilini tamamla' : 'Hesap oluştur',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (isRecovery) ...[
            const Text('Profilin henüz tamamlanmadı. Bilgilerini tamamla.'),
            const SizedBox(height: 8),
            Text('E-posta: ${state.session?.email ?? ''}'),
            const SizedBox(height: 16),
          ],
          if (failure != null && failure.code != AppErrorCode.usernameTaken)
            AuthNotice(
              text: authFailureText(AuthTask.register, failure),
              isError: true,
            ),
          for (final field in fields) ...[
            AuthField(
              key: _fieldKeys[field],
              label: field.label,
              helper: field.helper,
              hint: field.hint,
              controller: _controllers[field]!,
              isPassword:
                  field == _Field.password ||
                  field == _Field.passwordConfirmation,
              keyboardType: field == _Field.email
                  ? TextInputType.emailAddress
                  : TextInputType.text,
              errorText: field == _Field.username && isUsernameTaken
                  ? 'Bu kullanıcı adı kullanılıyor. Başka bir kullanıcı adı '
                        'seç.'
                  : _errors[field],
              isPending: isSubmitting,
              onChanged: (_) =>
                  setState(() => _errors = {..._errors}..remove(field)),
            ),
            const SizedBox(height: 16),
          ],
          const Text('Kullanıcı adını daha sonra değiştiremezsin.'),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: state.isBusy ? null : () => _submit(fields),
            child: Text(switch (state.pending) {
              AuthTask.register => 'Hesap oluşturuluyor…',
              AuthTask.completeProfile => 'Profil tamamlanıyor…',
              _ => isRecovery ? 'Profili tamamla' : 'Kayıt ol',
            }),
          ),
          const SizedBox(height: 16),
          OutlinedButton(
            onPressed: state.isBusy
                ? null
                : isRecovery
                ? () => unawaited(
                    ref.read(authControllerProvider.notifier).signOut(),
                  )
                : () => context.goNamed('ui-auth-002'),
            child: Text(isRecovery ? 'Oturumu kapat' : 'Giriş ekranına dön'),
          ),
        ],
      ),
    );
  }
}
