import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class AppColors {
  static const primary = Color(0xFF2D3570);
  static const primaryVariant = Color(0xFF3D4D8A);
  static const accent = Color(0xFFCFA043);
  static const background = Color(0xFFF8F6F2);
  static const card = Color(0xFFF2EDE5);
  static const foreground = Color(0xFF1A1F3A);
  static const mutedForeground = Color(0xFF6B7080);
  static const border = Color(0xFFE8E0D4);
  static const muted = Color(0xFFEDE8DF);
  static const white = Color(0xFFFFFFFF);

  // Mission card gradient
  static const missionGradientStart = Color(0xFF1F2860);
  static const missionGradientMid = Color(0xFF3A3590);
  static const missionGradientEnd = Color(0xFF5040A0);

  // Dark monk card gradient
  static const darkCardStart = Color(0xFF141838);
  static const darkCardMid = Color(0xFF1F2454);
  static const darkCardEnd = Color(0xFF2A2060);
}

ThemeData buildTheme() {
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: const ColorScheme(
      brightness: Brightness.light,
      primary: AppColors.primary,
      onPrimary: AppColors.white,
      primaryContainer: AppColors.primaryVariant,
      onPrimaryContainer: AppColors.white,
      secondary: AppColors.accent,
      onSecondary: AppColors.white,
      secondaryContainer: Color(0xFFFFECC8),
      onSecondaryContainer: Color(0xFF4A3500),
      surface: AppColors.background,
      onSurface: AppColors.foreground,
      surfaceContainerHighest: AppColors.card,
      onSurfaceVariant: AppColors.mutedForeground,
      outline: AppColors.border,
      outlineVariant: AppColors.muted,
      error: Color(0xFFBA1A1A),
      onError: AppColors.white,
      errorContainer: Color(0xFFFFDAD6),
      onErrorContainer: Color(0xFF410002),
      inverseSurface: AppColors.foreground,
      onInverseSurface: AppColors.background,
      inversePrimary: Color(0xFFB0C4FF),
      shadow: Color(0x1A2D3570),
      scrim: Color(0x80000000),
      tertiary: AppColors.accent,
      onTertiary: AppColors.white,
    ),
    scaffoldBackgroundColor: AppColors.background,
  );

  return base.copyWith(
    textTheme: _buildTextTheme(base.textTheme),
    cardTheme: const CardThemeData(
      color: AppColors.card,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.all(Radius.circular(24)),
        side: BorderSide(color: AppColors.border, width: 1),
      ),
      margin: EdgeInsets.zero,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: AppColors.card,
      contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: AppColors.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: AppColors.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: AppColors.primary, width: 1.5),
      ),
      hintStyle: GoogleFonts.dmSans(
        color: AppColors.mutedForeground,
        fontSize: 14,
      ),
      labelStyle: GoogleFonts.dmSans(
        color: AppColors.mutedForeground,
        fontSize: 14,
      ),
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: AppColors.background,
      elevation: 0,
      centerTitle: false,
      titleTextStyle: GoogleFonts.dmSerifDisplay(
        color: AppColors.foreground,
        fontSize: 20,
        fontWeight: FontWeight.w400,
      ),
      iconTheme: const IconThemeData(color: AppColors.foreground),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: AppColors.primary,
        foregroundColor: AppColors.white,
        elevation: 0,
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        textStyle: GoogleFonts.dmSans(
          fontSize: 15,
          fontWeight: FontWeight.w600,
        ),
      ),
    ),
    dividerTheme: const DividerThemeData(
      color: AppColors.border,
      thickness: 1,
    ),
  );
}

TextTheme _buildTextTheme(TextTheme base) {
  return base.copyWith(
    displayLarge: GoogleFonts.dmSerifDisplay(
      fontSize: 57,
      fontWeight: FontWeight.w400,
      color: AppColors.foreground,
      letterSpacing: -0.25,
    ),
    displayMedium: GoogleFonts.dmSerifDisplay(
      fontSize: 45,
      fontWeight: FontWeight.w400,
      color: AppColors.foreground,
    ),
    displaySmall: GoogleFonts.dmSerifDisplay(
      fontSize: 36,
      fontWeight: FontWeight.w400,
      color: AppColors.foreground,
    ),
    headlineLarge: GoogleFonts.dmSerifDisplay(
      fontSize: 32,
      fontWeight: FontWeight.w400,
      color: AppColors.foreground,
    ),
    headlineMedium: GoogleFonts.dmSerifDisplay(
      fontSize: 28,
      fontWeight: FontWeight.w400,
      color: AppColors.foreground,
    ),
    headlineSmall: GoogleFonts.dmSerifDisplay(
      fontSize: 24,
      fontWeight: FontWeight.w400,
      color: AppColors.foreground,
    ),
    titleLarge: GoogleFonts.dmSans(
      fontSize: 22,
      fontWeight: FontWeight.w500,
      color: AppColors.foreground,
    ),
    titleMedium: GoogleFonts.dmSans(
      fontSize: 16,
      fontWeight: FontWeight.w500,
      color: AppColors.foreground,
      letterSpacing: 0.15,
    ),
    titleSmall: GoogleFonts.dmSans(
      fontSize: 14,
      fontWeight: FontWeight.w500,
      color: AppColors.foreground,
      letterSpacing: 0.1,
    ),
    bodyLarge: GoogleFonts.dmSans(
      fontSize: 16,
      fontWeight: FontWeight.w400,
      color: AppColors.foreground,
      letterSpacing: 0.5,
    ),
    bodyMedium: GoogleFonts.dmSans(
      fontSize: 14,
      fontWeight: FontWeight.w400,
      color: AppColors.foreground,
      letterSpacing: 0.25,
    ),
    bodySmall: GoogleFonts.dmSans(
      fontSize: 12,
      fontWeight: FontWeight.w400,
      color: AppColors.mutedForeground,
      letterSpacing: 0.4,
    ),
    labelLarge: GoogleFonts.dmSans(
      fontSize: 14,
      fontWeight: FontWeight.w600,
      color: AppColors.foreground,
      letterSpacing: 0.1,
    ),
    labelMedium: GoogleFonts.dmSans(
      fontSize: 12,
      fontWeight: FontWeight.w500,
      color: AppColors.foreground,
      letterSpacing: 0.5,
    ),
    labelSmall: GoogleFonts.dmSans(
      fontSize: 10,
      fontWeight: FontWeight.w500,
      color: AppColors.mutedForeground,
      letterSpacing: 1.5,
    ),
  );
}
