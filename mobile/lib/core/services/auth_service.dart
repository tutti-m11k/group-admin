import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../config/app_config.dart';
import '../network/api_client.dart';

class UserProfile {
  final String id;
  final String email;
  final String? name;
  // Null oznacza konto wykonawcy bez placówki — do organizacji dołącza się
  // później, przez zaproszenie albo opcjonalny kod.
  final String? facilityCode;

  UserProfile({required this.id, required this.email, this.name, this.facilityCode});

  factory UserProfile.fromJson(Map<String, dynamic> json) {
    return UserProfile(
      id: json['id']?.toString() ?? '',
      email: json['email'] ?? '',
      name: json['name'],
      facilityCode: json['facility_code']?.toString(),
    );
  }
}

String? _optionalCode(String? code) {
  final trimmed = code?.trim();
  return trimmed == null || trimmed.isEmpty ? null : trimmed;
}

class AuthService extends ChangeNotifier {
  UserProfile? _currentUser;
  String? _token;
  String? _facilityCode;
  bool _isLoading = false;
  bool _isInitialized = false;
  bool _onboardingPending = false;

  UserProfile? get currentUser => _currentUser;
  String? get token => _token;
  String? get facilityCode => _facilityCode;
  bool get isAuthenticated => _token != null && _token!.isNotEmpty;
  bool get isLoading => _isLoading;
  // Po pierwszej rejestracji prowadzimy wykonawcę przez uzupełnienie wizytówki.
  bool get onboardingPending => _onboardingPending;
  // Staje się true dopiero gdy zapisana sesja (token z SharedPreferences)
  // została sprawdzona — dopóki false, appka pokazuje splash screen zamiast
  // zgadywać czy pokazać ekran logowania czy dashboard.
  bool get isInitialized => _isInitialized;

  AuthService() {
    _loadSavedState();
  }

  Future<void> _loadSavedState() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString(AppConfig.keyAuthToken);
    _facilityCode = prefs.getString(AppConfig.keyFacilityCode);
    _onboardingPending = prefs.getBool(AppConfig.keyOnboardingPending) ?? false;

    final userDataStr = prefs.getString(AppConfig.keyUserData);
    if (userDataStr != null && userDataStr.isNotEmpty) {
      try {
        _currentUser = UserProfile.fromJson(jsonDecode(userDataStr));
      } catch (_) {}
    }

