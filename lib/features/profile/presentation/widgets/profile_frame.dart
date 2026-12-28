import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/features/profile/domain/entities/profile_overview.dart';
import 'package:karine_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:karine_app/shared/widgets/light_feedback.dart';
import 'package:karine_app/shared/widgets/light_frame.dart';

/// The frame of every page over the own profile. It loads on entry and shows
/// [builder] only with data of exactly this [uid].
final class ProfileFrame extends ConsumerStatefulWidget {
  const ProfileFrame({
    super.key,
    required this.uid,
    required this.title,
    required this.onBack,
    required this.builder,
    this.trailing,
    this.footer,
    this.withAchievements = false,
  });

  final String uid;
  final String title;
  final VoidCallback? onBack;
  final Widget Function(ProfileState state, ProfileOverview overview) builder;
  final Widget? trailing;

  /// Shown below the content, also when there is none.
  final Widget? footer;

  /// Whether the badges are loaded as well.
  final bool withAchievements;

  @override
  ConsumerState<ProfileFrame> createState() => _ProfileFrameState();
}

final class _ProfileFrameState extends ConsumerState<ProfileFrame> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        unawaited(_load());
      }
    });
  }

  Future<void> _load() {
    final controller = ref.read(profileControllerProvider.notifier);
    return widget.withAchievements
        ? controller.load(widget.uid)
        : controller.loadOverview(widget.uid);
  }

  @override
  Widget build(BuildContext context) {
    final current = ref.watch(profileControllerProvider);
    // The profile of another account is never shown, not even for one frame.
    final state = current.uid == widget.uid ? current : const ProfileState();
    return LightFrame(
      title: widget.title,
      onBack: widget.onBack,
      trailing: widget.trailing,
      onRefresh: _load,
      child: widget.footer == null
          ? _content(state, isRefused: current.isAccessLost)
          : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _content(state, isRefused: current.isAccessLost),
                const SizedBox(height: 24),
                widget.footer!,
              ],
            ),
    );
  }

  Widget _content(ProfileState state, {required bool isRefused}) {
    final Loadable(:value, :failure, :isLoading, :isOffline) = state.overview;
    if (value == null) {
      return !isRefused && (failure == null || isLoading)
          ? const LightSkeleton(blockHeights: [118, 92, 78, 210, 150])
          : LightMessage(
              text: isOffline
                  ? 'Çevrimdışıyken gösterilecek kayıtlı bilgi yok.'
                  : 'Profil bilgilerin yüklenemedi.',
              actionLabel: 'Tekrar dene',
              onAction: _load,
            );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (failure != null) ...[
          LightNotice(
            text: isOffline
                ? 'İnternet bağlantısı yok. '
                      'Gösterilen bilgiler güncel olmayabilir.'
                : 'Gösterilen bilgiler güncel olmayabilir.',
          ),
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: isLoading ? null : _load,
              child: const Text('Tekrar dene'),
            ),
          ),
        ],
        widget.builder(state, value),
      ],
    );
  }
}
