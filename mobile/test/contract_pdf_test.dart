import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:group_admin_flutter/core/network/api_client.dart';
import 'package:group_admin_flutter/features/sheet_music/screens/sheet_reader_screen.dart';
import 'package:group_admin_flutter/features/sheet_music/services/sheet_music_repository.dart';
import 'package:group_admin_flutter/features/workforce/models/workforce_models.dart';
import 'package:group_admin_flutter/features/workforce/services/contract_pdf.dart';
import 'package:group_admin_flutter/features/workforce/widgets/contract_pdf_button.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

ContractModel contract(String status) => ContractModel(id: 7, status: status, version: 2, content: 'UMOWA', termsHash: 'a' * 64);

void main() {
  late Directory dir;
  final pdf = utf8.encode('%PDF-1.4 umowa');

  setUp(() async => dir = await Directory.systemTemp.createTemp('contract_pdf_test'));
  tearDown(() async {
    if (await dir.exists()) await dir.delete(recursive: true);
  });

  ContractPdfDownloader downloader(MockClient client) => ContractPdfDownloader(
    client: client,
    directory: () async => dir,
    headers: () async => {'Authorization': 'Bearer t'},
    baseUrl: () => 'http://api.test',
  );

  group('ContractPdfDownloader', () {
    test('pobiera PDF do pliku tymczasowego, discard go usuwa', () async {
      late http.Request seen;
      final file = await downloader(MockClient((request) async {
        seen = request;
        return http.Response.bytes(pdf, 200, headers: {'content-type': 'application/pdf'});
      })).download(7);

      expect(seen.url.toString(), 'http://api.test/users/workforce/contracts/7/download');
      expect(seen.headers['Authorization'], 'Bearer t');
      expect(await file.readAsBytes(), pdf);
      expect(file.parent.path, dir.path);

      await ContractPdfDownloader.discard(file);
      expect(await file.exists(), isFalse);
    });

    test('kolejne pobranie sprząta pozostawione pliki umów', () async {
      final leftover = await File('${dir.path}/contract_7_1.pdf').writeAsBytes(pdf);
      final other = await File('${dir.path}/nuty.pdf').writeAsBytes(pdf);
      await downloader(MockClient((_) async => http.Response.bytes(pdf, 200))).download(7);
      expect(await leftover.exists(), isFalse);
      expect(await other.exists(), isTrue);
    });

    test('błąd HTTP i odpowiedź inna niż PDF nie zapisują pliku', () async {
      await expectLater(
        downloader(MockClient((_) async => http.Response('{"detail":"Nie znaleziono"}', 404))).download(7),
        throwsA(isA<ApiException>().having((e) => e.statusCode, 'statusCode', 404)),
      );
      await expectLater(
        downloader(MockClient((_) async => http.Response('<html>', 200))).download(7),
        throwsA(isA<ApiException>()),
      );
      expect(dir.listSync(), isEmpty);
    });
  });

  group('ContractPdfButton', () {
    Future<void> pump(WidgetTester tester, ContractModel value, {void Function(BuildContext, Widget)? onOpen}) =>
        tester.pumpWidget(MaterialApp(home: Scaffold(body: ContractPdfButton(contract: value, onOpen: onOpen))));

    testWidgets('widoczny dla umowy wysłanej i zaakceptowanej, nie dla szkicu', (tester) async {
      await pump(tester, contract('draft'));
      expect(find.text('Pokaż PDF'), findsNothing);
      await pump(tester, contract('sent'));
      expect(find.text('Pokaż PDF'), findsOneWidget);
      await pump(tester, contract('accepted'));
      expect(find.text('Pokaż PDF'), findsOneWidget);
    });

    testWidgets('otwiera czytnik PDF bez blokady ekranu i kasuje plik po zamknięciu', (tester) async {
      Widget? opened;
      await pump(tester, contract('accepted'), onOpen: (_, reader) => opened = reader);
      await tester.tap(find.text('Pokaż PDF'));

      final reader = opened! as SheetReaderScreen;
      expect(reader.title, 'Umowa · wersja 2');
      expect(reader.keepAwake, isFalse);

      final temp = File('${dir.path}/contract_7_x.pdf');
      await tester.runAsync(() async {
        await temp.writeAsBytes(pdf);
        await reader.onClose!(SheetFile(temp));
      });
      expect(temp.existsSync(), isFalse);
    });
  });
}
