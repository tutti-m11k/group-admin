import 'package:flutter/material.dart';

import '../../../core/widgets/tab_placeholder.dart';

class ScheduleScreen extends StatelessWidget {
  const ScheduleScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const TabPlaceholder(
      icon: Icons.calendar_month_outlined,
      title: 'Mój grafik',
      message: 'Próby, koncerty i wyjazdy z opublikowanego sezonu pojawią się tutaj.',
    );
  }
}

class ScheduleEventScreen extends StatelessWidget {
  final int eventId;

  const ScheduleEventScreen({super.key, required this.eventId});

  @override
  Widget build(BuildContext context) {
    return const LinkPlaceholderScreen(
      title: 'Wydarzenie',
      icon: Icons.event_outlined,
      message: 'Tu zobaczysz godzinę, miejsce, strój i program wydarzenia.',
    );
  }
}
