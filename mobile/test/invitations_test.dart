import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';
import 'package:group_admin_flutter/core/network/api_client.dart';
import 'package:group_admin_flutter/core/services/deep_links.dart';
import 'package:group_admin_flutter/features/invitations/models/invitation_model.dart';
import 'package:group_admin_flutter/features/invitations/screens/invitations_screen.dart';
import 'package:group_admin_flutter/features/invitations/services/invitation_service.dart';
import 'package:group_admin_flutter/features/workforce/services/workforce_service.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'fakes/fake_invitation_api.dart';

void main() {
  setUpAll(() async {
    Intl.defaultLocale = 'pl';
    await initializeDateFormatting('pl');
  });

  group('InvitationModel', () {
    test('parsuje InvitationOut z kontraktu A', () {
      final model = InvitationModel.fromJson(invitationJson(id: 7));
      expect(model.id, 7);
      expect(model.organization.name, 'Filharmonia Testowa');
      expect(model.organization.city, 'Wrocław');
      expect(model.role, 'member');
      expect(model.isPending, isTrue);
    });

    test('przeterminowane zaproszenie nie jest aktywne', () {
      final model = InvitationModel.fromJson(
        invitationJson(expiresAt: DateTime.now().subtract(const Duration(minutes: 1))),
      );
      expect(model.isPending, isFalse);
      expect(model.isExpired, isTrue);
    });

    test('dopuszcza brak miasta, wiadomości i terminu', () {
      final json = invitationJson(city: null, message: null)..['expires_at'] = null;
      final model = InvitationModel.fromJson(json);
      expect(model.organization.city, isNull);
      expect(model.expiresAt, isNull);
      expect(model.isPending, isTrue);
    });
  });

  group('InvitationService', () {
    test('ładuje, przyjmuje i odrzuca zaproszenia', () async {
      final api = FakeInvitationApi(initial: [invitationJson(id: 1), invitationJson(id: 2, name: 'Opera Nova')]);
      final service = InvitationService(api: api);
      await service.load();
      expect(service.pendingCount, 2);

      await service.accept(1);
      expect(service.pendingCount, 1);
      expect(service.invitations.firstWhere((item) => item.id == 1).status, 'accepted');

      await service.decline(2);
      expect(service.pendingCount, 0);
      expect(api.calls, ['list', 'accept:1', 'decline:2']);
    });

    test('redeem dodaje zaproszenie z linku do listy', () async {
      final api = FakeInvitationApi(initial: [invitationJson(id: 5)])..tokens['tok-5'] = 5;
      final service = InvitationService(api: api);
      final invitation = await service.redeem('tok-5');
      expect(invitation.id, 5);
      expect(service.pendingCount, 1);
      await expectLater(service.redeem('zly'), throwsA(isA<ApiException>()));
    });

    test('błąd listy trafia do error, nie wywraca serwisu', () async {
      final service = InvitationService(api: _FailingApi());
      await service.load();
      expect(service.error, isNotNull);
      expect(service.loading, isFalse);
    });
  });

  group('inviteTokenFromUri', () {
    test('rozpoznaje schemat aplikacji i fallback https', () {
      expect(inviteTokenFromUri(Uri.parse('groupadmin://invite/abc123')), 'abc123');
      expect(inviteTokenFromUri(Uri.parse('https://app.groupadmin.pl/invite/abc123')), 'abc123');
      expect(inviteTokenFromUri(Uri.parse('https://groupadmin.pl/zaproszenie/abc123')), 'abc123');
    });

    test('ignoruje inne linki', () {
      expect(inviteTokenFromUri(Uri.parse('groupadmin://contract/abc')), isNull);
      expect(inviteTokenFromUri(Uri.parse('groupadmin://invite/')), isNull);
      expect(inviteTokenFromUri(Uri.parse('https://app.groupadmin.pl/invite/a/b')), isNull);
      expect(inviteTokenFromUri(Uri.parse('mailto:x@y.pl')), isNull);
    });
  });

  group('ekrany zaproszeń', () {
    setUp(() => SharedPreferences.setMockInitialValues({}));

    Widget wrap(InvitationService service, Widget child) => MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: service),
        ChangeNotifierProvider(create: (_) => WorkforceService()),
      ],
      child: MaterialApp(home: child),
    );

    testWidgets('lista: przyjęcie zaproszenia', (tester) async {
      final api = FakeInvitationApi(initial: [invitationJson(id: 1)]);
      final service = InvitationService(api: api);
      await tester.pumpWidget(wrap(service, const InvitationsScreen()));
      await tester.pumpAndSettle();

      expect(find.text('Filharmonia Testowa'), findsOneWidget);
      expect(find.text('„Zapraszamy do sekcji smyczkowej”'), findsOneWidget);
      await tester.tap(find.text('Przyjmij'));
      await tester.pumpAndSettle();

      expect(api.calls, contains('accept:1'));
      expect(find.text('Brak zaproszeń'), findsOneWidget);
    });

    testWidgets('lista: odrzucenie wymaga potwierdzenia', (tester) async {
      final api = FakeInvitationApi(initial: [invitationJson(id: 3)]);
      final service = InvitationService(api: api);
      await tester.pumpWidget(wrap(service, const InvitationsScreen()));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Odrzuć'));
      await tester.pumpAndSettle();
      expect(find.text('Odrzucić zaproszenie?'), findsOneWidget);
      await tester.tap(find.widgetWithText(FilledButton, 'Odrzuć'));
      await tester.pumpAndSettle();
      expect(api.calls, contains('decline:3'));
    });

    testWidgets('link: redeem pokazuje zaproszenie do przyjęcia', (tester) async {
      final api = FakeInvitationApi(initial: [invitationJson(id: 9, name: 'Teatr Muzyczny')])..tokens['t9'] = 9;
      final service = InvitationService(api: api);
      await tester.pumpWidget(wrap(service, const InvitationLinkScreen(token: 't9')));
      await tester.pumpAndSettle();

      expect(api.calls, ['redeem:t9']);
      expect(find.text('Teatr Muzyczny'), findsOneWidget);
      await tester.tap(find.text('Przyjmij'));
      await tester.pumpAndSettle();
      expect(find.text('Przyjęte'), findsOneWidget);
      expect(find.text('Gotowe'), findsOneWidget);
    });

    testWidgets('link: nieważny token pokazuje komunikat', (tester) async {
      final service = InvitationService(api: FakeInvitationApi());
      await tester.pumpWidget(wrap(service, const InvitationLinkScreen(token: 'zly')));
      await tester.pumpAndSettle();
      expect(find.text('Nie można otworzyć zaproszenia'), findsOneWidget);
    });

    testWidgets('link: zniekształcony token (422) daje przyjazny komunikat', (tester) async {
      final service = InvitationService(api: _MalformedTokenApi());
      await tester.pumpWidget(wrap(service, const InvitationLinkScreen(token: 'krotki')));
      await tester.pumpAndSettle();
      expect(find.textContaining('Ten link zaproszenia jest nieprawidłowy'), findsOneWidget);
    });

    testWidgets('baner pokazuje liczbę zaproszeń', (tester) async {
      await tester.pumpWidget(MaterialApp(home: Scaffold(body: InvitationsBanner(count: 2))));
      expect(find.text('Zaproszenia do organizacji: 2'), findsOneWidget);
    });
  });
}

class _FailingApi extends FakeInvitationApi {
  @override
  Future<List<InvitationModel>> listPending() async => throw ApiException(500, 'awaria');
}

class _MalformedTokenApi extends FakeInvitationApi {
  @override
  Future<InvitationModel> redeem(String token) async => throw ApiException(422, validationErrorMessage);
}
