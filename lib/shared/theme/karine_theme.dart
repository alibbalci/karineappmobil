import 'package:flutter/material.dart';

import 'package:karine_app/shared/theme/karine_colors.dart';

/// The Material themes with the PDD-05 3.2 type scale.
abstract final class KarineTheme {
  static final ThemeData light = _build(
    const ColorScheme.light(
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
    ),
    background: KarineColors.background,
    softSurface: KarineColors.softSurface,
  );

  /// The dark duel area (PDD-05 12).
  static final ThemeData dark = _build(
    const ColorScheme.dark(
      primary: KarineColors.linen,
      onPrimary: KarineColors.primary,
      secondary: KarineColors.peach,
      onSecondary: KarineColors.primary,
      surface: KarineColors.darkSurface,
      onSurface: KarineColors.linen,
      onSurfaceVariant: KarineColors.darkMuted,
      outline: KarineColors.darkOutline,
      error: KarineColors.peach,
      onError: KarineColors.primary,
    ),
    background: KarineColors.darkBase,
    softSurface: KarineColors.darkSoftSurface,
  );

  static ThemeData _build(
    ColorScheme colorScheme, {
    required Color background,
    required Color softSurface,
  }) {
    final textTheme =
        TextTheme(
          headlineMedium: _inter(29, 800, 1.15, letterSpacing: -1.3),
          titleMedium: _inter(16, 700, 1.3),
          bodyLarge: _inter(16, 500, 1.45),
          bodyMedium: _inter(14, 450, 1.45),
          labelLarge: _inter(15, 800, 1.25, letterSpacing: -0.2),
          labelMedium: _inter(14, 700, 1.25),
        ).apply(
          bodyColor: colorScheme.onSurface,
          displayColor: colorScheme.onSurface,
        );
    final buttonShape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(15),
    );
    const buttonSize = Size(64, 49);

    return ThemeData(
      useMaterial3: true,
      brightness: colorScheme.brightness,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: background,
      fontFamily: 'Inter',
      textTheme: textTheme,
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: buttonSize,
          shape: buttonShape,
          textStyle: textTheme.labelLarge,
          disabledBackgroundColor: softSurface,
          disabledForegroundColor: colorScheme.onSurfaceVariant,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: buttonSize,
          shape: buttonShape,
          textStyle: textTheme.labelLarge,
          foregroundColor: colorScheme.onSurface,
          backgroundColor: colorScheme.surface,
          side: BorderSide(color: colorScheme.outline),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          minimumSize: const Size(48, 48),
          textStyle: textTheme.labelMedium,
          foregroundColor: colorScheme.secondary,
        ),
      ),
      inputDecorationTheme: InputDecorationThemeData(
        isDense: true,
        filled: true,
        fillColor: colorScheme.surface,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 12,
          vertical: 13,
        ),
        hintStyle: textTheme.bodyLarge?.copyWith(
          color: colorScheme.onSurfaceVariant,
        ),
        helperStyle: textTheme.bodyMedium?.copyWith(
          color: colorScheme.onSurfaceVariant,
        ),
        helperMaxLines: 4,
        enabledBorder: _fieldBorder(colorScheme.outline, 1),
        focusedBorder: _fieldBorder(colorScheme.primary, 2),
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
  );

  static OutlineInputBorder _fieldBorder(Color color, double width) =>
      OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: color, width: width),
      );
}
