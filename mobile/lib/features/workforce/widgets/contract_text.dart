import 'package:flutter/material.dart';

import '../../../core/theme/app_theme.dart';

/// Czytelny podgląd tekstowej umowy (Contract.content): pierwsza linia
/// wersalikami to tytuł, „§ …” to nagłówki, „- ” punktory, „1. ” numeracja
/// z wcięciem. Tekst pozostaje zaznaczalny.
class ContractText extends StatelessWidget {
  final String content;

  const ContractText(this.content, {super.key});

  static final _numbered = RegExp(r'^(\d+[.)])\s+(.*)$');

  static bool _isTitle(String line) =>
      line.length > 3 && line == line.toUpperCase() && line.contains(RegExp(r'[A-ZĄĆĘŁŃÓŚŹŻ]{3}'));

  @override
  Widget build(BuildContext context) {
    final body = TextStyle(color: AppTheme.textPrimary, height: 1.5, fontSize: 14);
    final children = <Widget>[];
    for (final raw in content.split('\n')) {
      final line = raw.trimRight();
      if (line.trim().isEmpty) {
        children.add(const SizedBox(height: 8));
        continue;
      }
      if (line.startsWith('§')) {
        children.add(Padding(
          padding: const EdgeInsets.only(top: 8, bottom: 2),
          child: Text(line, style: body.copyWith(fontWeight: FontWeight.w800, fontSize: 15)),
        ));
      } else if (_isTitle(line)) {
        children.add(Text(line, style: body.copyWith(fontWeight: FontWeight.w800, fontSize: 17, letterSpacing: 0.3)));
      } else if (line.startsWith('- ')) {
        children.add(_hanging('•', line.substring(2), body));
      } else if (_numbered.hasMatch(line)) {
        final match = _numbered.firstMatch(line)!;
        children.add(_hanging(match.group(1)!, match.group(2)!, body));
      } else {
        children.add(Text(line, style: body));
      }
    }
    return SelectionArea(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children),
    );
  }

  Widget _hanging(String marker, String text, TextStyle style) => Padding(
    padding: const EdgeInsets.only(left: 4, bottom: 2),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(width: 24, child: Text(marker, style: style)),
        Expanded(child: Text(text, style: style)),
      ],
    ),
  );
}
