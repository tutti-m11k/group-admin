import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../theme/app_theme.dart';

/// Zarządza aktywnym motywem graficznym z persystencją w SharedPreferences.
class ThemeProvider extends ChangeNotifier {
  static const String _storageKey = 'selected_theme';

  AppThemeData _currentTheme = jasnyMotyw;

  AppThemeData get currentTheme => _currentTheme;

  ThemeProvider() {
    _loadSavedTheme();
  }

  /// Ładuje zapisany motyw z SharedPreferences przy starcie aplikacji.
  Future<void> _loadSavedTheme() async {
    final prefs = await SharedPreferences.getInstance();
    final savedId = prefs.getString(_storageKey);
    if (savedId != null) {
      final found = allThemes.where((t) => t.id == savedId);
      if (found.isNotEmpty) {
        _currentTheme = found.first;
        AppTheme.current = _currentTheme;
        notifyListeners();
      }
    }
  }

  /// Ustawia nowy motyw i zapisuje wybór.
  Future<void> setTheme(String themeId) async {
    final found = allThemes.where((t) => t.id == themeId);
    if (found.isEmpty) return;

    _currentTheme = found.first;
    AppTheme.current = _currentTheme;
    notifyListeners();

    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_storageKey, themeId);
  }
}
