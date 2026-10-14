import 'package:flutter_test/flutter_test.dart';
import 'package:group_admin_flutter/main.dart';

void main() {
  testWidgets('App smoke test', (WidgetTester tester) async {
    await tester.pumpWidget(const GroupAdminApp());
    expect(find.byType(GroupAdminApp), findsOneWidget);
  });
}
