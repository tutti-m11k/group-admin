import 'package:flutter/material.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/utils/text_formatters.dart';

/// Opcjonalny kod organizacji, domyślnie zwinięty. Konto wykonawcy nie wymaga
/// organizacji — dołącza się do niej przez zaproszenie albo ten kod.
class OrganizationCodeField extends StatefulWidget {
  final TextEditingController controller;
  final String? helperText;

  const OrganizationCodeField({super.key, required this.controller, this.helperText});

  @override
  State<OrganizationCodeField> createState() => _OrganizationCodeFieldState();
}

class _OrganizationCodeFieldState extends State<OrganizationCodeField> {
  late bool _expanded = widget.controller.text.isNotEmpty;

  @override
  Widget build(BuildContext context) {
    if (!_expanded) {
      return Align(
        alignment: Alignment.centerLeft,
        child: TextButton.icon(
          onPressed: () => setState(() => _expanded = true),
          icon: const Icon(Icons.apartment_outlined, size: 18),
          label: const Text('Mam kod organizacji'),
        ),
      );
    }
    return Padding(
      padding: const EdgeInsets.only(top: 4),
      child: TextFormField(
        controller: widget.controller,
        autofocus: widget.controller.text.isEmpty,
        autocorrect: false,
        enableSuggestions: false,
        textCapitalization: TextCapitalization.characters,
        inputFormatters: [UpperCaseTextFormatter()],
        style: TextStyle(color: AppTheme.textPrimary),
        decoration: InputDecoration(
          labelText: 'Kod organizacji (opcjonalnie)',
          hintText: 'np. DEMO-001',
          helperText: widget.helperText,
          helperMaxLines: 2,
          prefixIcon: const Icon(Icons.apartment_outlined),
          suffixIcon: IconButton(
            tooltip: 'Bez kodu',
            icon: const Icon(Icons.close),
            onPressed: () => setState(() {
              widget.controller.clear();
              _expanded = false;
            }),
          ),
        ),
      ),
    );
  }
}
