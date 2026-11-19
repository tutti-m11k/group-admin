import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../network/api_client.dart';

const _cacheKey = 'institution_me';

/// Role z kartoteki, które widzą zakładkę Składy.
const lineupRoles = {'section_leader', 'inspector', 'director'};

const roleLabels = {
  'musician': 'Muzyk',
  'section_leader': 'Kierownik sekcji',
  'inspector': 'Inspektor',
  'librarian': 'Bibliotekarz',
  'hr': 'Kadry',
  'artistic_director': 'Dyrektor artystyczny',
  'director': 'Dyrektor',
};

/// Odpowiedź `GET /users/institution/me`: instytucja, moja kartoteka i role.
class InstitutionMe {
  final int institutionId;
  final String institutionName;
  final String? city;
  final int staffId;
  final String fullName;
  final int? sectionId;
  final String? sectionName;
  final Set<String> roles;

  const InstitutionMe({
    required this.institutionId,
    required this.institutionName,
    this.city,
    required this.staffId,
    required this.fullName,
    this.sectionId,
    this.sectionName,
    required this.roles,
  });

  factory InstitutionMe.fromJson(Map<String, dynamic> json) {
    final institution = Map<String, dynamic>.from(json['institution'] as Map);
    final staff = Map<String, dynamic>.from(json['staff'] as Map);
    return InstitutionMe(
      institutionId: institution['id'] as int,
      institutionName: institution['name'] as String,
      city: institution['city'] as String?,
      staffId: staff['staff_id'] as int,
      fullName: staff['full_name'] as String,
      sectionId: staff['section_id'] as int?,
      sectionName: staff['section_name'] as String?,
      roles: {for (final role in json['roles'] as List) role as String},
    );
  }

  bool hasAnyRole(Set<String> wanted) => roles.any(wanted.contains);

  bool get seesLineups => hasAnyRole(lineupRoles);

  List<String> get roleNames => [for (final role in roles) roleLabels[role] ?? role];
}

abstract class InstitutionApi {
  /// Surowy JSON albo null, gdy konto nie ma kartoteki (404).
  Future<Map<String, dynamic>?> me();
}

class HttpInstitutionApi implements InstitutionApi {
  const HttpInstitutionApi();

  @override
  Future<Map<String, dynamic>?> me() async {
    try {
      return Map<String, dynamic>.from(await ApiClient.get('/users/institution/me') as Map);
    } on ApiException catch (exception) {
      if (exception.statusCode == 404) return null;
      rethrow;
    }
  }
}

/// Czy zalogowane konto jest pracownikiem instytucji; od tego zależą zakładki.
class InstitutionService extends ChangeNotifier {
  final InstitutionApi _api;

  InstitutionService({InstitutionApi api = const HttpInstitutionApi()}) : _api = api;

  InstitutionMe? me;
  bool resolved = false;
  bool loading = false;
  String? error;

  bool get isStaff => me != null;

  Future<void> load() async {
    loading = true;
    error = null;
    if (!resolved) await _readCache();
    notifyListeners();
    try {
      final json = await _api.me();
      me = json == null ? null : InstitutionMe.fromJson(json);
      resolved = true;
      await _writeCache(json);
    } catch (exception) {
      // Bez sieci zostajemy przy ostatnio znanych zakładkach; przy pierwszym
      // uruchomieniu bez sieci pokazujemy zakładki freelancera.
      error = exception.toString();
      resolved = true;
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> clear() async {
    me = null;
    resolved = false;
    error = null;
    notifyListeners();
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_cacheKey);
  }

  Future<void> _readCache() async {
    final prefs = await SharedPreferences.getInstance();
    final cached = prefs.getString(_cacheKey);
    if (cached == null) return;
    try {
      final json = jsonDecode(cached);
      me = json == null ? null : InstitutionMe.fromJson(Map<String, dynamic>.from(json as Map));
      resolved = true;
    } catch (_) {
      await prefs.remove(_cacheKey);
    }
  }

  Future<void> _writeCache(Map<String, dynamic>? json) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_cacheKey, jsonEncode(json));
  }
}
