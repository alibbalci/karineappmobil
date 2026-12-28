import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

/// A dark card; with [onTap] the whole card is one button.
final class DuelCard extends StatelessWidget {
  const DuelCard({
    super.key,
    required this.child,
    this.onTap,
    this.radius = 20,
    this.padding = const EdgeInsets.all(16),
  });

  final Widget child;
  final VoidCallback? onTap;
  final double radius;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    button: onTap == null ? null : true,
    child: Material(
      color: KarineColors.darkSurface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(radius),
        side: const BorderSide(color: KarineColors.darkOutline),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(padding: padding, child: child),
      ),
    ),
  );
}

/// A person without a picture; nothing is loaded from the network.
final class DuelAvatar extends StatelessWidget {
  const DuelAvatar({super.key, this.size = 40, this.isOwn = false});

  final double size;
  final bool isOwn;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    decoration: BoxDecoration(
      shape: BoxShape.circle,
      color: KarineColors.darkSoftSurface,
      border: Border.all(
        color: isOwn ? KarineColors.peach : KarineColors.darkOutline,
        width: 2,
      ),
    ),
    child: Icon(
      Icons.person_outline,
      size: size * 0.5,
      color: KarineColors.linen,
    ),
  );
}

/// The gavel only decorates; it never moves with anybody's score.
final class DuelGavel extends StatelessWidget {
  const DuelGavel({super.key, required this.width});

  final double width;

  @override
  Widget build(BuildContext context) => Transform.rotate(
    angle: 5 * math.pi / 180,
    child: Image.asset(
      'assets/art/gavel.png',
      width: width,
      excludeFromSemantics: true,
    ),
  );
}

final class DuelHeading extends StatelessWidget {
  const DuelHeading(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: Semantics(
      header: true,
      child: Text(
        text,
        style: Theme.of(context).textTheme.titleMedium?.copyWith(
          fontSize: 19,
          fontVariations: const [FontVariation('wght', 800)],
        ),
      ),
    ),
  );
}

/// Secondary text on a dark surface.
final class DuelDetail extends StatelessWidget {
  const DuelDetail(this.text, {super.key, this.textAlign});

  final String text;
  final TextAlign? textAlign;

  @override
  Widget build(BuildContext context) => Text(
    text,
    textAlign: textAlign,
    style: Theme.of(context).textTheme.bodyMedium
        ?.copyWith(color: KarineColors.darkMuted),
  );
}
