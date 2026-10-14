import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Dane jednego motywu graficznego – wszystkie kolory i ustawienia.
class AppThemeData {
  final String id;
  final String name;
  final String emoji;
  final bool isDark;

  final Color primary;
  final Color primaryLight;
  final Color secondary;
  final Color secondaryLight;
  final Color accent;
  final Color background;
  final Color surface;
  final Color surfaceLight;
  final Color textPrimary;
  final Color textSecondary;
  final Color gold;
  final Color mint;

  // Dodatkowe kolory UI
  final Color cardColor;
  final Color cardBorderColor;
  final Color navBarBg;
  final Color navBarSelectedColor;
  final Color appBarBg;
  final Color dialogBg;

  const AppThemeData({
    required this.id,
    required this.name,
    required this.emoji,
    required this.isDark,
    required this.primary,
    required this.primaryLight,
    required this.secondary,
    required this.secondaryLight,
    required this.accent,
    required this.background,
    required this.surface,
    required this.surfaceLight,
    required this.textPrimary,
    required this.textSecondary,
    required this.gold,
    required this.mint,
    required this.cardColor,
    required this.cardBorderColor,
    required this.navBarBg,
    required this.navBarSelectedColor,
    required this.appBarBg,
    required this.dialogBg,
  });

  /// Generuje pełny Flutter ThemeData na podstawie palety.
  ThemeData toThemeData() {
    final brightness = isDark ? Brightness.dark : Brightness.light;
    final baseTextTheme = GoogleFonts.interTextTheme(
      isDark ? ThemeData.dark().textTheme : ThemeData.light().textTheme,
    );
    final radius = BorderRadius.circular(12);
    final buttonText = GoogleFonts.inter(
      fontSize: 15,
      fontWeight: FontWeight.w600,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      scaffoldBackgroundColor: background,
      primaryColor: primary,
      textTheme: baseTextTheme.apply(
        bodyColor: textPrimary,
        displayColor: textPrimary,
      ),
      colorScheme: ColorScheme(
        brightness: brightness,
        primary: primary,
        onPrimary: Colors.white,
        primaryContainer: primaryLight,
        onPrimaryContainer: primary,
        secondary: secondary,
        onSecondary: Colors.white,
        surface: surface,
        onSurface: textPrimary,
        surfaceContainerHighest: surfaceLight,
        outline: cardBorderColor,
        outlineVariant: cardBorderColor,
        error: accent,
        onError: Colors.white,
      ),
      dividerTheme: DividerThemeData(color: cardBorderColor, space: 1),
      cardTheme: CardThemeData(
        color: cardColor,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: cardBorderColor),
        ),
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: appBarBg,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        iconTheme: IconThemeData(color: textPrimary),
        titleTextStyle: GoogleFonts.inter(
          color: textPrimary,
          fontSize: 20,
          fontWeight: FontWeight.w700,
          letterSpacing: -0.3,
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: navBarBg,
        surfaceTintColor: Colors.transparent,
        indicatorColor: primaryLight,
        height: 68,
        labelTextStyle: WidgetStateProperty.resolveWith(
          (states) => GoogleFonts.inter(
            fontSize: 12,
            fontWeight: states.contains(WidgetState.selected)
                ? FontWeight.w700
                : FontWeight.w500,
            color: states.contains(WidgetState.selected)
                ? navBarSelectedColor
                : textSecondary,
          ),
        ),
        iconTheme: WidgetStateProperty.resolveWith(
          (states) => IconThemeData(
            color: states.contains(WidgetState.selected)
                ? navBarSelectedColor
                : textSecondary,
          ),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: primary,
          foregroundColor: Colors.white,
          minimumSize: const Size(0, 48),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
          shape: RoundedRectangleBorder(borderRadius: radius),
          textStyle: buttonText,
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: primary,
          foregroundColor: Colors.white,
          elevation: 0,
          minimumSize: const Size(0, 52),
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
          shape: RoundedRectangleBorder(borderRadius: radius),
          textStyle: buttonText,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: textPrimary,
          minimumSize: const Size(0, 48),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
          side: BorderSide(color: cardBorderColor),
          shape: RoundedRectangleBorder(borderRadius: radius),
          textStyle: buttonText,
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: primary,
          textStyle: buttonText,
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: surface,
        selectedColor: primaryLight,
        side: BorderSide(color: cardBorderColor),
        labelStyle: GoogleFonts.inter(
          fontSize: 13,
          fontWeight: FontWeight.w600,
          color: textPrimary,
        ),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surface,
        hintStyle: GoogleFonts.inter(color: textSecondary, fontSize: 15),
        labelStyle: GoogleFonts.inter(color: textSecondary, fontSize: 15),
        floatingLabelStyle: GoogleFonts.inter(
          color: primary,
          fontSize: 14,
          fontWeight: FontWeight.w600,
        ),
        prefixIconColor: textSecondary,
        suffixIconColor: textSecondary,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 16,
        ),
        border: OutlineInputBorder(
          borderRadius: radius,
          borderSide: BorderSide(color: cardBorderColor),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: radius,
          borderSide: BorderSide(color: cardBorderColor),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: radius,
          borderSide: BorderSide(color: primary, width: 1.6),
        ),
      ),
      checkboxTheme: CheckboxThemeData(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(5)),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: dialogBg,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: dialogBg,
        surfaceTintColor: Colors.transparent,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: radius),
        contentTextStyle: GoogleFonts.inter(fontWeight: FontWeight.w500),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────
//  MOTYWY: spójne z panelem organizacji (granat + błękit)
// ─────────────────────────────────────────────────────────

const jasnyMotyw = AppThemeData(
  id: 'jasny',
  name: 'Jasny',
  emoji: '',
  isDark: false,
  primary: Color(0xFF1D4ED8),
  primaryLight: Color(0xFFE8EFFE),
  secondary: Color(0xFF4F46E5),
  secondaryLight: Color(0xFFEEF2FF),
  accent: Color(0xFFDC2626),
  background: Color(0xFFF5F7FB),
  surface: Color(0xFFFFFFFF),
  surfaceLight: Color(0xFFF1F4F9),
  textPrimary: Color(0xFF0F172A),
  textSecondary: Color(0xFF64748B),
  gold: Color(0xFFD97706),
  mint: Color(0xFF059669),
  cardColor: Color(0xFFFFFFFF),
  cardBorderColor: Color(0xFFE2E8F0),
  navBarBg: Color(0xFFFFFFFF),
  navBarSelectedColor: Color(0xFF1D4ED8),
  appBarBg: Color(0xFFF5F7FB),
  dialogBg: Color(0xFFFFFFFF),
);

const ciemnyMotyw = AppThemeData(
  id: 'ciemny',
  name: 'Ciemny',
  emoji: '',
  isDark: true,
  primary: Color(0xFF60A5FA),
  primaryLight: Color(0xFF172554),
  secondary: Color(0xFF818CF8),
  secondaryLight: Color(0xFF1E1B4B),
  accent: Color(0xFFF87171),
  background: Color(0xFF0B1120),
  surface: Color(0xFF111827),
  surfaceLight: Color(0xFF1F2937),
  textPrimary: Color(0xFFF1F5F9),
  textSecondary: Color(0xFF94A3B8),
  gold: Color(0xFFFBBF24),
  mint: Color(0xFF34D399),
  cardColor: Color(0xFF111827),
  cardBorderColor: Color(0xFF1F2937),
  navBarBg: Color(0xFF111827),
  navBarSelectedColor: Color(0xFF60A5FA),
  appBarBg: Color(0xFF0B1120),
  dialogBg: Color(0xFF111827),
);

/// Lista wszystkich dostępnych motywów.
const allThemes = <AppThemeData>[jasnyMotyw, ciemnyMotyw];

// ─────────────────────────────────────────────────────────
//  BACKWARDS-COMPATIBLE STATIC CLASS
// ─────────────────────────────────────────────────────────

/// Statyczna klasa kompatybilna wstecz – wszystkie ekrany korzystające
/// z `AppTheme.primary`, `AppTheme.textPrimary` itp. automatycznie
/// reagują na zmianę motywu.
class AppTheme {
  AppTheme._();

