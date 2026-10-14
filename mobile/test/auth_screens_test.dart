import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:group_admin_flutter/core/services/auth_service.dart';
import 'package:group_admin_flutter/features/auth/screens/login_screen.dart';
import 'package:group_admin_flutter/features/auth/screens/register_screen.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  Widget wrap(Widget child) => ChangeNotifierProvider(
    create: (_) => AuthService(),
    child: MaterialApp(home: child),
  );

  testWidgets('logowanie nie wymaga kodu organizacji', (tester) async {
    await tester.pumpWidget(wrap(const LoginScreen()));
    await tester.pumpAndSettle();

    expect(find.widgetWithText(TextFormField, 'Adres e-mail'), findsOneWidget);
    expect(find.widgetWithText(TextFormField, 'Kod organizacji (opcjonalnie)'), findsNothing);

    await tester.tap(find.text('Mam kod organizacji'));
    await tester.pumpAndSettle();
    expect(find.widgetWithText(TextFormField, 'Kod organizacji (opcjonalnie)'), findsOneWidget);

    // Puste pole kodu nie blokuje walidacji formularza.
    await tester.enterText(find.widgetWithText(TextFormField, 'Adres e-mail'), 'muzyk@example.com');
    await tester.enterText(find.widgetWithText(TextFormField, 'Hasło'), 'Qwerty12345');
    await tester.tap(find.widgetWithText(ElevatedButton, 'Zaloguj się'));
    await tester.pump();
    expect(find.text('Wprowadź kod organizacji'), findsNothing);
  });

  testWidgets('rejestracja: kod organizacji zwinięty i opcjonalny', (tester) async {
    await tester.pumpWidget(wrap(const RegisterScreen()));
    await tester.pumpAndSettle();
    expect(find.text('Mam kod organizacji'), findsOneWidget);
    expect(find.text('Kod organizacji jest wymagany'), findsNothing);
  });
}
