import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:group_admin_flutter/features/workforce/widgets/contract_text.dart';

const _content = '''UMOWA O DZIEŁO

zawarta w dniu 14.10.2026 pomiędzy:

- forma rozliczenia: działalność gospodarcza
- adres: ul. Muzyczna 1, 50-001 Wrocław

§ 1. Przedmiot umowy

1. Wykonawca zobowiązuje się wykonać dzieło.
2. Wykonawca wykona dzieło osobiście.''';

void main() {
  testWidgets('umowa z szablonu: tytuł, paragrafy, punktory i numeracja', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: Scaffold(body: SingleChildScrollView(child: ContractText(_content)))));

    Text text(String value) => tester.widget<Text>(find.text(value));
    expect(text('UMOWA O DZIEŁO').style!.fontWeight, FontWeight.w800);
    expect(text('§ 1. Przedmiot umowy').style!.fontWeight, FontWeight.w800);
    expect(text('zawarta w dniu 14.10.2026 pomiędzy:').style!.fontWeight, isNot(FontWeight.w800));
    // Znacznik listy i numer są osobno, treść ma wcięcie (hanging indent).
    expect(find.text('•'), findsNWidgets(2));
    expect(find.text('adres: ul. Muzyczna 1, 50-001 Wrocław'), findsOneWidget);
    expect(find.text('1.'), findsOneWidget);
    expect(find.text('Wykonawca zobowiązuje się wykonać dzieło.'), findsOneWidget);
    expect(find.byType(SelectionArea), findsOneWidget);
  });
}
