import 'package:flutter/material.dart';

import '../../../core/widgets/tab_placeholder.dart';

class LineupsScreen extends StatelessWidget {
  const LineupsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const TabPlaceholder(
      icon: Icons.groups_outlined,
      title: 'Składy',
      message: 'Wydarzenia, do których trzeba zgłosić skład sekcji, pojawią się tutaj.',
    );
  }
}

class LineupEventScreen extends StatelessWidget {
  final int eventId;

  const LineupEventScreen({super.key, required this.eventId});

  @override
  Widget build(BuildContext context) {
    return const LinkPlaceholderScreen(
      title: 'Skład',
      icon: Icons.groups_outlined,
      message: 'Tu wybierzesz osoby z sekcji i zgłosisz skład do inspektora.',
    );
  }
}