    if (_token != null) {
      // Validate session with /users/me
      try {
        await fetchMe();
      } catch (_) {
        // Session invalid, clear
        await logout();
      }
    }
    _isInitialized = true;
    notifyListeners();
  }

  Future<void> setFacilityCode(String? code) async {
    _facilityCode = _optionalCode(code);
    final prefs = await SharedPreferences.getInstance();
    if (_facilityCode == null) {
      await prefs.remove(AppConfig.keyFacilityCode);
    } else {
      await prefs.setString(AppConfig.keyFacilityCode, _facilityCode!);
    }
    notifyListeners();
  }

  Future<void> completeOnboarding() async {
    _onboardingPending = false;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(AppConfig.keyOnboardingPending);
    notifyListeners();
  }

  Future<bool> validateFacilityCode(String code) async {
    try {
      final res = await ApiClient.post(
        '/users/validate-facility',
        body: {'facility_code': code},
        includeAuth: false,
      );
      if (res != null) {
        await setFacilityCode(code);
        return true;
      }
    } catch (e) {
      rethrow;
    }
    return false;
  }

  Future<void> login(
    String email,
    String password, {
    String? facilityCode,
  }) async {
    _isLoading = true;
    notifyListeners();

    try {
      // Kod organizacji jest opcjonalny; nie dosyłamy zapamiętanego kodu,
      // bo poprzednie konto na urządzeniu mogło należeć do innej placówki.
      final code = _optionalCode(facilityCode);
      final response = await ApiClient.post(
        '/users/login',
        body: {
          'email': email,
          'password': password,
          'facility_code': ?code,
        },
        includeAuth: false,
      );

      final token = response is Map<String, dynamic>
          ? response['access_token']
          : null;
      if (token == null) {
        // Backend odpowiedział bez wyjątku (np. status 200), ale bez tokenu —
        // bez tego rzucenia błąd logowania przechodził po cichu, bez żadnego
        // komunikatu dla użytkownika.
        final detail = response is Map<String, dynamic>
            ? response['detail'] ?? response['message']
            : null;
        throw ApiException(
          401,
          detail?.toString() ?? 'Nieprawidłowy e-mail lub hasło.',
        );
      }

      _token = token;
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(AppConfig.keyAuthToken, token);

      await fetchMe();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> fetchMe() async {
    try {
      final data = await ApiClient.get('/users/me');
      if (data is Map<String, dynamic>) {
        _currentUser = UserProfile.fromJson(data);
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString(AppConfig.keyUserData, jsonEncode(data));
        // Placówka wynika z konta (backend), a nie z tego, co wpisano na ekranie.
        if (data.containsKey('facility_code')) {
          await setFacilityCode(_currentUser!.facilityCode);
        }
      }
    } catch (_) {
      rethrow;
    }
  }

  Future<void> requestRegistrationCode(
    String email, {
    String? facilityCode,
  }) async {
    final code = _optionalCode(facilityCode);
    await ApiClient.post(
      '/users/registration-code',
      body: {'email': email, 'facility_code': ?code},
      includeAuth: false,
    );
  }

  Future<void> register(
    String email,
    String password,
    String verifyCode, {
    String? facilityCode,
  }) async {
    _isLoading = true;
    notifyListeners();

    try {
      final code = _optionalCode(facilityCode);
      await ApiClient.post(
        '/users/register',
        body: {
          'email': email,
          'password': password,
          'facility_code': ?code,
          'verify_code': verifyCode,
        },
        includeAuth: false,
      );

      // Flaga przed logowaniem: router od razu po zalogowaniu kieruje na onboarding.
      _onboardingPending = true;
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(AppConfig.keyOnboardingPending, true);

      // Auto login after registration
      await login(email, password, facilityCode: code);
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> forgotPassword(String email) async {
    await ApiClient.post(
      '/users/forgot-password',
      body: {'email': email},
      includeAuth: false,
    );
  }

  Future<void> resetPassword(
    String email,
    String code,
    String newPassword,
  ) async {
    await ApiClient.post(
      '/users/reset-password',
      body: {'email': email, 'code': code, 'new_password': newPassword},
      includeAuth: false,
    );
  }

  Future<void> signInWithGoogle({String? facilityCode}) async {
    _isLoading = true;
    notifyListeners();

    try {
      final googleSignIn = GoogleSignIn(
        clientId:
            '36521225136-d83t8jci0ath3poaak8mvg020a55e12n.apps.googleusercontent.com',
        serverClientId:
            '36521225136-oegdbkku2blqvcupeiif55r67f354dnp.apps.googleusercontent.com',
        scopes: ['email', 'profile'],
      );
      final googleUser = await googleSignIn.signIn();
      if (googleUser == null) {
        return;
      }

      final googleAuth = await googleUser.authentication;
      final idToken = googleAuth.idToken;

      if (idToken == null) {
        throw ApiException(
          400,
          'Nie udało się pobrać danych logowania z Google.',
        );
      }

      final response = await ApiClient.post(
        '/users/google-login',
        body: {'id_token': idToken, 'facility_code': ?_optionalCode(facilityCode)},
        includeAuth: false,
      );

      final token = response is Map<String, dynamic>
          ? response['access_token']
          : null;
      if (token == null) {
        // Backend odpowiedział bez wyjątku, ale bez tokenu — bez tego rzucenia
        // błąd znikał po cichu, a stan appki zostawał w dziwnym półzalogowaniu
        // (profil ustawiony lokalnie, ale bez tokenu do API).
        final detail = response is Map<String, dynamic>
            ? response['detail'] ?? response['message']
            : null;
        throw ApiException(
          401,
          detail?.toString() ?? 'Nie udało się zalogować przez Google.',
        );
      }

      final prefs = await SharedPreferences.getInstance();
      // Nowe konto Google — ten sam onboarding wizytówki co po rejestracji
      // e-mailem. Flaga przed tokenem, żeby router od razu wybrał /onboarding.
      if (response['is_new'] == true) {
        _onboardingPending = true;
        await prefs.setBool(AppConfig.keyOnboardingPending, true);
      }
      _token = token;
      await prefs.setString(AppConfig.keyAuthToken, token);
      await fetchMe();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    try {
      if (isAuthenticated) {
        await ApiClient.post('/users/logout');
      }
    } catch (_) {}

    _token = null;
    _currentUser = null;
    _onboardingPending = false;

    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(AppConfig.keyAuthToken);
    await prefs.remove(AppConfig.keyUserData);
    await prefs.remove(AppConfig.keyOnboardingPending);

    notifyListeners();
  }

  Future<void> deleteAccount() async {
    await ApiClient.delete('/users/me');

    _token = null;
    _currentUser = null;
    _facilityCode = null;

    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(AppConfig.keyAuthToken);
    await prefs.remove(AppConfig.keyUserData);
    await prefs.remove(AppConfig.keyFacilityCode);
    await prefs.remove(AppConfig.keyOnboardingPending);
    _onboardingPending = false;

    notifyListeners();
  }
}
