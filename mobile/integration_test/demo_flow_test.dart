// Przejście przez aplikację kontem demo (wymaga działającego API z seedem
// scenariuszy). Uruchomienie ze zrzutami ekranów:
//   flutter drive --driver=test_driver/integration_test.dart \
//     --target=integration_test/demo_flow_test.dart \
//     --dart-define=API_BASE_URL=http://localhost:8100 -d <symulator>
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'package:group_admin_flutter/main.dart' as app;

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

void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('wykonawca demo: logowanie, Dziś, angaże, dostępność, profil', (tester) async {
    app.main();
    await pumpUntil(tester, find.byType(Scaffold));
    await settle(tester);

    if (find.text('Zaloguj się').evaluate().isNotEmpty) {
      await binding.takeScreenshot('01_logowanie');
      await tester.enterText(find.widgetWithText(TextFormField, 'Adres e-mail'), 'demo.user@groupadmin.pl');
      await tester.enterText(find.widgetWithText(TextFormField, 'Hasło'), 'demo-user-change-me');
      // Kod organizacji jest opcjonalny i domyślnie zwinięty; demo loguje się z kodem.
      await tester.tap(find.text('Mam kod organizacji'));
      await settle(tester);
      await tester.enterText(find.widgetWithText(TextFormField, 'Kod organizacji (opcjonalnie)'), 'DEMO-001');
      // Klawiatura i rozwinięte pole kodu przesuwają układ — chowamy ją przed tapnięciem.
      FocusManager.instance.primaryFocus?.unfocus();
      await settle(tester);
      final loginButton = find.widgetWithText(ElevatedButton, 'Zaloguj się');
      await tester.ensureVisible(loginButton);
      await settle(tester);
      await tester.tap(loginButton);
    }

    await pumpUntil(tester, find.textContaining('Dzień dobry'));
    await pumpUntil(tester, find.text('NAJBLIŻSZY KONCERT'));
    await settle(tester);
    await binding.takeScreenshot('02_dzis');

    await tester.drag(find.byType(ListView).first, const Offset(0, -700));
    await settle(tester);
    await binding.takeScreenshot('03_dzis_przewiniety');

    await tester.tap(find.text('Angaże').last);
    await settle(tester);
    expect(find.text('Potwierdzam'), findsWidgets);
    await binding.takeScreenshot('04_angaze_do_decyzji');

    await tester.tap(find.textContaining('Nadchodzące'));
    await settle(tester);
    await binding.takeScreenshot('05_angaze_nadchodzace');

    await tester.tap(find.text('Dostępność').last);
    await settle(tester);
    await binding.takeScreenshot('06_dostepnosc');

    await tester.tap(find.text('Profil').last);
    await settle(tester);
    await binding.takeScreenshot('07_profil');

    await tester.tap(find.text('Wizytówka zawodowa'));
    await settle(tester);
    await binding.takeScreenshot('08_wizytowka');
    await tester.tap(find.byType(BackButton));
    await settle(tester);

    await tester.tap(find.byTooltip('Powiadomienia'));
    await pumpUntil(tester, find.text('Powiadomienia'));
    await settle(tester);
    await binding.takeScreenshot('09_powiadomienia');
    await tester.tap(find.byType(BackButton));
    await settle(tester);

    await tester.tap(find.text('Dziś'));
    await settle(tester);
    final sign = find.text('Podpisz').first;
    await tester.ensureVisible(sign);
    await settle(tester);
    await tester.tap(sign);
    await pumpUntil(tester, find.textContaining('Umowa · wersja'));
    await settle(tester);
    await binding.takeScreenshot('10_umowa');
  });
}
