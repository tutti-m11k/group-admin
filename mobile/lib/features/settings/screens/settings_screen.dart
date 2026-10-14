import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/network/api_client.dart';
import '../../../core/services/auth_service.dart';
import '../../../core/services/theme_provider.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/ui_kit.dart';
import '../../workforce/services/workforce_service.dart';
import '../../workforce/widgets/engagement_widgets.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  bool _isDeletingAccount = false;

  Future<void> _openExternalPage(String url) async {
    final uri = Uri.parse(url);
    if (!await launchUrl(uri, mode: LaunchMode.externalApplication) && mounted) {
      showAppMessage(context, 'Nie udało się otworzyć strony.', error: true);
    }
  }

  Future<void> _logout() async {
    final router = GoRouter.of(context);
    await context.read<WorkforceService>().unregisterPushToken();
    if (!mounted) return;
    await context.read<AuthService>().logout();
    router.go('/login');
  }

  Future<void> _confirmDeleteAccount() async {
    final shouldDelete = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Usunąć konto?'),
        content: const Text('Operacja jest nieodwracalna. Konto, wizytówka i dane rozliczeniowe zostaną trwale usunięte.'),
        actions: [
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(false), child: const Text('Anuluj')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppTheme.danger),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Usuń konto'),
          ),
        ],
      ),
    );
    if (shouldDelete != true || !mounted) return;

    final workforceService = context.read<WorkforceService>();
    final authService = context.read<AuthService>();
    final router = GoRouter.of(context);
    setState(() => _isDeletingAccount = true);
    try {
      await workforceService.unregisterPushToken();
      await authService.deleteAccount();
      router.go('/login');
    } catch (error) {
      if (!mounted) return;
      showAppMessage(
        context,
        error is ApiException ? error.message : 'Nie udało się usunąć konta. Spróbuj ponownie później.',
        error: true,
      );
      setState(() => _isDeletingAccount = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthService>();
    final themeProvider = context.watch<ThemeProvider>();

    Widget row(IconData icon, String title, String subtitle, VoidCallback onTap, {bool external = false}) => ListTile(
      onTap: onTap,
      leading: Icon(icon, color: AppTheme.textPrimary),
      title: Text(title, style: TextStyle(fontWeight: FontWeight.w600, color: AppTheme.textPrimary)),
      subtitle: Text(subtitle, style: TextStyle(fontSize: 12.5, color: AppTheme.textSecondary)),
      trailing: Icon(external ? Icons.open_in_new : Icons.chevron_right, size: 20, color: AppTheme.textSecondary),
    );

    return Scaffold(
      appBar: AppBar(title: const Text('Ustawienia konta')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          AppCard(
            child: Row(
              children: [
                const BrandMark(size: 44),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(auth.currentUser?.email ?? '—', style: TextStyle(fontWeight: FontWeight.w700, color: AppTheme.textPrimary)),
                      if (auth.facilityCode != null)
                        Text('Kod organizacji: ${auth.facilityCode}', style: TextStyle(fontSize: 13, color: AppTheme.textSecondary)),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          const SectionHeader(title: 'Wygląd'),
          SegmentedButton<String>(
            segments: [
              for (final theme in allThemes)
                ButtonSegment(
                  value: theme.id,
                  label: Text(theme.name),
                  icon: Icon(theme.isDark ? Icons.dark_mode_outlined : Icons.light_mode_outlined),
                ),
            ],
            selected: {themeProvider.currentTheme.id},
            onSelectionChanged: (value) => themeProvider.setTheme(value.first),
          ),
          const SizedBox(height: 20),
          const SectionHeader(title: 'Bezpieczeństwo i prywatność'),
          AppCard(
            padding: EdgeInsets.zero,
            child: Column(
              children: [
                row(Icons.lock_reset_rounded, 'Zmiana hasła', 'Kod resetujący wyślemy na e-mail', () => context.push('/forgot-password')),
                Divider(height: 1, indent: 56, color: AppTheme.cardBorderColor),
                row(Icons.privacy_tip_outlined, 'Polityka prywatności', 'Zasady przetwarzania danych',
                    () => _openExternalPage('https://groupadmin.pl/polityka-prywatnosci-aplikacji'), external: true),
                Divider(height: 1, indent: 56, color: AppTheme.cardBorderColor),
                row(Icons.manage_accounts_outlined, 'Usuwanie konta i danych', 'Jakie dane są usuwane',
                    () => _openExternalPage('https://groupadmin.pl/usun-konto'), external: true),
              ],
            ),
          ),
          const SizedBox(height: 28),
          OutlinedButton.icon(
            onPressed: _logout,
            icon: const Icon(Icons.logout_rounded),
            label: const Text('Wyloguj się'),
          ),
          const SizedBox(height: 10),
          TextButton.icon(
            style: TextButton.styleFrom(foregroundColor: AppTheme.danger),
            onPressed: _isDeletingAccount ? null : _confirmDeleteAccount,
            icon: _isDeletingAccount
                ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                : const Icon(Icons.delete_outline),
            label: Text(_isDeletingAccount ? 'Usuwanie konta…' : 'Usuń konto na stałe'),
          ),
        ],
      ),
    );
  }
}
