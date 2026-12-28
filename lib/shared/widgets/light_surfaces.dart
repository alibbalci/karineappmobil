import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

/// A light card; with [onTap] the whole card is one button.
final class LightCard extends StatelessWidget {
  const LightCard({
    super.key,
    required this.child,
    this.onTap,
    this.color = KarineColors.surface,
    this.padding = const EdgeInsets.all(14),
  });

  final Widget child;
  final VoidCallback? onTap;
  final Color color;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    button: onTap == null ? null : true,
    child: Material(
      color: color,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(19),
        side: const BorderSide(color: KarineColors.outline),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(padding: padding, child: child),
      ),
    ),
  );
}

/// The heading of one section below the first card.
final class LightHeading extends StatelessWidget {
  const LightHeading(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 22, bottom: 10),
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

/// A muted line of details.
final class LightDetail extends StatelessWidget {
  const LightDetail(this.text, {super.key, this.textAlign});

  final String text;
  final TextAlign? textAlign;

  @override
  Widget build(BuildContext context) => Text(
    text,
    textAlign: textAlign,
    style: Theme.of(context).textTheme.bodyMedium
        ?.copyWith(color: KarineColors.muted),
  );
}

/// A short status with its own colors; the text alone tells the meaning.
final class LightTag extends StatelessWidget {
  const LightTag(
    this.text, {
    super.key,
    this.color = KarineColors.softSurface,
    this.textColor = KarineColors.onSurface,
  });

  final String text;
  final Color color;
  final Color textColor;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
    decoration: BoxDecoration(
      color: color,
      borderRadius: BorderRadius.circular(20),
    ),
    child: Text(
      text,
      style: Theme.of(context).textTheme.labelMedium
          ?.copyWith(fontSize: 13, color: textColor),
    ),
  );
}

/// Stands for a person as the first letter of the public name; no picture is
/// loaded. Without a name it is a neutral mark.
final class LightAvatar extends StatelessWidget {
  const LightAvatar({super.key, required this.name, this.size = 64});

  final String? name;
  final double size;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: CircleAvatar(
      radius: size / 2,
      backgroundColor: KarineColors.softSurface,
      foregroundColor: KarineColors.onSurface,
      child: switch (name) {
        final name? when name.isNotEmpty => Text(
          String.fromCharCode(name.runes.first).toUpperCase(),
          textScaler: TextScaler.noScaling,
          style: Theme.of(context).textTheme.headlineMedium
              ?.copyWith(fontSize: size * 0.42, letterSpacing: 0),
        ),
        _ => Icon(Icons.person_outline, size: size * 0.5),
      },
    ),
  );
}
