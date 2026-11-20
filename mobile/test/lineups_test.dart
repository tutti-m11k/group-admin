import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:group_admin_flutter/features/lineups/screens/lineups_screen.dart';
import 'package:group_admin_flutter/features/lineups/services/lineup_api.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';

Map<String, dynamic> _person(int id, String name, {bool absent = false}) =>
    {'staff_id': id, 'full_name': name, 'position_in_section': 'tutti', 'main_instrument': 'wiolonczela', 'absent': absent};

Map<String, dynamic> _detail({
  String status = 'draft',
  String? note,
  List<Map<String, dynamic>>? members,
  List<Map<String, dynamic>>? candidates,
  int sectionId = 5,
  String sectionName = 'Wiolonczele',
}) => {
  'event': {'id': 12, 'title': 'Koncert symfoniczny', 'event_date': '2026-12-04', 'start_time': '19:00'},
  'section': {
    'section_id': sectionId,
    'section_name': sectionName,
    'required_count': 3,
    'status': status,
    'note': note,
    'members': members ?? <Map<String, dynamic>>[],
    'candidates': candidates ?? [_person(1, 'Piotr Sikora'), _person(2, 'Ewa Baran', absent: true), _person(3, 'Rafał Kołodziej')],
    'can_edit': status == 'draft' || status == 'published',
    'can_submit': status == 'draft',
  },
};

LineupItem _item({String status = 'draft', String? note, int sectionId = 5, String sectionName = 'Wiolonczele', int filled = 0}) =>
    LineupItem.fromJson({
      'event_id': 12,
      'title': 'Koncert symfoniczny',
      'event_date': '2026-12-04',
      'start_time': '19:00',
      'section_id': sectionId,
      'section_name': sectionName,
      'status': status,
      'note': note,
      'required_count': 3,
      'filled': filled,
    });

class FakeLineupApi implements LineupApi {
  List<LineupItem> items;
  Map<int, Map<String, dynamic>> details;
  final List<List<int>> saved = [];
  int submits = 0;

  FakeLineupApi({required this.items, required this.details});

  @override
  Future<List<LineupItem>> mine() async => items;

  @override
  Future<LineupDetail> section(int eventId, int sectionId) async => LineupDetail.fromJson(details[sectionId]!);

  @override
  Future<LineupDetail> saveMembers(int eventId, int sectionId, List<int> staffIds) async {
    saved.add(staffIds);
    final everyone = [
      ...(details[sectionId]!['section']['members'] as List),
      ...(details[sectionId]!['section']['candidates'] as List),
    ].cast<Map<String, dynamic>>();
    details[sectionId] = _detail(
      members: [for (final id in staffIds) everyone.firstWhere((person) => person['staff_id'] == id)],
      candidates: everyone.where((person) => !staffIds.contains(person['staff_id'])).toList(),
    );
    return LineupDetail.fromJson(details[sectionId]!);
  }

  @override
  Future<LineupDetail> submit(int eventId, int sectionId) async {
    submits++;
    final current = details[sectionId]!;
    details[sectionId] = _detail(
      status: 'submitted',
      members: (current['section']['members'] as List).cast<Map<String, dynamic>>(),
      candidates: (current['section']['candidates'] as List).cast<Map<String, dynamic>>(),
    );
    return LineupDetail.fromJson(details[sectionId]!);
  }
}

void main() {
  setUpAll(() async {
    Intl.defaultLocale = 'pl';
    await initializeDateFormatting('pl');
  });

  Future<void> pump(WidgetTester tester, Widget child) async {
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
    await tester.pumpAndSettle();
  }

  testWidgets('lista dzieli składy na do zgłoszenia i pozostałe', (tester) async {
    final api = FakeLineupApi(
      items: [
        _item(note: 'Zamień drugi pulpit', filled: 1),
        _item(status: 'published', sectionId: 6, sectionName: 'Kontrabasy', filled: 3),
      ],
      details: {},
    );
    await pump(tester, LineupsScreen(api: api));

    expect(find.text('Do zgłoszenia'), findsOneWidget);
    expect(find.text('Zgłoszone i opublikowane'), findsOneWidget);
    expect(find.text('Do poprawy'), findsOneWidget);
    expect(find.text('brakuje 2'), findsOneWidget);
    expect(find.text('Opublikowany'), findsOneWidget);
  });

  testWidgets('pusta lista tłumaczy, kiedy pojawią się składy', (tester) async {
    await pump(tester, LineupsScreen(api: FakeLineupApi(items: [], details: {})));
    expect(find.text('Brak składów do zgłoszenia'), findsOneWidget);
  });

  testWidgets('kierownik zaznacza osoby, widzi nieobecność i zgłasza skład', (tester) async {
    final api = FakeLineupApi(items: [_item()], details: {5: _detail()});
    await tester.pumpWidget(MaterialApp(home: LineupEventScreen(eventId: 12, sectionId: 5, api: api)));
    await tester.pumpAndSettle();

    expect(find.text('brakuje 3'), findsOneWidget);
    expect(find.text('Zgłoś skład'), findsOneWidget);

    await tester.tap(find.text('Piotr Sikora'));
    await tester.tap(find.text('Ewa Baran'));
    await tester.pumpAndSettle();
    expect(find.text('2 z 3'), findsOneWidget);
    expect(find.textContaining('zgłoszoną nieobecność'), findsOneWidget);

    await tester.tap(find.text('Zgłoś skład'));
    await tester.pumpAndSettle();
    expect(api.saved, [
      [1, 2],
    ]);
    expect(api.submits, 1);
    expect(find.text('Zgłoszony'), findsOneWidget);
    expect(find.text('Skład czeka na decyzję inspektora.'), findsOneWidget);
    expect(find.text('Zgłoś skład'), findsNothing);
  });

  testWidgets('link bez sekcji pozwala wybrać sekcję wydarzenia', (tester) async {
    final api = FakeLineupApi(
      items: [_item(), _item(sectionId: 6, sectionName: 'Kontrabasy')],
      details: {5: _detail(), 6: _detail(sectionId: 6, sectionName: 'Kontrabasy', note: 'Brak lidera', candidates: [_person(9, 'Jan Kos')])},
    );
    await tester.pumpWidget(MaterialApp(home: LineupEventScreen(eventId: 12, api: api)));
    await tester.pumpAndSettle();
    expect(find.text('Piotr Sikora'), findsOneWidget);

    await tester.tap(find.widgetWithText(ChoiceChip, 'Kontrabasy'));
    await tester.pumpAndSettle();
    expect(find.text('Jan Kos'), findsOneWidget);
    expect(find.text('Do poprawy: Brak lidera'), findsOneWidget);
  });

  testWidgets('link do wydarzenia bez mojego składu', (tester) async {
    await tester.pumpWidget(MaterialApp(home: LineupEventScreen(eventId: 99, api: FakeLineupApi(items: [], details: {}))));
    await tester.pumpAndSettle();
    expect(find.text('Brak składu do zgłoszenia'), findsOneWidget);
  });
}
