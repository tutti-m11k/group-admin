import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/services/institution_service.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/tab_placeholder.dart';
import '../../../core/widgets/ui_kit.dart';
import '../../profile/screens/profile_screen.dart';
import '../../settings/screens/settings_screen.dart';
import '../../workforce/screens/availability_screen.dart';
import '../../workforce/screens/engagements_screen.dart';
import '../../workforce/services/workforce_service.dart';

/// Zakładka Więcej pracownika instytucji: kontakty, profil, ustawienia
/// i (gdy pracownik gra też gościnnie) angaże z dostępnością.
class MoreScreen extends StatelessWidget {
  const MoreScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final me = context.watch<InstitutionService>().me;
    final hasEngagements = context.watch<WorkforceService>().engagements.isNotEmpty;

    void push(String title, Widget body) => Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => Scaffold(
          backgroundColor: AppTheme.background,
          appBar: AppBar(backgroundColor: AppTheme.background, title: Text(title)),
          body: body,
        ),
      ),
    );

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
      children: [
        if (me != null)
          AppCard(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(me.fullName, style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: AppTheme.textPrimary)),
                const SizedBox(height: 2),
                Text(
                  [me.institutionName, me.sectionName].whereType<String>().join(' · '),
                  style: TextStyle(fontSize: 13.5, color: AppTheme.textSecondary),
                ),
                if (me.roles.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Wrap(spacing: 6, runSpacing: 6, children: [for (final role in me.roleNames) StatusPill(role, tone: PillTone.info)]),
                ],
              ],
            ),
          ),
        const SizedBox(height: 20),
        const SectionHeader(title: 'Instytucja'),
        _MenuCard(children: [
          _MenuRow(
            icon: Icons.contacts_outlined,
            title: 'Kontakty',
            subtitle: 'Telefony i e-maile zespołu',
            onTap: () => push(
              'Kontakty',
              const TabPlaceholder(
                icon: Icons.contacts_outlined,
                title: 'Kontakty',
                message: 'Wyszukiwarka pracowników po nazwisku i sekcji pojawi się tutaj.',
              ),
            ),
          ),
        ]),
        if (hasEngagements) ...[
          const SizedBox(height: 20),
          const SectionHeader(title: 'Angaże gościnne'),
          _MenuCard(children: [
            _MenuRow(
              icon: Icons.work_outline,
              title: 'Angaże',
              subtitle: 'Propozycje i umowy od innych zespołów',
              onTap: () => push('Angaże', const EngagementsScreen()),
            ),
            _MenuRow(
              icon: Icons.event_available_outlined,
              title: 'Dostępność',
              subtitle: 'Terminy, w które możesz grać gościnnie',
              onTap: () => push('Dostępność', const AvailabilityScreen()),
            ),
          ]),
        ],
        const SizedBox(height: 20),
        const SectionHeader(title: 'Konto'),
        _MenuCard(children: [
          _MenuRow(
            icon: Icons.person_outline,
            title: 'Profil',
            subtitle: 'Wizytówka, dane rozliczeniowe, zgody',
            onTap: () => push('Profil', const ProfileScreen()),
          ),
          _MenuRow(
            icon: Icons.settings_outlined,
            title: 'Ustawienia',
            subtitle: 'Wygląd, hasło, wylogowanie',
            onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const SettingsScreen())),
          ),
        ]),
      ],
    );
  }
}

class _MenuCard extends StatelessWidget {
  final List<Widget> children;

  const _MenuCard({required this.children});

  @override
  Widget build(BuildContext context) {
    return AppCard(
      padding: EdgeInsets.zero,
      child: Column(
        children: [
          for (var index = 0; index < children.length; index++) ...[
            if (index > 0) Divider(height: 1, indent: 60, color: AppTheme.cardBorderColor),
            children[index],
          ],
        ],
      ),
    );
  }
}

class _MenuRow extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  const _MenuRow({required this.icon, required this.title, required this.subtitle, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return ListTile(
      onTap: onTap,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      leading: Container(
        width: 36,
        height: 36,
        decoration: BoxDecoration(color: AppTheme.surfaceLight, borderRadius: BorderRadius.circular(10)),
        child: Icon(icon, size: 20, color: AppTheme.textPrimary),
      ),
      title: Text(title, style: TextStyle(fontWeight: FontWeight.w600, color: AppTheme.textPrimary)),
      subtitle: Text(subtitle, style: TextStyle(fontSize: 12.5, color: AppTheme.textSecondary)),
      trailing: Icon(Icons.chevron_right, color: AppTheme.textSecondary),
    );
  }
}
