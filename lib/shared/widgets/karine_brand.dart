import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

/// The original Karine mark with its wordmark, read as one "Karine" label.
final class KarineBrand extends StatelessWidget {
  const KarineBrand({super.key, this.dark = false, this.large = false})
    : assert(dark || !large, 'The large mark only exists for dark surfaces.');

  final bool dark;
  final bool large;

  @override
  Widget build(BuildContext context) {
    final color = dark ? KarineColors.linen : KarineColors.primary;
    final markSize = large ? 185.0 : 37.0;
    final mark = SvgPicture.asset(
      large
          ? 'assets/brand/mark-full-dark.svg'
          : dark
          ? 'assets/brand/mark-small-dark.svg'
          : 'assets/brand/mark-small-light.svg',
      width: markSize,
      height: markSize,
      fit: BoxFit.contain,
      excludeFromSemantics: true,
    );
    return Semantics(
      container: true,
      label: 'Karine',
      excludeSemantics: true,
      child: Flex(
        direction: large ? Axis.vertical : Axis.horizontal,
        mainAxisSize: MainAxisSize.min,
        children: [
          mark,
          SizedBox.square(dimension: large ? 18 : 9),
          _Wordmark(color: color, fontSize: large ? 45 : 21),
        ],
      ),
    );
  }
}

/// KARINE with the copper diamond centered above the letter I.
final class _Wordmark extends StatelessWidget {
  const _Wordmark({required this.color, required this.fontSize});

  final Color color;
  final double fontSize;

  @override
  Widget build(BuildContext context) {
    final scaledSize = MediaQuery.textScalerOf(context).scale(fontSize);
    final diamondSize = scaledSize * 0.15;
    // Flutter puts half of the letter spacing on each side of a letter, so
    // the three parts join evenly and the diamond stays above the I.
    final style = TextStyle(
      fontFamily: 'PlayfairDisplay',
      fontSize: fontSize,
      height: 1,
      letterSpacing: scaledSize * 2.9 / 21,
      leadingDistribution: TextLeadingDistribution.even,
      fontVariations: const [FontVariation('wght', 500)],
      color: color,
    );

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text('KAR', style: style),
        Stack(
          clipBehavior: Clip.none,
          alignment: Alignment.topCenter,
          children: [
            Text('I', style: style),
            Positioned(
              top: -diamondSize,
              child: Transform.rotate(
                angle: math.pi / 4,
                child: ColoredBox(
                  color: KarineColors.copper,
                  child: SizedBox.square(dimension: diamondSize),
                ),
              ),
            ),
          ],
        ),
        Text('NE', style: style),
      ],
    );
  }
}
