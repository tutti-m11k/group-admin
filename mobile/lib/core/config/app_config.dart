enum Environment { dev, prod, local }

class AppConfig {
  static const String appName = 'Group Admin';

  // Osobny projekt startuje lokalnie i nigdy nie łączy się domyślnie z API
  // aplikacji, z której kopiowaliśmy moduły.
  static Environment currentEnvironment = Environment.local;

  static const String configuredBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://localhost:8000',
  );

  // Można nadpisać przez --dart-define=API_BASE_URL=...; dla emulatora
  // Android użyj http://10.0.2.2:8000, a dla iOS Simulator localhost.
  static String customLocalBaseUrl = configuredBaseUrl;

  static String get baseUrl {
    switch (currentEnvironment) {
      case Environment.local:
        return customLocalBaseUrl;
      case Environment.dev:
      case Environment.prod:
        return configuredBaseUrl;
    }
  }

  // Klucz do publicznych endpointów gry (GET /api/levels*), sprawdzany przez
  // backend jako nagłówek X-Api-Key (patrz GroupAdminAPI backend/config.py:
  // GAME_API_KEY). Musi być zgodny z wartością ustawioną w środowisku backendu.
  static String get gameApiKey {
    switch (currentEnvironment) {
      case Environment.local:
      case Environment.dev:
      case Environment.prod:
        return 'change-me-in-production';
    }
  }

  // Storage Keys
  static const String keyAuthToken = 'auth_token';
  static const String keyFacilityCode = 'facility_code';
  static const String keyUserData = 'user_data';
  static const String keyOnboardingPending = 'onboarding_pending';
}
