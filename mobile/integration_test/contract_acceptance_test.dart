// Akceptacja umowy wygenerowanej z szablonu organizacji. Zmienia dane demo,
// więc uruchamiaj WYŁĄCZNIE na własnej instancji API z seedem scenariuszy:
//   python tool/e2e_prepare_contract.py --api http://localhost:8150
//   flutter drive --driver=test_driver/integration_test.dart \
//     --target=integration_test/contract_acceptance_test.dart \
//     --dart-define=API_BASE_URL=http://localhost:8150 -d <symulator>
//   python tool/e2e_prepare_contract.py --api http://localhost:8150 --verify
// Opcjonalnie --dart-define=SHOT_DIR=/ścieżka zapisuje zrzuty widoku Fluttera.
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'package:group_admin_flutter/main.dart' as app;

const _shotDir = String.fromEnvironment('SHOT_DIR');

Future<void> pumpUntil(WidgetTester tester, Finder finder, {Duration timeout = const Duration(seconds: 20)}) async {
  final end = DateTime.now().add(timeout);
  while (DateTime.now().isBefore(end)) {
    await tester.pump(const Duration(milliseconds: 250));
    if (finder.evaluate().isNotEmpty) return;
  }
  throw TestFailure('Nie znaleziono: $finder');
}

Future<void> settle(WidgetTester tester) async {
  for (var i = 0; i < 12; i++) {
    await tester.pump(const Duration(milliseconds: 150));
  }
}

/// Zrzut warstwy Fluttera (binding.takeScreenshot na iOS zwraca puste obrazy).
Future<void> shot(WidgetTester tester, String name) async {
  if (_shotDir.isEmpty) return;
  await tester.pump();
  final view = tester.binding.renderViews.first;
  await tester.runAsync(() async {
    final image = await (view.debugLayer! as OffsetLayer).toImage(Offset.zero & tester.view.physicalSize, pixelRatio: 0.5);
    final data = await image.toByteData(format: ui.ImageByteFormat.png);
    await File('$_shotDir/$name.png').writeAsBytes(data!.buffer.asUint8List());
  });
}

Finder _sheetScrollable() =>
    find.descendant(of: find.byType(BottomSheet), matching: find.byType(Scrollable)).first;

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('wykonawca akceptuje umowę z szablonu organizacji', (tester) async {
    app.main();
    await pumpUntil(tester, find.byType(Scaffold));
    await settle(tester);

    if (find.text('Zaloguj się').evaluate().isNotEmpty) {
      await tester.enterText(find.widgetWithText(TextFormField, 'Adres e-mail'), 'demo.user@groupadmin.pl');
      await tester.enterText(find.widgetWithText(TextFormField, 'Hasło'), 'demo-user-change-me');
      FocusManager.instance.primaryFocus?.unfocus();
      await settle(tester);
      final loginButton = find.widgetWithText(ElevatedButton, 'Zaloguj się');
      await tester.ensureVisible(loginButton);
      await settle(tester);
      await tester.tap(loginButton);
    }

    await pumpUntil(tester, find.text('NAJBLIŻSZY KONCERT'));
    await settle(tester);
    final sign = find.text('Podpisz').first;
    await tester.ensureVisible(sign);
    await settle(tester);
    await tester.tap(sign);

    // Umowa z szablonu (wersja 2) — długi tekst z tytułem, paragrafami i numeracją.
    await pumpUntil(tester, find.text('Umowa · wersja 2'));
    await settle(tester);
    expect(find.text('UMOWA O DZIEŁO'), findsOneWidget);
    await shot(tester, 'c01_umowa_poczatek');

    await tester.scrollUntilVisible(find.text('§ 2. Wynagrodzenie'), 200, scrollable: _sheetScrollable());
    await settle(tester);
    await shot(tester, 'c02_umowa_paragrafy');

    final acceptButton = find.text('Akceptuję umowę');
    await tester.scrollUntilVisible(acceptButton, 200, scrollable: _sheetScrollable());
    await settle(tester);
    expect(find.text('§ 4. Postanowienia końcowe'), findsOneWidget);

    await tester.enterText(find.widgetWithText(TextField, 'Imię i nazwisko akceptującego'), 'Anna Kowalska');
    FocusManager.instance.primaryFocus?.unfocus();
    await settle(tester);
    await tester.tap(find.byType(CheckboxListTile));
    await settle(tester);
    await tester.ensureVisible(acceptButton);
    await settle(tester);
    await shot(tester, 'c03_przed_akceptacja');
    await tester.tap(acceptButton);

    await pumpUntil(tester, find.text('Umowa zaakceptowana i zapisana w historii.'));
    await settle(tester);

    // Po akceptacji karta koncertu pokazuje „Umowa” zamiast „Podpisz”, a umowa ma status zaakceptowanej.
    final contractButton = find.widgetWithText(OutlinedButton, 'Umowa').first;
    await pumpUntil(tester, contractButton);
    await tester.ensureVisible(contractButton);
    await settle(tester);
    await tester.tap(contractButton);
    await pumpUntil(tester, find.text('Zaakceptowana'));
    await settle(tester);
    await tester.scrollUntilVisible(find.textContaining('Zaakceptowano'), 200, scrollable: _sheetScrollable());
    await settle(tester);
    expect(find.textContaining('Zaakceptowano'), findsOneWidget);
    expect(find.text('Akceptuję umowę'), findsNothing);
    await shot(tester, 'c04_po_akceptacji');
  });
}
