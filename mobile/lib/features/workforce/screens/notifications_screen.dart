import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../../../core/services/deep_links.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/ui_kit.dart';
import '../../invitations/screens/invitations_screen.dart';
import '../models/workforce_models.dart';
import '../services/workforce_service.dart';
import '../widgets/engagement_widgets.dart';

class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});

  IconData _icon(String kind) => switch (kind) {
    'contract' => Icons.description_outlined,
    'engagement' => Icons.work_outline,
    'day_plan' => Icons.view_timeline_outlined,
    'reminder' => Icons.alarm_outlined,
    'organization_invitation' => Icons.mail_outline,
    'season_published' => Icons.calendar_month_outlined,
    'event_changed' => Icons.edit_calendar_outlined,
    'event_cancelled' => Icons.event_busy_outlined,
    _ => Icons.notifications_none_rounded,
  };

  Future<void> _open(BuildContext context, WorkforceNotificationModel item) async {
    final service = context.read<WorkforceService>();
    final router = GoRouter.maybeOf(context);
    if (item.readAt == null) await service.markNotificationRead(item.id);
    final link = Uri.tryParse(item.link ?? '');
    final appPath = link == null ? null : appPathFromUri(link);
    if (appPath != null && router != null && context.mounted) {
      if (appPath.startsWith('/dashboard?')) {
        // Zakładka pulpitu jest pod tym ekranem: zamykamy go i ją przełączamy.
        Navigator.of(context).pop();
        router.go(appPath);
      } else {
        await router.push(appPath);
      }
      return;
    }
    final inviteToken = link == null ? null : inviteTokenFromUri(link);
    if (inviteToken != null && context.mounted) {
      // Ten sam przebieg co deep link groupadmin://invite/{token}.
      await Navigator.of(context).push(
        MaterialPageRoute(builder: (_) => InvitationLinkScreen(token: inviteToken)),
      );
      return;
    }
    final match = RegExp(r'/contracts/(\d+)').firstMatch(item.link ?? '');
    if (match != null && context.mounted) {
      await openContract(context, int.parse(match.group(1)!));
    }
  }

  @override
  Widget build(BuildContext context) {
    final service = context.watch<WorkforceService>();
    final rows = service.notifications;
    return Scaffold(
      appBar: AppBar(title: const Text('Powiadomienia')),
      body: RefreshIndicator(
        onRefresh: service.refreshNotifications,
        child: rows.isEmpty
            ? ListView(
                padding: const EdgeInsets.all(16),
                children: const [
                  EmptyState(
                    icon: Icons.notifications_none_rounded,
                    title: 'Brak powiadomień',
                    message: 'Zaproszenia, zmiany planu dnia i umowy pojawią się w tym miejscu.',
                  ),
                ],
              )
            : ListView.separated(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
                itemCount: rows.length,
                separatorBuilder: (_, _) => const SizedBox(height: 8),
                itemBuilder: (context, index) {
                  final item = rows[index];
                  final unread = item.readAt == null;
                  return AppCard(
                    onTap: () => _open(context, item),
                    color: unread ? AppTheme.primaryLight : null,
                    borderColor: unread ? AppTheme.primary.withValues(alpha: 0.25) : null,
                    padding: const EdgeInsets.all(14),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          width: 38,
                          height: 38,
                          decoration: BoxDecoration(
                            color: unread ? AppTheme.primary : AppTheme.surfaceLight,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Icon(_icon(item.kind), size: 20, color: unread ? Colors.white : AppTheme.textSecondary),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      item.title,
                                      style: TextStyle(fontWeight: unread ? FontWeight.w800 : FontWeight.w600, color: AppTheme.textPrimary),
                                    ),
                                  ),
                                  Text(
                                    '${Fmt.date(item.createdAt)} ${Fmt.time(item.createdAt)}',
                                    style: TextStyle(fontSize: 11.5, color: AppTheme.textSecondary),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 3),
                              Text(item.body, style: TextStyle(fontSize: 13.5, color: AppTheme.textSecondary, height: 1.35)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
      ),
    );
  }
}
