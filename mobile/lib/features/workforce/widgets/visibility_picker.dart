import 'package:flutter/material.dart';

import '../../../core/theme/app_theme.dart';
import '../models/profile_options.dart';

/// Wybór widoczności wizytówki (onboarding i edycja profilu).
class VisibilityPicker extends StatelessWidget {
  final String value;
  final ValueChanged<String> onChanged;

  const VisibilityPicker({super.key, required this.value, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    return RadioGroup<String>(
      groupValue: value,
      onChanged: (selected) {
        if (selected != null) onChanged(selected);
      },
      child: Column(
        children: [
          for (final entry in profileVisibilityOptions.entries)
            RadioListTile<String>(
              value: entry.key,
              contentPadding: EdgeInsets.zero,
              title: Text(entry.value.label, style: TextStyle(fontWeight: FontWeight.w600, color: AppTheme.textPrimary)),
              subtitle: Text(entry.value.description, style: TextStyle(fontSize: 13, color: AppTheme.textSecondary)),
            ),
        ],
      ),
    );
  }
}
