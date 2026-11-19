import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:group_admin_flutter/core/network/api_client.dart';
import 'package:group_admin_flutter/core/services/auth_service.dart';
import 'package:group_admin_flutter/core/services/deep_links.dart';
import 'package:group_admin_flutter/core/services/institution_service.dart';
import 'package:group_admin_flutter/core/services/push_service.dart';
import 'package:group_admin_flutter/core/services/theme_provider.dart';
import 'package:group_admin_flutter/features/dashboard/screens/dashboard_screen.dart';
import 'package:group_admin_flutter/features/invitations/services/invitation_service.dart';
import 'package:group_admin_flutter/features/workforce/services/workforce_service.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'fakes/fake_invitation_api.dart';

/// Odpowiedź `UserMeOut` z `GET /users/institution/me`.
Map<String, dynamic> meJson({List<String> roles = const ['musician'], String? section = 'Wiolonczele'}) => {
  'institution': {'id': 3, 'name': 'Filharmonia Demo', 'city': 'Jelenia Góra', 'institution_code': 'FILH'},
  'staff': {
    'staff_id': 41,
    'user_id': 7,
    'admin_id': null,
    'first_name': 'Anna',
    'last_name': 'Wiśniewska',
    'full_name': 'Anna Wiśniewska',
    'email': 'anna@example.com',
    'phone': null,
    'job_type': 'musician',
    'section_id': section == null ? null : 5,
    'section_name': section,
    'position_in_section': 'tutti',
    'main_instrument': 'wiolonczela',
    'extra_instruments': <String>[],
    'employment_type': 'employment',
    'status': 'active',
    'photo_url': null,
    'roles': roles,
  },
  'roles': roles,
};

class FakeInstitutionApi implements InstitutionApi {
  Map<String, dynamic>? response;
  Object? failure;
  int calls = 0;

  FakeInstitutionApi({this.response, this.failure});

  @override
  Future<Map<String, dynamic>?> me() async {
    calls++;
    if (failure != null) throw failure!;
    return response;
  }
}

