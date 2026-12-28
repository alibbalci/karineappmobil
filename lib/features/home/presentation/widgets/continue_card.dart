import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

/// Leads back to the unfinished individual session.
final class ContinueCard extends StatelessWidget {
  const ContinueCard({
    super.key,
    required this.courseName,
    required this.currentIndex,
    required this.onOpen,
  });

  /// Null when the session's course is no longer listed.
  final String? courseName;
  final int currentIndex;

  /// Null while there is no connection to continue with.
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final detail = onOpen == null
        ? 'Bu oturuma devam etmek için internet bağlantısı gerekiyor.'
        : courseName == null
        ? 'Kaldığın soruya dön'
        : '$courseName · ${currentIndex + 1}. soru';
    return Semantics(
      container: true,
      button: true,
      enabled: onOpen != null,
      child: Material(
        color: KarineColors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: const BorderSide(color: KarineColors.outline),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onOpen,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: Row(
              children: [
                const CircleAvatar(
                  radius: 17,
                  backgroundColor: KarineColors.errorSurface,
                  foregroundColor: KarineColors.bronze,
                  child: Icon(Icons.play_arrow, size: 20),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Devam et', style: textTheme.titleMedium),
                      const SizedBox(height: 2),
                      Text(
                        detail,
                        style: textTheme.bodyMedium?.copyWith(
                          color: KarineColors.muted,
                        ),
                      ),
                    ],
                  ),
                ),
                const Icon(Icons.chevron_right, color: KarineColors.muted),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
