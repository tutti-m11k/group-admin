import 'package:flutter/material.dart';

import 'ui_kit.dart';

/// Zakładka, której treść jeszcze powstaje; pokazuje, co się w niej pojawi.
class TabPlaceholder extends StatelessWidget {
  final IconData icon;
  final String title;
  final String message;

  const TabPlaceholder({super.key, required this.icon, required this.title, required this.message});

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
      children: [EmptyState(icon: icon, title: title, message: message)],
    );
  }
}

/// Ekran otwierany z linku w powiadomieniu, zanim powstaną jego szczegóły.
class LinkPlaceholderScreen extends StatelessWidget {
  final String title;
  final IconData icon;
  final String message;

  const LinkPlaceholderScreen({super.key, required this.title, required this.icon, required this.message});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: TabPlaceholder(icon: icon, title: title, message: message),
    );
  }
}