void main() {
  setUpAll(() async {
    Intl.defaultLocale = 'pl';
    await initializeDateFormatting('pl');
  });

  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('InstitutionMe', () {
    test('parsuje UserMeOut i rozpoznaje role obsadzające składy', () {
      final musician = InstitutionMe.fromJson(meJson());
      expect(musician.institutionName, 'Filharmonia Demo');
      expect(musician.staffId, 41);
      expect(musician.sectionName, 'Wiolonczele');
      expect(musician.seesLineups, isFalse);
      expect(musician.roleNames, ['Muzyk']);

      for (final role in lineupRoles) {
        expect(InstitutionMe.fromJson(meJson(roles: [role])).seesLineups, isTrue, reason: role);
      }
      expect(InstitutionMe.fromJson(meJson(roles: ['hr', 'librarian'])).seesLineups, isFalse);
      expect(InstitutionMe.fromJson(meJson(section: null)).sectionId, isNull);
    });
  });

  group('InstitutionService', () {
    test('404 oznacza freelancera, kartoteka oznacza pracownika', () async {
      final freelancer = InstitutionService(api: FakeInstitutionApi());
      await freelancer.load();
      expect((freelancer.resolved, freelancer.isStaff), (true, false));

      final staff = InstitutionService(api: FakeInstitutionApi(response: meJson()));
      await staff.load();
      expect((staff.resolved, staff.isStaff), (true, true));
      expect(staff.me!.fullName, 'Anna Wiśniewska');
    });

    test('bez sieci zostaje przy ostatniej odpowiedzi', () async {
      await InstitutionService(api: FakeInstitutionApi(response: meJson())).load();

      final offline = InstitutionService(api: FakeInstitutionApi(failure: ApiException(503, 'brak sieci')));
      await offline.load();
      expect(offline.isStaff, isTrue);
      expect(offline.error, isNotNull);
      expect(offline.loading, isFalse);
    });

    test('pierwsze uruchomienie bez sieci daje zakładki freelancera', () async {
      final service = InstitutionService(api: FakeInstitutionApi(failure: ApiException(500, 'awaria')));
      await service.load();
      expect((service.resolved, service.isStaff), (true, false));
    });

    test('wylogowanie czyści kartotekę i pamięć podręczną', () async {
      final service = InstitutionService(api: FakeInstitutionApi(response: meJson()));
      await service.load();
      await service.clear();
      expect((service.resolved, service.isStaff), (false, false));

      final offline = InstitutionService(api: FakeInstitutionApi(failure: ApiException(503, 'brak sieci')));
      await offline.load();
      expect(offline.isStaff, isFalse);
    });
  });

  group('linki z powiadomień', () {
    test('groupadmin://schedule|lineups|chat prowadzą do zakładki albo szczegółów', () {
      expect(appPathFromUri(Uri.parse('groupadmin://schedule')), '/dashboard?tab=schedule');
      expect(appPathFromUri(Uri.parse('groupadmin://schedule/12')), '/dashboard/schedule/12');
      expect(appPathFromUri(Uri.parse('groupadmin://lineups/7')), '/dashboard/lineups/7');
      expect(appPathFromUri(Uri.parse('groupadmin://chat/3')), '/dashboard/chat/3');
      expect(routerPathFromUri(Uri.parse('groupadmin://invite/abc')), '/invite/abc');
    });

    test('ignoruje nieznane i zniekształcone linki', () {
      for (final link in [
        'groupadmin://contract/5',
        'groupadmin://schedule/abc',
        'groupadmin://schedule/0',
        'groupadmin://chat/1/2',
        'https://app.groupadmin.pl/schedule/1',
        '/contracts/5',
      ]) {
        expect(appPathFromUri(Uri.parse(link)), isNull, reason: link);
      }
    });

    test('push o zmianie odświeża grafik, wiadomość odświeża czat', () {
      expect(const PushMessage(kind: 'event_changed').refreshesSchedule, isTrue);
      expect(const PushMessage(kind: 'season_published', link: 'groupadmin://schedule').refreshesSchedule, isTrue);
      expect(const PushMessage(kind: 'chat_message', link: 'groupadmin://chat/3').refreshesChat, isTrue);
      expect(const PushMessage(kind: 'contract', link: '/contracts/5').refreshesSchedule, isFalse);
    });
  });

  group('zakładki pulpitu', () {
    Future<void> pumpDashboard(WidgetTester tester, FakeInstitutionApi api, {String? tab}) async {
      await tester.pumpWidget(
        MultiProvider(
          providers: [
            ChangeNotifierProvider(create: (_) => AuthService()),
            ChangeNotifierProvider(create: (_) => ThemeProvider()),
            ChangeNotifierProvider(create: (_) => WorkforceService()),
            ChangeNotifierProvider(create: (_) => InvitationService(api: FakeInvitationApi())),
            ChangeNotifierProvider(create: (_) => InstitutionService(api: api)),
          ],
          child: MaterialApp(home: DashboardScreen(initialTab: tab)),
        ),
      );
      await tester.pumpAndSettle();
    }

    Finder navLabel(String label) => find.descendant(of: find.byType(NavigationBar), matching: find.text(label));
    Finder appBarTitle(String title) => find.descendant(of: find.byType(AppBar), matching: find.text(title));

    testWidgets('awaria instytucji zostawia widok zapasowy i prośbę o ponowienie', (tester) async {
      await pumpDashboard(tester, FakeInstitutionApi(failure: ApiException(503, 'brak sieci')));
      expect(find.text('Nie udało się wczytać instytucji. Poniżej jest widok zapasowy.'), findsOneWidget);
      expect(find.text('Spróbuj ponownie'), findsOneWidget);
      for (final label in ['Dziś', 'Angaże', 'Dostępność', 'Profil']) {
        expect(navLabel(label), findsOneWidget, reason: label);
      }
    });

    testWidgets('freelancer ma dotychczasowe zakładki', (tester) async {
      await pumpDashboard(tester, FakeInstitutionApi());
      for (final label in ['Dziś', 'Angaże', 'Dostępność', 'Profil']) {
        expect(navLabel(label), findsOneWidget, reason: label);
      }
      expect(navLabel('Grafik'), findsNothing);
    });

    testWidgets('muzyk ma Grafik, Czat, Nieobecności i Więcej bez Składów', (tester) async {
      await pumpDashboard(tester, FakeInstitutionApi(response: meJson()));
      for (final label in ['Grafik', 'Czat', 'Nieobecności', 'Więcej']) {
        expect(navLabel(label), findsOneWidget, reason: label);
      }
      expect(navLabel('Składy'), findsNothing);
      expect(navLabel('Angaże'), findsNothing);
      expect(appBarTitle('Grafik'), findsOneWidget);

      await tester.tap(navLabel('Więcej'));
      await tester.pumpAndSettle();
      expect(find.text('Anna Wiśniewska'), findsOneWidget);
      expect(find.text('Filharmonia Demo · Wiolonczele'), findsOneWidget);
      expect(find.text('Kontakty'), findsOneWidget);
      expect(find.text('Angaże'), findsNothing);
    });

    testWidgets('kierownik sekcji widzi Składy', (tester) async {
      await pumpDashboard(tester, FakeInstitutionApi(response: meJson(roles: ['musician', 'section_leader'])));
      expect(navLabel('Składy'), findsOneWidget);
    });

    testWidgets('link z zakładką otwiera ją od razu', (tester) async {
      await pumpDashboard(tester, FakeInstitutionApi(response: meJson()), tab: 'chat');
      expect(appBarTitle('Czat'), findsOneWidget);
    });

    testWidgets('zakładka niedostępna dla roli otwiera Grafik', (tester) async {
      await pumpDashboard(tester, FakeInstitutionApi(response: meJson()), tab: 'lineups');
      expect(appBarTitle('Grafik'), findsOneWidget);
    });
  });
}
