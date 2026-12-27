import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

/// The light Material theme with the PDD-05 3.2 type scale.
abstract final class KarineTheme {
  static final ThemeData light = _buildLight();

  static ThemeData _buildLight() {
    const colorScheme = ColorScheme.light(
      primary: KarineColors.primary,
      onPrimary: KarineColors.surface,
      secondary: KarineColors.bronze,
      onSecondary: KarineColors.surface,
      surface: KarineColors.surface,
      onSurface: KarineColors.onSurface,
      onSurfaceVariant: KarineColors.muted,
      outline: KarineColors.outline,
      error: KarineColors.error,
      onError: KarineColors.surface,
    );
    final textTheme = TextTheme(
      headlineMedium: _inter(29, 800, 1.15, letterSpacing: -1.3),
      titleMedium: _inter(16, 700, 1.3),
      bodyLarge: _inter(16, 500, 1.45),
      bodyMedium: _inter(14, 450, 1.45),
      labelLarge: _inter(15, 800, 1.25, letterSpacing: -0.2),
      labelMedium: _inter(14, 700, 1.25),
    );
    final buttonShape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(15),
    );
    const buttonSize = Size(64, 49);

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: KarineColors.background,
      fontFamily: 'Inter',
      textTheme: textTheme,
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: buttonSize,
          shape: buttonShape,
          textStyle: textTheme.labelLarge,
          disabledBackgroundColor: KarineColors.softSurface,
          disabledForegroundColor: KarineColors.muted,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: buttonSize,
          shape: buttonShape,
          textStyle: textTheme.labelLarge,
          foregroundColor: KarineColors.onSurface,
          backgroundColor: KarineColors.surface,
          side: const BorderSide(color: KarineColors.outline),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          minimumSize: const Size(48, 48),
          textStyle: textTheme.labelMedium,
          foregroundColor: KarineColors.bronze,
        ),
      ),
      inputDecorationTheme: InputDecorationThemeData(
        isDense: true,
        filled: true,
        fillColor: KarineColors.surface,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 12,
          vertical: 13,
        ),
        hintStyle: textTheme.bodyLarge?.copyWith(color: KarineColors.muted),
        helperStyle: textTheme.bodyMedium?.copyWith(color: KarineColors.muted),
        helperMaxLines: 4,
        enabledBorder: _fieldBorder(KarineColors.outline, 1),
        focusedBorder: _fieldBorder(KarineColors.primary, 2),
      ),
    );
  }

  /// Inter is a variable font, so the weight axis is set explicitly.
  static TextStyle _inter(
    double size,
    double weight,
    double height, {
    double letterSpacing = 0,
  }) => TextStyle(
    fontFamily: 'Inter',
    fontSize: size,
    height: height,
    letterSpacing: letterSpacing,
    fontVariations: [FontVariation('wght', weight)],
    color: KarineColors.onSurface,
  );

  static OutlineInputBorder _fieldBorder(Color color, double width) =>
      OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: color, width: width),
      );
}
