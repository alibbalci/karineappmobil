import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

/// Empty shapes of the greeting, hero, study card and course rows.
final class HomeSkeleton extends StatelessWidget {
  const HomeSkeleton({super.key});

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    label: 'Ana sayfa yükleniyor',
    liveRegion: true,
    child: const Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _Block(width: 210, height: 32, radius: 10),
        SizedBox(height: 10),
        _Block(width: 250, height: 16, radius: 8),
        SizedBox(height: 16),
        _Block(height: 218, radius: 23),
        SizedBox(height: 16),
        _Block(height: 92, radius: 20),
        SizedBox(height: 22),
        _Block(width: 120, height: 20, radius: 8),
        SizedBox(height: 14),
        _Block(height: 62, radius: 16),
        SizedBox(height: 8),
        _Block(height: 62, radius: 16),
        SizedBox(height: 8),
        _Block(height: 62, radius: 16),
      ],
    ),
  );
}

final class _Block extends StatelessWidget {
  const _Block({
    this.width = double.infinity,
    required this.height,
    required this.radius,
  });

  final double width;
  final double height;
  final double radius;

  @override
  Widget build(BuildContext context) => Container(
    width: width,
    height: height,
    decoration: BoxDecoration(
      color: KarineColors.softSurface,
      borderRadius: BorderRadius.circular(radius),
    ),
  );
}
