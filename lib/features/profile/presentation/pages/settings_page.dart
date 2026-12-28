import 'package:flutter/material.dart';

import 'package:karine_app/features/profile/presentation/widgets/profile_frame.dart';
import 'package:karine_app/features/profile/presentation/widgets/profile_parts.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/light_surfaces.dart';

/// UI-PROFILE-005. Signing out stays possible when nothing can be loaded.
final class SettingsPage extends StatelessWidget {
  const SettingsPage({
    super.key,
    required this.uid,
    required this.signOut,
    required this.onBack,
    required this.onEdit,
  });

  final String uid;
  final SignOutButton signOut;
  final VoidCallback onBack;
  final VoidCallback onEdit;

  @override
  Widget build(BuildContext context) => ProfileFrame(
    uid: uid,
    title: 'Hesap ayarları',
    onBack: onBack,
    footer: signOut,
    builder: (_, overview) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        LightCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ReadOnlyValue(
                label: 'Kullanıcı adı',
                value: '@${overview.identity.username}',
              ),
              const SizedBox(height: 14),
              ReadOnlyValue(label: 'E-posta', value: overview.identity.email),
              const SizedBox(height: 8),
              const Align(
                alignment: Alignment.centerLeft,
                child: LightTag(
                  'Doğrulandı',
                  color: KarineColors.successSurface,
                  textColor: KarineColors.successText,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        ProfileRow(
          icon: Icons.edit_outlined,
          title: 'Profili düzenle',
          onTap: onEdit,
        ),
        const SizedBox(height: 10),
        const ProfileRow(
          icon: Icons.person_off_outlined,
          title: 'Hesabımı sil',
          detail: 'Yakında',
        ),
      ],
    ),
  );
}
