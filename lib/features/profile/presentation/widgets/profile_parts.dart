import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/light_feedback.dart';
import 'package:karine_app/shared/widgets/light_surfaces.dart';

/// Whether the text is so large that side by side parts must be stacked.
bool hasLargeText(BuildContext context) =>
    MediaQuery.textScalerOf(context).scale(10) > 13;

/// A rate of the server; without any answer there is none.
String percentText(int? percent) => percent == null ? '—' : '%$percent';

/// The four pictures of the item sprite.
enum SpriteItem {
  book(Alignment.topLeft),
  court(Alignment.topRight),
  shield(Alignment.bottomLeft),
  trophy(Alignment.bottomRight);

  const SpriteItem(this.alignment);

  final Alignment alignment;
}

/// One picture of the sprite; a [muted] one is gray and pale.
final class ItemPicture extends StatelessWidget {
  const ItemPicture(
    this.item, {
    super.key,
    required this.size,
    this.muted = false,
  });

  final SpriteItem item;
  final double size;
  final bool muted;

  static const _gray = ColorFilter.matrix([
    ...[0.21, 0.72, 0.07, 0, 0],
    ...[0.21, 0.72, 0.07, 0, 0],
    ...[0.21, 0.72, 0.07, 0, 0],
    ...[0, 0, 0, 0.45, 0],
  ]);

  @override
  Widget build(BuildContext context) {
    final picture = SizedBox.square(
      dimension: size,
      child: ClipRect(
        child: OverflowBox(
          alignment: item.alignment,
          maxWidth: size * 2,
          maxHeight: size * 2,
          child: Image.asset(
            'assets/art/items-sprite.png',
            width: size * 2,
            height: size * 2,
            excludeFromSemantics: true,
          ),
        ),
      ),
    );
    return muted ? ColorFiltered(colorFilter: _gray, child: picture) : picture;
  }
}

/// Small cards side by side, or below each other with large text.
final class CardStrip extends StatelessWidget {
  const CardStrip({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) => hasLargeText(context)
      ? Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 10,
          children: children,
        )
      : IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 10,
            children: [for (final child in children) Expanded(child: child)],
          ),
        );
}

/// One number with its label, read as one text.
final class NumberCard extends StatelessWidget {
  const NumberCard({
    super.key,
    required this.label,
    required this.value,
    this.icon,
    this.valueSize = 24,
  });

  final String label;
  final String value;
  final IconData? icon;
  final double valueSize;

  @override
  Widget build(BuildContext context) => MergeSemantics(
    child: LightCard(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
      child: Column(
        children: [
          if (icon case final icon?) ...[
            Icon(icon, size: 21, color: KarineColors.bronze),
            const SizedBox(height: 6),
          ],
          LightDetail(label, textAlign: TextAlign.center),
          const SizedBox(height: 2),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              value,
              style: Theme.of(context).textTheme.headlineMedium
                  ?.copyWith(fontSize: valueSize, letterSpacing: 0),
            ),
          ),
        ],
      ),
    ),
  );
}

/// A row that leads to another page; without [onTap] it is only shown.
final class ProfileRow extends StatelessWidget {
  const ProfileRow({
    super.key,
    required this.icon,
    required this.title,
    this.detail,
    this.onTap,
  });

  final IconData icon;
  final String title;
  final String? detail;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => MergeSemantics(
    child: LightCard(
      onTap: onTap,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      child: Row(
        children: [
          Icon(icon, size: 22, color: KarineColors.bronze),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: Theme.of(context).textTheme.titleMedium),
                if (detail case final detail?) ...[
                  const SizedBox(height: 2),
                  LightDetail(detail),
                ],
              ],
            ),
          ),
          if (onTap != null)
            const Icon(Icons.chevron_right, color: KarineColors.muted),
        ],
      ),
    ),
  );
}

/// Shows its label and value; it can never be edited.
final class ReadOnlyValue extends StatelessWidget {
  const ReadOnlyValue({super.key, required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => MergeSemantics(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        LightDetail(label),
        const SizedBox(height: 3),
        Text(value, style: Theme.of(context).textTheme.bodyLarge),
      ],
    ),
  );
}

/// The shared way out: it always asks first.
final class SignOutButton extends StatelessWidget {
  const SignOutButton({
    super.key,
    required this.isBusy,
    required this.hasFailed,
    required this.onSignOut,
  });

  final bool isBusy;
  final bool hasFailed;
  final VoidCallback onSignOut;

  Future<void> _ask(BuildContext context) async {
    final isConfirmed = await confirmLightStep(
      context,
      title: 'Oturumu kapatmak istiyor musun?',
      confirmLabel: 'Oturumu kapat',
      cancelLabel: 'Vazgeç',
    );
    if (isConfirmed && context.mounted) {
      onSignOut();
    }
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      if (hasFailed) ...[
        const LightNotice(
          text: 'Oturum kapatılamadı. Lütfen tekrar dene.',
          isError: true,
        ),
        const SizedBox(height: 10),
      ],
      OutlinedButton(
        onPressed: isBusy ? null : () => _ask(context),
        child: const Text('Oturumu kapat'),
      ),
    ],
  );
}
