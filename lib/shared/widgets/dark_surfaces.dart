import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

/// A dark card; with [onTap] the whole card is one button.
final class DarkCard extends StatelessWidget {
  const DarkCard({
    super.key,
    required this.child,
    this.onTap,
    this.radius = 20,
    this.padding = const EdgeInsets.all(16),
    this.isHighlighted = false,
  });

  final Widget child;
  final VoidCallback? onTap;
  final double radius;
  final EdgeInsets padding;

  /// Marks the one card that the viewer was led to.
  final bool isHighlighted;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    button: onTap == null ? null : true,
    child: Material(
      color: KarineColors.darkSurface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(radius),
        side: isHighlighted
            ? const BorderSide(color: KarineColors.peach, width: 2)
            : const BorderSide(color: KarineColors.darkOutline),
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
final class DarkAvatar extends StatelessWidget {
  const DarkAvatar({
    super.key,
    this.size = 40,
    this.isOwn = false,
    this.initial,
  });

  final double size;
  final bool isOwn;

  /// Shown instead of the neutral person.
  final String? initial;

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
    alignment: Alignment.center,
    child: switch (initial) {
      null => Icon(
        Icons.person_outline,
        size: size * 0.5,
        color: KarineColors.linen,
      ),
      final initial => ExcludeSemantics(
        child: Text(
          initial,
          textScaler: TextScaler.noScaling,
          style: Theme.of(context).textTheme.labelMedium
              ?.copyWith(color: KarineColors.linen),
        ),
      ),
    },
  );
}

/// The gavel only decorates; it never moves with anybody's score.
final class Gavel extends StatelessWidget {
  const Gavel({super.key, required this.width});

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

final class DarkHeading extends StatelessWidget {
  const DarkHeading(this.text, {super.key});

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
final class DarkDetail extends StatelessWidget {
  const DarkDetail(this.text, {super.key, this.textAlign});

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