  /// Aktualny motyw – ustawiany przez ThemeProvider.
  static AppThemeData current = jasnyMotyw;

  static Color get primary => current.primary;
  static Color get primaryLight => current.primaryLight;
  static Color get secondary => current.secondary;
  static Color get secondaryLight => current.secondaryLight;
  static Color get accent => current.accent;
  static Color get background => current.background;
  static Color get surface => current.surface;
  static Color get surfaceLight => current.surfaceLight;
  static Color get textPrimary => current.textPrimary;
  static Color get textSecondary => current.textSecondary;
  static Color get gold => current.gold;
  static Color get mint => current.mint;

  static Color get cardColor => current.cardColor;
  static Color get cardBorderColor => current.cardBorderColor;
  static Color get navBarBg => current.navBarBg;
  static Color get navBarSelectedColor => current.navBarSelectedColor;
  static Color get appBarBg => current.appBarBg;
  static Color get dialogBg => current.dialogBg;
  static bool get isDark => current.isDark;

  /// Kolory statusów (sukces / ostrzeżenie / błąd) — spójne z panelem.
  static Color get success => current.mint;
  static Color get warning => current.gold;
  static Color get danger => current.accent;

  /// Generuje pełny ThemeData dla aktualnego motywu.
  static ThemeData get themeData => current.toThemeData();

  /// Alias dla kompatybilności.
  static ThemeData get lightTheme => current.toThemeData();

  /// Dobiera czytelny kolor tekstu/ikony na danym tle, na podstawie jego
  /// jasności.
  static Color textOnColor(Color background) {
    return ThemeData.estimateBrightnessForColor(background) == Brightness.dark
        ? Colors.white
        : const Color(0xFF0F172A);
  }
}
