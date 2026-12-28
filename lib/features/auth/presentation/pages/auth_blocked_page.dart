import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/auth/domain/usecases/resolve_access.dart';
import 'package:karine_app/features/auth/presentation/controllers/auth_controller.dart';
import 'package:karine_app/features/auth/presentation/widgets/auth_layout.dart';

/// Tells why access is closed (PDD-05 16.1); it shows no private data.
final class AuthBlockedPage extends ConsumerWidget {
  const AuthBlockedPage({super.key, this.runningWork});

  /// The work that may go on during maintenance (PDD-11 11.6).
  final Widget? runningWork;

  static bool covers(AccessStatus status) => _title(status) != null;

  static String? _title(AccessStatus status) => switch (status) {
    AccessStatus.accountSuspended => 'Hesabına erişim şu anda kısıtlandı.',
    AccessStatus.accountDeleting => 'Hesabının silinmesi sürüyor.',
    AccessStatus.roleNotAllowed => 'Bu içeriğe erişim iznin yok.',
    AccessStatus.updateRequired => 'Uygulamayı güncellemen gerekiyor.',
    AccessStatus.maintenance => 'Bakım çalışması var.',
    AccessStatus.configUnavailable => 'Uygulama ayarları kontrol edilemedi.',
    AccessStatus.offline => 'İnternet bağlantısı yok.',
    AccessStatus.unavailable => 'Bir sorun oluştu. Tekrar dene.',
    AccessStatus.loading ||
    AccessStatus.signedOut ||
    AccessStatus.profileRequired ||
    AccessStatus.emailVerificationRequired ||
    AccessStatus.ready => null,
  };

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(authControllerProvider);
    final controller = ref.read(authControllerProvider.notifier);
    final isSystemState =
        state.status == AccessStatus.updateRequired ||
        state.status == AccessStatus.maintenance;
    return AuthLayout(
      title: _title(state.status) ?? '',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (state.maintenanceMessage case final message?) ...[
            Text(message, style: Theme.of(context).textTheme.bodyLarge),
            const SizedBox(height: 20),
          ],
          if (runningWork case final work?
              when state.status == AccessStatus.maintenance) ...[
            work,
            const SizedBox(height: 20),
          ],
          if (state.feedback case AuthFeedback(
            task: AuthTask.signOut,
            :final failure?,
          ))
            AuthNotice(
              text: authFailureText(AuthTask.signOut, failure),
              isError: true,
            ),
          FilledButton(
            onPressed: state.isBusy
                ? null
                : () => unawaited(controller.retryAccess()),
            child: Text(
              state.pending == AuthTask.retryAccess
                  ? 'Kontrol ediliyor…'
                  : isSystemState
                  ? 'Tekrar kontrol et'
                  : 'Tekrar dene',
            ),
          ),
          const SizedBox(height: 12),
          OutlinedButton(
            onPressed: state.isBusy
                ? null
                : () => unawaited(controller.signOut()),
            child: const Text('Oturumu kapat'),
          ),
        ],
      ),
    );
  }
}
