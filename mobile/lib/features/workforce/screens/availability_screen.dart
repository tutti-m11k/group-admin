import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/ui_kit.dart';
import '../models/workforce_models.dart';
import '../services/workforce_service.dart';
import '../widgets/engagement_widgets.dart';

class AvailabilityScreen extends StatelessWidget {
  const AvailabilityScreen({super.key});

  Future<void> _add(BuildContext context) async {
    final service = context.read<WorkforceService>();
    if (service.profile == null) {
      showAppMessage(context, 'Najpierw uzupełnij wizytówkę w zakładce Profil.', error: true);
      return;
    }
    final now = DateTime.now();
    final range = await showDateRangePicker(
      context: context,
      firstDate: DateTime(now.year, now.month, now.day),
      lastDate: DateTime(now.year + 2),
      helpText: 'Kiedy jesteś dostępny(-a)?',
      saveText: 'Zapisz',
    );
    if (range == null || !context.mounted) return;
    try {
      await service.addAvailability(
        DateTime(range.start.year, range.start.month, range.start.day),
        DateTime(range.end.year, range.end.month, range.end.day, 23, 59),
      );
      if (context.mounted) showAppMessage(context, 'Dodano termin dostępności.');
    } catch (error) {
      if (context.mounted) showAppMessage(context, error.toString(), error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final service = context.watch<WorkforceService>();
    final now = DateTime.now();
    final rows = service.availability.where((row) => row.endsAt.isAfter(now)).toList()
      ..sort((a, b) => a.startsAt.compareTo(b.startsAt));
    final blocked = rows.where((row) => row.status == 'unavailable').toList();
    final available = rows.where((row) => row.status != 'unavailable').toList();

    return Scaffold(
      backgroundColor: Colors.transparent,
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _add(context),
        backgroundColor: AppTheme.primary,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.add),
        label: const Text('Dodaj termin'),
      ),
      body: RefreshIndicator(
        onRefresh: service.loadAll,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 96),
          children: [
            AppCard(
              color: AppTheme.primaryLight,
              borderColor: Colors.transparent,
              child: Row(
                children: [
                  Icon(Icons.travel_explore_outlined, color: AppTheme.primary),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Organizatorzy widzą Cię w wyszukiwarce tylko w zadeklarowanych terminach.',
                      style: TextStyle(fontSize: 13.5, color: AppTheme.textPrimary, height: 1.35),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),
            if (rows.isEmpty)
              const EmptyState(
                icon: Icons.event_available_outlined,
                title: 'Brak zadeklarowanych terminów',
                message: 'Dodaj okresy, w których możesz przyjąć angaż.',
              ),
            if (available.isNotEmpty) ...[
              SectionHeader(title: 'Dostępny(-a)', subtitle: '${available.length} ${Fmt.plural(available.length, 'termin', 'terminy', 'terminów')}'),
              for (final row in available) _AvailabilityTile(row: row),
            ],
            if (blocked.isNotEmpty) ...[
              const SizedBox(height: 16),
              const SectionHeader(title: 'Niedostępny(-a)', subtitle: 'Urlop, inne zobowiązania'),
              for (final row in blocked) _AvailabilityTile(row: row),
            ],
          ],
        ),
      ),
    );
  }
}

class _AvailabilityTile extends StatelessWidget {
  final AvailabilityModel row;

  const _AvailabilityTile({required this.row});

  @override
  Widget build(BuildContext context) {
    final blocked = row.status == 'unavailable';
    final sameDay = row.startsAt.year == row.endsAt.year && row.startsAt.month == row.endsAt.month && row.startsAt.day == row.endsAt.day;
    final range = sameDay
        ? '${Fmt.dayShort(row.startsAt)} · ${Fmt.time(row.startsAt)}–${Fmt.time(row.endsAt)}'
        : '${Fmt.dayShort(row.startsAt)} – ${Fmt.dayShort(row.endsAt)}';
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: AppCard(
        padding: const EdgeInsets.fromLTRB(14, 10, 4, 10),
        child: Row(
          children: [
            Container(
              width: 6,
              height: 38,
              decoration: BoxDecoration(
                color: blocked ? AppTheme.danger : AppTheme.success,
                borderRadius: BorderRadius.circular(3),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(range, style: TextStyle(fontWeight: FontWeight.w700, color: AppTheme.textPrimary)),
                  if ((row.note ?? '').isNotEmpty)
                    Text(row.note!, style: TextStyle(fontSize: 13, color: AppTheme.textSecondary)),
                ],
              ),
            ),
            IconButton(
              tooltip: 'Usuń',
              icon: Icon(Icons.delete_outline, color: AppTheme.textSecondary),
              onPressed: () => context.read<WorkforceService>().deleteAvailability(row.id),
            ),
          ],
        ),
      ),
    );
  }
}
