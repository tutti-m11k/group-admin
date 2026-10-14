import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:group_admin_flutter/core/config/app_config.dart';
import 'package:group_admin_flutter/core/services/auth_service.dart';
import 'package:group_admin_flutter/features/onboarding/screens/onboarding_screen.dart';
import 'package:group_admin_flutter/features/workforce/services/workforce_service.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets('onboarding wymaga instrumentu i miasta, można go pominąć', (tester) async {
    SharedPreferences.setMockInitialValues({AppConfig.keyOnboardingPending: true});
    tester.view.physicalSize = const Size(800, 2000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final auth = AuthService();
    final router = GoRouter(
      initialLocation: '/onboarding',
      routes: [
        GoRoute(path: '/onboarding', builder: (_, _) => const OnboardingScreen()),
        GoRoute(path: '/dashboard', builder: (_, _) => const Text('DASHBOARD')),
      ],
    );
    await tester.pumpWidget(
      MultiProvider(
        providers: [
          ChangeNotifierProvider.value(value: auth),
          ChangeNotifierProvider(create: (_) => WorkforceService()),
        ],
        child: MaterialApp.router(routerConfig: router),
      ),
    );
    await tester.pumpAndSettle();
    expect(auth.onboardingPending, isTrue);

    await tester.tap(find.text('Zapisz i przejdź dalej'));
    await tester.pumpAndSettle();
    expect(find.text('Podaj co najmniej jeden instrument lub specjalizację'), findsOneWidget);
    expect(find.text('Podaj miasto'), findsOneWidget);
    expect(find.text('Publiczny'), findsOneWidget);

    await tester.tap(find.text('Pomiń na razie'));
    await tester.pumpAndSettle();
    expect(find.text('DASHBOARD'), findsOneWidget);
    expect(auth.onboardingPending, isFalse);
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getBool(AppConfig.keyOnboardingPending), isNull);
  });
}
