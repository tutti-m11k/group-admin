import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import '../config/app_config.dart';

class ApiException implements Exception {
  final int statusCode;
  final String message;

  ApiException(this.statusCode, this.message);

  bool get isValidationError => statusCode == 422;

  @override
  String toString() => 'ApiException($statusCode): $message';
}

const validationErrorMessage = 'Nie udało się przetworzyć danych. Sprawdź wpisane wartości i spróbuj ponownie.';

class ApiClient {
  static Future<String?> getToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(AppConfig.keyAuthToken);
  }

  static Future<String?> getFacilityCode() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(AppConfig.keyFacilityCode);
  }

  /// Sam nagłówek autoryzacji — dla pobrań plików (np. PDF nut) poza JSON API.
  static Future<Map<String, String>> authorizationHeaders() async {
    final token = await getToken();
    return {
      if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  static Future<Map<String, String>> _buildHeaders({
    bool includeAuth = true,
  }) async {
    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };

    if (includeAuth) {
      final token = await getToken();
      if (token != null && token.isNotEmpty) {
        headers['Authorization'] = 'Bearer $token';
      }
    }

    final facilityCode = await getFacilityCode();
    if (facilityCode != null && facilityCode.isNotEmpty) {
      headers['X-Facility-Code'] = facilityCode;
    }

    return headers;
  }

  @visibleForTesting
  static dynamic processResponse(http.Response response) => _processResponse(response);

  static dynamic _processResponse(http.Response response) {
    // API zawsze odpowiada JSON-em w UTF-8; nie polegamy na nagłówku charset.
    final bodyString = utf8.decode(response.bodyBytes, allowMalformed: true);
    dynamic decoded;
    try {
      if (bodyString.isNotEmpty) {
        decoded = jsonDecode(bodyString);
      }
    } catch (_) {
      decoded = bodyString;
    }

    if (response.statusCode >= 200 && response.statusCode < 300) {
      return decoded;
    }

    String errorMessage = 'Błąd serwera (${response.statusCode})';
    if (decoded is Map<String, dynamic>) {
      if (decoded.containsKey('detail')) {
        final detail = decoded['detail'];
        if (detail is String) {
          errorMessage = detail;
        } else if (detail is List) {
          // Walidacja FastAPI/pydantic (422) ma techniczne, angielskie komunikaty —
          // pokazujemy zamiast nich zrozumiały tekst. Komunikaty biznesowe
          // (detail jako tekst) przekazujemy bez zmian.
          errorMessage = validationErrorMessage;
        } else if (detail is Map && detail['message'] is String) {
          // Np. {"message": "...", "missing": [...]} przy brakach w szablonie umowy.
          errorMessage = detail['message'] as String;
        }
      } else if (decoded.containsKey('message')) {
        errorMessage = decoded['message'].toString();
      }
    }

    throw ApiException(response.statusCode, errorMessage);
  }

  static Future<dynamic> get(String endpoint, {bool includeAuth = true}) async {
    final uri = Uri.parse('${AppConfig.baseUrl}$endpoint');
    final headers = await _buildHeaders(includeAuth: includeAuth);
    final response = await http.get(uri, headers: headers);
    return _processResponse(response);
  }

  static Future<dynamic> post(
    String endpoint, {
    dynamic body,
    bool includeAuth = true,
  }) async {
    final uri = Uri.parse('${AppConfig.baseUrl}$endpoint');
    final headers = await _buildHeaders(includeAuth: includeAuth);
    final response = await http.post(
      uri,
      headers: headers,
      body: body != null ? jsonEncode(body) : null,
    );
    return _processResponse(response);
  }

  static Future<dynamic> put(
    String endpoint, {
    dynamic body,
    bool includeAuth = true,
  }) async {
    final uri = Uri.parse('${AppConfig.baseUrl}$endpoint');
    final headers = await _buildHeaders(includeAuth: includeAuth);
    final response = await http.put(
      uri,
      headers: headers,
      body: body != null ? jsonEncode(body) : null,
    );
    return _processResponse(response);
  }

  static Future<dynamic> patch(
    String endpoint, {
    dynamic body,
    bool includeAuth = true,
  }) async {
    final uri = Uri.parse('${AppConfig.baseUrl}$endpoint');
    final headers = await _buildHeaders(includeAuth: includeAuth);
    final response = await http.patch(
      uri,
      headers: headers,
      body: body != null ? jsonEncode(body) : null,
    );
    return _processResponse(response);
  }

  static Future<dynamic> delete(
    String endpoint, {
    bool includeAuth = true,
  }) async {
    final uri = Uri.parse('${AppConfig.baseUrl}$endpoint');
    final headers = await _buildHeaders(includeAuth: includeAuth);
    final response = await http.delete(uri, headers: headers);
    return _processResponse(response);
  }

  /// GET z nagłówkiem X-Api-Key zamiast Bearer tokena — dla publicznych
  /// endpointów gry (np. /api/levels), które backend autoryzuje kluczem
  /// aplikacji, a nie sesją zalogowanego użytkownika.
  static Future<dynamic> getWithApiKey(String endpoint) async {
    final uri = Uri.parse('${AppConfig.baseUrl}$endpoint');
    final response = await http.get(
      uri,
      headers: {
        'Accept': 'application/json',
        'X-Api-Key': AppConfig.gameApiKey,
      },
    );
    return _processResponse(response);
  }
}
