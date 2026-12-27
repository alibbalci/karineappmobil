import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';
import 'package:karine_app/shared/widgets/karine_brand.dart';

/// The static final frame of the dark launch design (PDD-05 9.2).
final class LaunchPage extends StatelessWidget {
  const LaunchPage({super.key});

  @override
  Widget build(BuildContext context) {
    return const AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        backgroundColor: KarineColors.darkBase,
        body: DecoratedBox(
          decoration: BoxDecoration(
            gradient: RadialGradient(
              center: Alignment(0, -0.24),
              radius: 1.45,
              colors: [
                KarineColors.launchGlow,
                KarineColors.primary,
                KarineColors.darkBase,
              ],
              stops: [0, 0.55, 1],
            ),
          ),
          child: SafeArea(
            child: Center(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: KarineBrand(dark: true, large: true),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
