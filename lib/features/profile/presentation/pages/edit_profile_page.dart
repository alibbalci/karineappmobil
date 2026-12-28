import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/core/config/person_name.dart';
import 'package:karine_app/features/profile/domain/entities/profile_overview.dart';
import 'package:karine_app/features/profile/domain/usecases/update_profile_name.dart';
import 'package:karine_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:karine_app/features/profile/presentation/widgets/profile_frame.dart';
import 'package:karine_app/features/profile/presentation/widgets/profile_parts.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/light_feedback.dart';
import 'package:karine_app/shared/widgets/light_surfaces.dart';

/// UI-PROFILE-006. Only the two names can change here.
final class EditProfilePage extends ConsumerStatefulWidget {
  const EditProfilePage({super.key, required this.uid, required this.onBack});

  final String uid;
  final VoidCallback onBack;

  @override
  ConsumerState<EditProfilePage> createState() => _EditProfilePageState();
}

final class _EditProfilePageState extends ConsumerState<EditProfilePage> {
  final _firstName = TextEditingController();
  final _lastName = TextEditingController();

  /// The names that the fields were last filled with.
  ProfileName? _filled;
  bool _isSaved = false;

  @override
  void initState() {
    super.initState();
    final state = ref.read(profileControllerProvider);
    if (state.uid == widget.uid) {
      _fill(state.overview.value);
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        ref.read(profileControllerProvider.notifier).forgetSaveFailure();
      }
    });
  }

  @override
  void dispose() {
    _firstName.dispose();
    _lastName.dispose();
    super.dispose();
  }

  bool get _isDirty =>
      _filled != null &&
      (trimWhiteSpace(_firstName.text) != _filled!.firstName ||
          trimWhiteSpace(_lastName.text) != _filled!.lastName);

  /// Takes the names of the server, but never over an unsaved edit.
  void _fill(ProfileOverview? overview) {
    if (overview == null || _isDirty) {
      return;
    }
    final ProfileIdentity(:firstName, :lastName) = overview.identity;
    if (_filled != (firstName: firstName, lastName: lastName)) {
      _filled = (firstName: firstName, lastName: lastName);
      _firstName.text = firstName;
      _lastName.text = lastName;
    }
  }

  Future<void> _save(ProfileName name) async {
    FocusScope.of(context).unfocus();
    final isSaved = await ref
        .read(profileControllerProvider.notifier)
        .saveName(widget.uid, name);
    if (mounted && isSaved) {
      setState(() {
        _filled = null;
        _fill(ref.read(profileControllerProvider).overview.value);
        _isSaved = true;
      });
    }
  }

  Future<void> _leave() async {
    if (ref.read(profileControllerProvider).isSaving) {
      return;
    }
    final mayLeave =
        !_isDirty ||
        await confirmLightStep(
          context,
          title: 'Kaydedilmemiş değişiklikler var.',
          confirmLabel: 'Vazgeç ve çık',
          cancelLabel: 'Düzenlemeye devam et',
        );
    if (mayLeave && mounted) {
      widget.onBack();
    }
  }

  void _edited() => setState(() => _isSaved = false);

  @override
  Widget build(BuildContext context) {
    ref.listen(
      profileControllerProvider.select(
        (state) => state.uid == widget.uid ? state.overview.value : null,
      ),
      (_, overview) => setState(() => _fill(overview)),
    );
    return ProfileFrame(
      uid: widget.uid,
      title: 'Profili düzenle',
      onBack: () => unawaited(_leave()),
      builder: _form,
    );
  }

  Widget _form(ProfileState state, ProfileOverview overview) {
    final ProfileState(:isSaving, :saveFailure) = state;
    final isOffline = state.overview.isOffline;
    final name = normalizeProfileName(_firstName.text, _lastName.text);
    final fieldErrors = saveFailure?.fieldErrors ?? const {};
    final canSave = _isDirty && name != null && !isSaving && !isOffline;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Center(child: LightAvatar(name: overview.identity.username, size: 88)),
        const SizedBox(height: 10),
        const Center(
          child: OutlinedButton(
            onPressed: null,
            child: Text('Fotoğraf seç · Yakında'),
          ),
        ),
        const SizedBox(height: 20),
        _NameField(
          label: 'Ad',
          controller: _firstName,
          hasServerError: fieldErrors.containsKey('firstName'),
          isLocked: isSaving,
          onChanged: _edited,
        ),
        const SizedBox(height: 16),
        _NameField(
          label: 'Soyad',
          controller: _lastName,
          hasServerError: fieldErrors.containsKey('lastName'),
          isLocked: isSaving,
          onChanged: _edited,
        ),
        const SizedBox(height: 18),
        LightCard(
          color: KarineColors.letterSurface,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ReadOnlyValue(
                label: 'Kullanıcı adı (değiştirilemez)',
                value: '@${overview.identity.username}',
              ),
              const SizedBox(height: 14),
              ReadOnlyValue(
                label: 'E-posta (değiştirilemez)',
                value: overview.identity.email,
              ),
            ],
          ),
        ),
        const SizedBox(height: 18),
        if (_isSaved) ...[
          const LightNotice(text: 'Profilin güncellendi.'),
          const SizedBox(height: 12),
        ],
        if (saveFailure != null) ...[
          LightNotice(
            text: saveFailure.code.isConnectionProblem
                ? 'İnternet bağlantısı yok. Değişikliklerin kaydedilmedi.'
                : 'Profilin güncellenemedi. Lütfen tekrar dene.',
            isError: true,
          ),
          const SizedBox(height: 12),
        ],
        FilledButton(
          onPressed: canSave ? () => unawaited(_save(name)) : null,
          child: isSaving
              ? const LightSpinner()
              : const Text('Değişiklikleri kaydet'),
        ),
      ],
    );
  }
}

final class _NameField extends StatelessWidget {
  const _NameField({
    required this.label,
    required this.controller,
    required this.hasServerError,
    required this.isLocked,
    required this.onChanged,
  });

  final String label;
  final TextEditingController controller;
  final bool hasServerError;

  /// Keeps the value readable but fixed while it is being saved.
  final bool isLocked;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final isValid = normalizeName(controller.text) != null && !hasServerError;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // The field below carries the same label for screen readers.
        ExcludeSemantics(child: Text(label, style: textTheme.labelMedium)),
        const SizedBox(height: 8),
        Semantics(
          label: label,
          child: TextField(
            controller: controller,
            readOnly: isLocked,
            autocorrect: false,
            enableSuggestions: false,
            textCapitalization: TextCapitalization.words,
            style: textTheme.bodyLarge,
            onChanged: (_) => onChanged(),
            decoration: InputDecoration(
              errorText: isValid ? null : '$label 2–50 karakter olmalı.',
              errorMaxLines: 4,
            ),
          ),
        ),
      ],
    );
  }
}
