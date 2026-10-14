import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/services/theme_provider.dart';
import '../../../core/theme/app_theme.dart';
import '../../invitations/services/invitation_service.dart';
import '../../profile/screens/profile_screen.dart';
import '../../workforce/screens/availability_screen.dart';
import '../../workforce/screens/engagements_screen.dart';
import '../../workforce/screens/notifications_screen.dart';
import '../../workforce/screens/today_screen.dart';
import '../../workforce/services/workforce_service.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  int _currentIndex = 0;

  static const _titles = ['Group Admin', 'Angaże', 'Dostępność', 'Profil'];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      context.read<WorkforceService>().loadAll();
      context.read<InvitationService>().load();
    });
  }

  @override
  Widget build(BuildContext context) {
    context.watch<ThemeProvider>();
    final service = context.watch<WorkforceService>();
    final pendingCount = service.engagements.where((row) => row.status == 'sent').length;
    final invitationCount = context.watch<InvitationService>().pendingCount;

    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        backgroundColor: AppTheme.background,
        title: Text(_titles[_currentIndex]),
        actions: [
          IconButton(
            tooltip: 'Powiadomienia',
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const NotificationsScreen()),
            ),
            icon: Badge(
              isLabelVisible: service.unreadCount > 0,
              label: Text('${service.unreadCount}'),
              child: const Icon(Icons.notifications_none_rounded),
            ),
          ),
          const SizedBox(width: 6),
        ],
      ),
      body: IndexedStack(
        index: _currentIndex,
        children: [
          TodayScreen(onOpenEngagements: () => setState(() => _currentIndex = 1)),
          const EngagementsScreen(),
          const AvailabilityScreen(),
          const ProfileScreen(),
        ],
      ),
      bottomNavigationBar: DecoratedBox(
        decoration: BoxDecoration(border: Border(top: BorderSide(color: AppTheme.cardBorderColor))),
        child: NavigationBar(
          selectedIndex: _currentIndex,
          onDestinationSelected: (index) => setState(() => _currentIndex = index),
          destinations: [
            const NavigationDestination(icon: Icon(Icons.today_outlined), selectedIcon: Icon(Icons.today), label: 'Dziś'),
            NavigationDestination(
              icon: Badge(isLabelVisible: pendingCount > 0, label: Text('$pendingCount'), child: const Icon(Icons.work_outline)),
              selectedIcon: Badge(isLabelVisible: pendingCount > 0, label: Text('$pendingCount'), child: const Icon(Icons.work)),
              label: 'Angaże',
            ),
            const NavigationDestination(icon: Icon(Icons.event_available_outlined), selectedIcon: Icon(Icons.event_available), label: 'Dostępność'),
            NavigationDestination(
              icon: Badge(isLabelVisible: invitationCount > 0, label: Text('$invitationCount'), child: const Icon(Icons.person_outline)),
              selectedIcon: Badge(isLabelVisible: invitationCount > 0, label: Text('$invitationCount'), child: const Icon(Icons.person)),
              label: 'Profil',
            ),
          ],
        ),
      ),
    );
  }
}
