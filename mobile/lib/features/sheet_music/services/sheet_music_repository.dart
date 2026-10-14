import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';

import '../../../core/config/app_config.dart';
import '../../../core/network/api_client.dart';
import '../models/sheet_material.dart';

/// Wynik pobrania listy lub pliku: [offline] oznacza, że serwer był
/// niedostępny i pokazujemy ostatnią zapisaną kopię.
class SheetListing {
  final List<SheetMaterial> materials;
  final bool offline;

  const SheetListing(this.materials, {this.offline = false});
}

class SheetFile {
  final File file;
  final bool fromCache;
  final bool offline;

  const SheetFile(this.file, {this.fromCache = false, this.offline = false});
}

/// Nuty z kontraktu E z lokalną kopią na scenę: lista materiałów wydarzenia
/// i pliki PDF są zapisywane na urządzeniu, a PDF odświeżany tylko po zmianie ETag.
class SheetMusicRepository {
  final http.Client _client;
  final Future<Directory> Function() _directory;
  final Future<Map<String, String>> Function() _headers;
  final String Function() _baseUrl;
  final Duration timeout;

  SheetMusicRepository({
    http.Client? client,
    Future<Directory> Function()? directory,
    Future<Map<String, String>> Function()? headers,
    String Function()? baseUrl,
    this.timeout = const Duration(seconds: 30),
  }) : _client = client ?? http.Client(),
       _directory = directory ?? _defaultDirectory,
       _headers = headers ?? ApiClient.authorizationHeaders,
       _baseUrl = baseUrl ?? (() => AppConfig.baseUrl);

  static Future<Directory> _defaultDirectory() async {
    final support = await getApplicationSupportDirectory();
    return Directory('${support.path}/sheet_music');
  }

  Future<Directory> _cacheDir() async {
    final dir = await _directory();
    if (!await dir.exists()) await dir.create(recursive: true);
    return dir;
  }

  Future<File> _listingFile(int eventId) async => File('${(await _cacheDir()).path}/event_$eventId.json');
  Future<File> _pdfFile(int materialId) async => File('${(await _cacheDir()).path}/$materialId.pdf');
  Future<File> _etagFile(int materialId) async => File('${(await _cacheDir()).path}/$materialId.etag');

  static bool _isNetworkError(Object error) =>
      error is SocketException || error is TimeoutException || error is http.ClientException || error is HandshakeException;

  static List<SheetMaterial> _parse(String body) => (jsonDecode(body) as List)
      .map((item) => SheetMaterial.fromJson(Map<String, dynamic>.from(item as Map)))
      .toList();

  /// `file_etag` z listy jest dokładnie równy nagłówkowi ETag pliku (razem
  /// z cudzysłowami), więc porównujemy i odsyłamy surowe wartości.
  static String? normalizeEtag(String? etag) {
    final value = etag?.trim();
    return value == null || value.isEmpty ? null : value;
  }

  Future<SheetListing> listForEvent(int eventId) async {
    final cached = await _listingFile(eventId);
    try {
      final response = await _client
          .get(Uri.parse('${_baseUrl()}/users/workforce/materials?event_id=$eventId'), headers: {
            ...await _headers(),
            'Accept': 'application/json',
          })
          .timeout(timeout);
      if (response.statusCode == 404) {
        // Brak dostępu (angaż nieaktywny) albo backend bez modułu nut.
        if (await cached.exists()) await cached.delete();
        return const SheetListing([]);
      }
      if (response.statusCode != 200) {
        throw ApiException(response.statusCode, 'Nie udało się pobrać listy nut (${response.statusCode}).');
      }
      final body = utf8.decode(response.bodyBytes);
      final materials = _parse(body);
      await cached.writeAsString(body, flush: true);
      return SheetListing(materials);
    } catch (error) {
      if (_isNetworkError(error) && await cached.exists()) {
        return SheetListing(_parse(await cached.readAsString()), offline: true);
      }
      rethrow;
    }
  }

  Future<bool> hasLocalCopy(SheetMaterial material) async => (await _pdfFile(material.id)).exists();

  Future<SheetFile> obtainFile(SheetMaterial material) async {
    final pdf = await _pdfFile(material.id);
    final etagFile = await _etagFile(material.id);
    final hasCopy = await pdf.exists();
    final cachedEtag = hasCopy && await etagFile.exists() ? normalizeEtag(await etagFile.readAsString()) : null;

    // Lista materiałów niesie aktualny ETag — zgodny oznacza brak zmian w pliku.
    if (cachedEtag != null && cachedEtag == normalizeEtag(material.fileEtag)) {
      return SheetFile(pdf, fromCache: true);
    }

    try {
      final response = await _client
          .get(
            Uri.parse('${_baseUrl()}/users/workforce/materials/${material.id}/file'),
            headers: {
              ...await _headers(),
              'Accept': 'application/pdf',
              'If-None-Match': ?cachedEtag,
            },
          )
          .timeout(timeout);
      if (response.statusCode == 304 && hasCopy) {
        return SheetFile(pdf, fromCache: true);
      }
      if (response.statusCode == 404 || response.statusCode == 403) {
        // Dostęp odebrany — nie trzymamy już kopii na urządzeniu.
        await _remove(pdf, etagFile);
        throw ApiException(response.statusCode, 'Nuty nie są już dostępne.');
      }
      if (response.statusCode != 200) {
        throw ApiException(response.statusCode, 'Nie udało się pobrać nut (${response.statusCode}).');
      }
      final temp = File('${pdf.path}.part');
      await temp.writeAsBytes(response.bodyBytes, flush: true);
      await temp.rename(pdf.path);
      final etag = normalizeEtag(response.headers['etag']) ?? normalizeEtag(material.fileEtag);
      if (etag == null) {
        if (await etagFile.exists()) await etagFile.delete();
      } else {
        await etagFile.writeAsString(etag, flush: true);
      }
      return SheetFile(pdf);
    } catch (error) {
      if (_isNetworkError(error) && hasCopy) {
        return SheetFile(pdf, fromCache: true, offline: true);
      }
      rethrow;
    }
  }

  Future<void> _remove(File pdf, File etag) async {
    if (await pdf.exists()) await pdf.delete();
    if (await etag.exists()) await etag.delete();
  }

  /// Czyści wszystkie lokalne kopie (np. przy wylogowaniu).
  Future<void> clear() async {
    final dir = await _directory();
    if (await dir.exists()) await dir.delete(recursive: true);
  }
}
