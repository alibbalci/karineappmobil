import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:karine_app/core/config/istanbul_time.dart';
import 'package:karine_app/features/profile/domain/entities/profile_overview.dart';
import 'package:karine_app/features/profile/presentation/controllers/profile_controller.dart';
import 'package:karine_app/features/profile/presentation/widgets/badge_showcase.dart';
import 'package:karine_app/features/profile/presentation/widgets/profile_frame.dart';
import 'package:karine_app/features/profile/presentation/widgets/profile_parts.dart';
import 'package:karine_app/features/profile/presentation/widgets/title_path.dart';
import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/light_surfaces.dart';
import 'package:karine_app/shared/widgets/scroll_into_view.dart';

/// The parts of the page that a notification may lead to.
enum ProfileSection { titles, badges }

/// UI-PROFILE-001. The router supplies the verified [uid], the navigation and
/// the way to sign out.
final class ProfilePage extends ConsumerWidget {
  const ProfilePage({
    super.key,
    required this.uid,
    required this.signOut,
    required this.onOpenSettings,
    required this.onEdit,
    required this.onOpenLeague,
    required this.onOpenStatistics,
    required this.onOpenPracticeHistory,
    required this.onOpenDuelHistory,
    this.focus,
  });

  final String uid;
  final SignOutButton signOut;
  final VoidCallback onOpenSettings;
  final VoidCallback onEdit;
  final VoidCallback onOpenLeague;
  final VoidCallback onOpenStatistics;
  final VoidCallback onOpenPracticeHistory;
  final VoidCallback onOpenDuelHistory;

  /// Brought into view once its content is there; null keeps the top.
  final ProfileSection? focus;

  @override
  Widget build(BuildContext context, WidgetRef ref) => ProfileFrame(
    uid: uid,
    title: 'Profil',
    onBack: null,
    withAchievements: true,
    trailing: IconButton(
      onPressed: onOpenSettings,
      tooltip: 'Hesap ayarları',
      constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
      color: KarineColors.primary,
      icon: const Icon(Icons.settings_outlined),
    ),
    builder: (state, overview) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _IdentityCard(
          identity: overview.identity,
          onEdit: onEdit,
          onOpenLeague: onOpenLeague,
        ),
        const SizedBox(height: 16),
        CardStrip(
          children: [
            NumberCard(
              icon: Icons.menu_book_outlined,
              label: 'Soru',
              value: '${overview.practice.total}',
            ),
            NumberCard(
              icon: Icons.track_changes,
              label: 'Başarı',
              value: percentText(overview.practice.accuracyPercent),
            ),
            NumberCard(
              icon: Icons.gavel,
              label: 'Düello',
              // Only this one number adds the two types up.
              value: '${overview.friendly.total + overview.ranked.total}',
            ),
          ],
        ),
        Align(
          alignment: Alignment.centerRight,
          child: TextButton(
            onPressed: onOpenStatistics,
            child: const Text('Tüm istatistikler'),
          ),
        ),
        _StreakCard(overview: overview),
        ScrollIntoView(
          isTarget: focus == ProfileSection.titles,
          child: const LightHeading('Unvan yolculuğu'),
        ),
        TitlePath(progress: overview.titleProgress),
        ScrollIntoView(
          isTarget:
              focus == ProfileSection.badges &&
              state.achievements.value != null,
          child: const LightHeading('Rozetler'),
        ),
        BadgeShowcase(
          achievements: state.achievements,
          onRetry: () => unawaited(
            ref.read(profileControllerProvider.notifier).loadAchievements(uid),
          ),
        ),
        const LightHeading('Geçmiş ve hesap'),
        ProfileRow(
          icon: Icons.history_edu,
          title: 'Soru çözüm geçmişi',
          onTap: onOpenPracticeHistory,
        ),
        const SizedBox(height: 10),
        ProfileRow(
          icon: Icons.gavel,
          title: 'Düello geçmişi',
          onTap: onOpenDuelHistory,
        ),
        const SizedBox(height: 10),
        ProfileRow(
          icon: Icons.manage_accounts_outlined,
          title: 'Hesap ayarları',
          onTap: onOpenSettings,
        ),
        const SizedBox(height: 18),
        signOut,
      ],
    ),
  );
}

final class _IdentityCard extends StatelessWidget {
  const _IdentityCard({
    required this.identity,
    required this.onEdit,
    required this.onOpenLeague,
  });

  final ProfileIdentity identity;
  final VoidCallback onEdit;
  final VoidCallback onOpenLeague;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final isLarge = hasLargeText(context);
    final names = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          header: true,
          child: Text(
            identity.fullName,
            style: textTheme.titleMedium?.copyWith(fontSize: 19),
          ),
        ),
        const SizedBox(height: 2),
        LightDetail('@${identity.username}'),
        const SizedBox(height: 8),
        LightTag(identity.title.text),
      ],
    );
    final league = _League(
      name: identity.leagueTier.fullName,
      onOpen: onOpenLeague,
    );
    return LightCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              LightAvatar(name: identity.username),
              if (!isLarge) ...[
                const SizedBox(width: 12),
                Expanded(child: names),
                const SizedBox(width: 8),
              ] else
                const Spacer(),
              // Beside the names the league keeps to a third of the card.
              if (isLarge)
                Flexible(flex: 3, child: league)
              else
                SizedBox(width: 88, child: league),
            ],
          ),
          if (isLarge) ...[const SizedBox(height: 12), names],
          const SizedBox(height: 14),
          OutlinedButton(
            onPressed: onEdit,
            child: const Text('Profili düzenle'),
          ),
        ],
      ),
    );
  }
}

final class _League extends StatelessWidget {
  const _League({required this.name, required this.onOpen});

  final String name;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    button: true,
    label: '$name, lige git',
    onTap: onOpen,
    excludeSemantics: true,
    child: InkWell(
      onTap: onOpen,
      borderRadius: BorderRadius.circular(14),
      child: Padding(
        padding: const EdgeInsets.all(4),
        child: Column(
          children: [
            const ItemPicture(SpriteItem.shield, size: 52),
            const SizedBox(height: 4),
            Text(
              name,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.labelMedium
                  ?.copyWith(fontSize: 13),
            ),
          ],
        ),
      ),
    ),
  );
}

final class _StreakCard extends StatelessWidget {
  const _StreakCard({required this.overview});

  final ProfileOverview overview;

  @override
  Widget build(BuildContext context) {
    final ProfileOverview(:streakDays, :lastActivityDay) = overview;
    return MergeSemantics(
      child: LightCard(
        color: KarineColors.linen,
        child: Row(
          children: [
            const Icon(
              Icons.local_fire_department_outlined,
              size: 30,
              color: KarineColors.bronze,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const LightDetail('Çalışma serisi'),
                  Text(
                    '$streakDays gün',
                    style: Theme.of(context).textTheme.titleMedium
                        ?.copyWith(fontSize: 19),
                  ),
                  if (streakDays == 0)
                    const LightDetail('Serine başlamak için bir soru cevapla.'),
                  if (lastActivityDay != null)
                    LightDetail('Son çalışma: ${dateText(lastActivityDay)}'),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
