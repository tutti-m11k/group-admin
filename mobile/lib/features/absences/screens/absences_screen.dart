import 'package:flutter/material.dart';

import '../../../core/widgets/tab_placeholder.dart';

class AbsencesScreen extends StatelessWidget {
  const AbsencesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const TabPlaceholder(
      icon: Icons.event_busy_outlined,
      title: 'Nieobecności',
      message: 'Tu zgłosisz urlop lub zwolnienie i zobaczysz ich status.',
    );
  }
}
