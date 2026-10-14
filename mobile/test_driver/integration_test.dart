import 'dart:io';

import 'package:integration_test/integration_test_driver_extended.dart';

/// Zapisuje zrzuty z integration_test/demo_flow_test.dart do build/screenshots.
Future<void> main() => integrationDriver(
  onScreenshot: (name, bytes, [args]) async {
    final file = File('build/screenshots/$name.png');
    await file.create(recursive: true);
    await file.writeAsBytes(bytes);
    return true;
  },
);
