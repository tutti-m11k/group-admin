import 'dart:async';
import 'dart:io';

import 'package:http/http.dart' as http;

import '../../../core/config/app_config.dart';
import '../../../core/network/api_client.dart';

/// PDF umowy do podglądu. Umowy zawierają dane osobowe i rozliczeniowe, więc
/// NIE trafiają do cache offline: plik tymczasowy usuwa się po zamknięciu
/// podglądu ([discard]), a przy kolejnym pobraniu sprzątamy ewentualne resztki.
class ContractPdfDownloader {
  final http.Client _client;
  final Future<Directory> Function() _directory;
  final Future<Map<String, String>> Function() _headers;
  final String Function() _baseUrl;

  ContractPdfDownloader({
    http.Client? client,
    Future<Directory> Function()? directory,
    Future<Map<String, String>> Function()? headers,
    String Function()? baseUrl,
  }) : _client = client ?? http.Client(),
       _directory = directory ?? (() async => Directory.systemTemp),
       _headers = headers ?? ApiClient.authorizationHeaders,
       _baseUrl = baseUrl ?? (() => AppConfig.baseUrl);

  static const _prefix = 'contract_';

  Future<File> download(int contractId) async {
    final dir = await _directory();
    await _removeLeftovers(dir);
    final response = await _client
        .get(
          Uri.parse('${_baseUrl()}/users/workforce/contracts/$contractId/download'),
          headers: {...await _headers(), 'Accept': 'application/pdf'},
        )
        .timeout(const Duration(seconds: 30));
    if (response.statusCode != 200) {
      throw ApiException(response.statusCode, 'Nie udało się pobrać PDF umowy (${response.statusCode}).');
    }
    final bytes = response.bodyBytes;
    if (bytes.length < 5 || String.fromCharCodes(bytes.take(5)) != '%PDF-') {
      throw ApiException(response.statusCode, 'Serwer nie zwrócił pliku PDF.');
    }
    final file = File('${dir.path}/$_prefix${contractId}_${DateTime.now().microsecondsSinceEpoch}.pdf');
    await file.writeAsBytes(bytes, flush: true);
    return file;
  }

  static Future<void> discard(File file) async {
    if (await file.exists()) await file.delete();
  }

  Future<void> _removeLeftovers(Directory dir) async {
    if (!await dir.exists()) return;
    await for (final entity in dir.list()) {
      final name = entity.uri.pathSegments.last;
      if (entity is File && name.startsWith(_prefix) && name.endsWith('.pdf')) {
        await entity.delete().catchError((_) => entity);
      }
    }
  }
}
