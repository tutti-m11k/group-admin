import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/services/institution_service.dart';
import '../../../core/services/theme_provider.dart';
import '../../../core/theme/app_theme.dart';
import '../../absences/screens/absences_screen.dart';
import '../../chat/screens/chat_screen.dart';
import '../../invitations/services/invitation_service.dart';
import '../../lineups/screens/lineups_screen.dart';
import '../../more/screens/more_screen.dart';
import '../../profile/screens/profile_screen.dart';
import '../../schedule/screens/schedule_screen.dart';
import '../../workforce/screens/availability_screen.dart';
import '../../workforce/screens/engagements_screen.dart';
import '../../workforce/screens/notifications_screen.dart';
import '../../workforce/screens/today_screen.dart';
import '../../workforce/services/workforce_service.dart';

/// Zakładki aplikacji; nazwy są używane w linkach `/dashboard?tab=…`.
enum DashboardTab { today, engagements, availability, profile, schedule, lineups, chat, absences, more }

const freelancerTabs = [DashboardTab.today, DashboardTab.engagements, DashboardTab.availability, DashboardTab.profile];

/// Zakładki pracownika instytucji; Składy tylko dla ról, które je obsadzają.
List<DashboardTab> staffTabs(InstitutionMe me) => [
  DashboardTab.schedule,
  if (me.seesLineups) DashboardTab.lineups,
  DashboardTab.chat,
  DashboardTab.absences,
  DashboardTab.more,
];

class DashboardScreen extends StatefulWidget {
  /// Zakładka z linku, np. `schedule`; nieznana lub niedostępna jest pomijana.
  final String? initialTab;

  const DashboardScreen({super.key, this.initialTab});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  DashboardTab? _selected;
  String? _requestedTab;

  @override
  void initState() {
    super.initState();
    _requestedTab = widget.initialTab;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      context.read<InstitutionService>().load();
      context.read<WorkforceService>().loadAll();
      context.read<InvitationService>().load();
    });
  }

  @override
  void didUpdateWidget(DashboardScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialTab != oldWidget.initialTab) _requestedTab = widget.initialTab;
  }

  DashboardTab _current(List<DashboardTab> tabs) {
    final requested = _requestedTab;
    if (requested != null) {
      final match = tabs.where((tab) => tab.name == requested);
      if (match.isNotEmpty) _selected = match.first;
      _requestedTab = null;
    }
    final selected = _selected;
    return selected != null && tabs.contains(selected) ? selected : tabs.first;
  }

  String _title(DashboardTab tab) => switch (tab) {
    DashboardTab.today => 'Group Admin',
    DashboardTab.engagements => 'Angaże',
    DashboardTab.availability => 'Dostępność',
    DashboardTab.profile => 'Profil',
    DashboardTab.schedule => 'Grafik',
    DashboardTab.lineups => 'Składy',
    DashboardTab.chat => 'Czat',
    DashboardTab.absences => 'Nieobecności',
    DashboardTab.more => 'Więcej',
  };

  Widget _body(DashboardTab tab) => switch (tab) {
    DashboardTab.today => TodayScreen(onOpenEngagements: () => setState(() => _selected = DashboardTab.engagements)),
    DashboardTab.engagements => const EngagementsScreen(),
    DashboardTab.availability => const AvailabilityScreen(),
    DashboardTab.profile => const ProfileScreen(),
    DashboardTab.schedule => const ScheduleScreen(),
    DashboardTab.lineups => const LineupsScreen(),
    DashboardTab.chat => const ChatScreen(),
    DashboardTab.absences => const AbsencesScreen(),
    DashboardTab.more => const MoreScreen(),
  };

  NavigationDestination _destination(DashboardTab tab, {required int pendingCount, required int invitationCount}) {
    Widget icon(IconData data, int count) =>
        count > 0 ? Badge(label: Text('$count'), child: Icon(data)) : Icon(data);
    final (IconData outlined, IconData filled, int count) = switch (tab) {
      DashboardTab.today => (Icons.today_outlined, Icons.today, 0),
      DashboardTab.engagements => (Icons.work_outline, Icons.work, pendingCount),
      DashboardTab.availability => (Icons.event_available_outlined, Icons.event_available, 0),
      DashboardTab.profile => (Icons.person_outline, Icons.person, invitationCount),
      DashboardTab.schedule => (Icons.calendar_month_outlined, Icons.calendar_month, 0),
      DashboardTab.lineups => (Icons.groups_outlined, Icons.groups, 0),
      DashboardTab.chat => (Icons.forum_outlined, Icons.forum, 0),
      DashboardTab.absences => (Icons.event_busy_outlined, Icons.event_busy, 0),
      DashboardTab.more => (Icons.menu, Icons.menu, 0),
    };
    return NavigationDestination(
      icon: icon(outlined, count),
      selectedIcon: icon(filled, count),
      label: tab == DashboardTab.today ? 'Dziś' : _title(tab),
    );
  }

  @override
  Widget build(BuildContext context) {
    context.watch<ThemeProvider>();
    final institution = context.watch<InstitutionService>();
    final service = context.watch<WorkforceService>();
    final pendingCount = service.engagements.where((row) => row.status == 'sent').length;
    final invitationCount = context.watch<InvitationService>().pendingCount;

    if (!institution.resolved) {
      return Scaffold(
        backgroundColor: AppTheme.background,
        body: const Center(child: CircularProgressIndicator()),
      );
    }

    final me = institution.me;
    final tabs = me == null ? freelancerTabs : staffTabs(me);
    final current = _current(tabs);

    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        backgroundColor: AppTheme.background,
        title: Text(_title(current)),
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
      body: Column(
        children: [
          if (institution.error != null)
            MaterialBanner(
              content: Text(
                me == null
                    ? 'Nie udało się wczytać instytucji. Poniżej jest widok zapasowy.'
                    : 'Nie udało się odświeżyć instytucji. Zostajesz przy ostatnich danych.',
              ),
              actions: [
                TextButton(onPressed: () { institution.load(); }, child: const Text('Spróbuj ponownie')),
              ],
            ),
          Expanded(
            child: IndexedStack(
              index: tabs.indexOf(current),
              children: [for (final tab in tabs) _body(tab)],
            ),
          ),
        ],
      ),
      bottomNavigationBar: DecoratedBox(
        decoration: BoxDecoration(border: Border(top: BorderSide(color: AppTheme.cardBorderColor))),
        child: NavigationBar(
          selectedIndex: tabs.indexOf(current),
          onDestinationSelected: (index) => setState(() => _selected = tabs[index]),
          destinations: [
            for (final tab in tabs) _destination(tab, pendingCount: pendingCount, invitationCount: invitationCount),
          ],
        ),
      ),
    );
  }
}
