import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:group_admin_flutter/core/network/api_client.dart';
import 'package:group_admin_flutter/features/sheet_music/models/sheet_material.dart';
import 'package:group_admin_flutter/features/sheet_music/services/sheet_music_repository.dart';
import 'package:group_admin_flutter/features/sheet_music/widgets/page_turner.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

/// `MaterialOut` wykonawcy w kształcie z kontraktu E.
Map<String, dynamic> materialJson({int id = 1, String etag = '"v1"'}) => {
  'id': id,
  'event_id': 42,
  'title': 'Symfonia nr 5 — skrzypce I',
  'material_type': 'sheet_music',
  'target_section': 'Skrzypce I',
  'page_count': 12,
  'updated_at': '2026-10-14T10:00:00Z',
  'file_etag': etag,
};

void main() {
  late Directory dir;
  final pdfBytes = utf8.encode('%PDF-1.4 test');

  setUp(() async => dir = await Directory.systemTemp.createTemp('sheet_cache_test'));
  tearDown(() async {
    if (await dir.exists()) await dir.delete(recursive: true);
  });

  SheetMusicRepository repo(MockClient client) => SheetMusicRepository(
    client: client,
    directory: () async => dir,
    headers: () async => {'Authorization': 'Bearer t'},
    baseUrl: () => 'http://api.test',
  );

  test('SheetMaterial parsuje MaterialOut', () {
    final material = SheetMaterial.fromJson(materialJson());
    expect(material.eventId, 42);
    expect(material.targetSection, 'Skrzypce I');
    expect(material.pageCount, 12);
    expect(material.fileEtag, '"v1"');
  });

  test('normalizeEtag zachowuje surowy ETag (z cudzysłowami)', () {
    expect(SheetMusicRepository.normalizeEtag(' "abc" '), '"abc"');
    expect(SheetMusicRepository.normalizeEtag(''), isNull);
    expect(SheetMusicRepository.normalizeEtag(null), isNull);
  });

  test('PDF pobierany raz, potem z cache po zgodnym ETag', () async {
    final requests = <http.Request>[];
    final client = MockClient((request) async {
      requests.add(request);
      return http.Response.bytes(pdfBytes, 200, headers: {'etag': '"v1"', 'content-type': 'application/pdf'});
    });
    final repository = repo(client);
    final material = SheetMaterial.fromJson(materialJson());

    final first = await repository.obtainFile(material);
    expect(first.fromCache, isFalse);
    expect(await first.file.readAsBytes(), pdfBytes);
    expect(requests.single.url.path, '/users/workforce/materials/1/file');
    expect(requests.single.headers['Authorization'], 'Bearer t');

    final second = await repository.obtainFile(material);
    expect(second.fromCache, isTrue);
    expect(requests, hasLength(1), reason: 'zgodny ETag nie powinien pobierać pliku ponownie');
    expect(await repository.hasLocalCopy(material), isTrue);
  });

  test('zmieniony ETag: If-None-Match, a 304 zostawia lokalną kopię', () async {
    var call = 0;
    String? ifNoneMatch;
    final client = MockClient((request) async {
      call++;
      if (call == 1) return http.Response.bytes(pdfBytes, 200, headers: {'etag': '"v1"'});
      ifNoneMatch = request.headers['If-None-Match'];
      return http.Response('', 304);
    });
    final repository = repo(client);
    await repository.obtainFile(SheetMaterial.fromJson(materialJson()));
    final result = await repository.obtainFile(SheetMaterial.fromJson(materialJson(etag: '"v2"')));
    expect(ifNoneMatch, '"v1"');
    expect(result.fromCache, isTrue);
  });

  test('offline: zwraca zapisaną kopię PDF i listy', () async {
    var online = true;
    final client = MockClient((request) async {
      if (!online) throw const SocketException('brak sieci');
      if (request.url.path.endsWith('/file')) return http.Response.bytes(pdfBytes, 200, headers: {'etag': '"v1"'});
      return http.Response.bytes(utf8.encode(jsonEncode([materialJson()])), 200);
    });
    final repository = repo(client);
    await repository.listForEvent(42);
    await repository.obtainFile(SheetMaterial.fromJson(materialJson()));

    online = false;
    final listing = await repository.listForEvent(42);
    expect(listing.offline, isTrue);
    expect(listing.materials.single.title, 'Symfonia nr 5 — skrzypce I');
    final file = await repository.obtainFile(SheetMaterial.fromJson(materialJson(etag: '"v2"')));
    expect(file.offline, isTrue);
  });

  test('offline bez kopii zgłasza błąd sieci', () async {
    final repository = repo(MockClient((_) async => throw const SocketException('brak sieci')));
    await expectLater(repository.obtainFile(SheetMaterial.fromJson(materialJson())), throwsA(isA<SocketException>()));
  });

  test('404 (brak angażu) usuwa lokalną kopię', () async {
    var allowed = true;
    final client = MockClient((request) async {
      if (!allowed) return http.Response('{"detail":"Not found"}', 404);
      return http.Response.bytes(pdfBytes, 200, headers: {'etag': '"v1"'});
    });
    final repository = repo(client);
    final material = SheetMaterial.fromJson(materialJson());
    await repository.obtainFile(material);

    allowed = false;
    await expectLater(repository.obtainFile(SheetMaterial.fromJson(materialJson(etag: '"v2"'))), throwsA(isA<ApiException>()));
    expect(await repository.hasLocalCopy(material), isFalse);
  });

  test('lista: 404 oznacza brak nut', () async {
    final repository = repo(MockClient((_) async => http.Response('{"detail":"Not Found"}', 404)));
    final listing = await repository.listForEvent(42);
    expect(listing.materials, isEmpty);
  });

  group('PageTurner', () {
    Future<List<String>> pumpTurner(WidgetTester tester) async {
      final log = <String>[];
      await tester.pumpWidget(
        MaterialApp(
          home: PageTurner(
            onNext: () => log.add('next'),
            onPrevious: () => log.add('prev'),
            onCenterTap: () => log.add('center'),
            child: const ColoredBox(color: Colors.white),
          ),
        ),
      );
      await tester.pump();
      return log;
    }

    testWidgets('klawisze pedału przewracają strony', (tester) async {
      final log = await pumpTurner(tester);
      for (final key in [LogicalKeyboardKey.arrowRight, LogicalKeyboardKey.pageDown, LogicalKeyboardKey.arrowDown, LogicalKeyboardKey.space]) {
        await tester.sendKeyEvent(key);
      }
      for (final key in [LogicalKeyboardKey.arrowLeft, LogicalKeyboardKey.pageUp, LogicalKeyboardKey.arrowUp]) {
        await tester.sendKeyEvent(key);
      }
      expect(log, ['next', 'next', 'next', 'next', 'prev', 'prev', 'prev']);
    });

    testWidgets('tapnięcie w krawędź przewraca, w środek przełącza pasek', (tester) async {
      final log = await pumpTurner(tester);
      final size = tester.getSize(find.byType(PageTurner));
      await tester.tapAt(Offset(size.width - 10, size.height / 2));
      await tester.tapAt(Offset(10, size.height / 2));
      await tester.tapAt(Offset(size.width / 2, size.height / 2));
      expect(log, ['next', 'prev', 'center']);
    });
  });
}
