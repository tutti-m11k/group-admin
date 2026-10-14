import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/ui_kit.dart';
import '../../invitations/screens/invitations_screen.dart';
import '../../invitations/services/invitation_service.dart';
import '../../sheet_music/widgets/sheet_music_section.dart';
import '../models/workforce_models.dart';
import '../services/workforce_service.dart';
import '../widgets/engagement_widgets.dart';

/// Ekran startowy wykonawcy: najbliższy koncert, plan dnia i sprawy do załatwienia.
class TodayScreen extends StatelessWidget {
  final VoidCallback onOpenEngagements;

  const TodayScreen({super.key, required this.onOpenEngagements});

  @override
  Widget build(BuildContext context) {
    final service = context.watch<WorkforceService>();
    final upcoming = service.engagements
        .where((row) => row.status == 'accepted' && row.isUpcoming)
        .toList()
      ..sort((a, b) => (a.startsAt ?? DateTime(2100)).compareTo(b.startsAt ?? DateTime(2100)));
    final pending = service.engagements.where((row) => row.status == 'sent').toList()
      ..sort((a, b) => (a.responseDeadline ?? DateTime(2100)).compareTo(b.responseDeadline ?? DateTime(2100)));
    final contracts = service.engagements.where((row) => row.needsContractAcceptance).toList();
    final next = upcoming.isEmpty ? null : upcoming.first;
    final name = service.profile?.firstName ?? service.profile?.stageName;
    final invitations = context.watch<InvitationService>();

    return RefreshIndicator(
      onRefresh: () => Future.wait([service.loadAll(), invitations.load()]),
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          Text(
            Fmt.dayLong(DateTime.now()),
            style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppTheme.textSecondary),
          ),
          const SizedBox(height: 2),
          Text(
            name == null ? 'Dzień dobry' : 'Dzień dobry, $name',
            style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: AppTheme.textPrimary, letterSpacing: -0.5),
          ),
          const SizedBox(height: 16),
          if (invitations.pendingCount > 0) ...[
            InvitationsBanner(count: invitations.pendingCount),
            const SizedBox(height: 12),
          ],
          _Summary(upcoming: upcoming.length, pending: pending.length, contracts: contracts.length, onTap: onOpenEngagements),
          const SizedBox(height: 20),
          if (service.loading && service.engagements.isEmpty)
            const Padding(padding: EdgeInsets.all(32), child: Center(child: CircularProgressIndicator()))
          else if (next == null)
            EmptyState(
              icon: Icons.event_available_outlined,
              title: 'Brak potwierdzonych koncertów',
              message: pending.isEmpty
                  ? 'Gdy organizator wyśle propozycję angażu, zobaczysz ją tutaj.'
                  : 'Masz propozycje czekające na odpowiedź — potwierdź je poniżej.',
            )
          else
            _NextConcertCard(row: next),
          if (contracts.isNotEmpty) ...[
            const SizedBox(height: 24),
            SectionHeader(title: 'Umowy do podpisu', subtitle: 'Akceptacja elektroniczna z zapisem w historii'),
            for (final row in contracts)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: AppCard(
                  onTap: () => openContract(context, row.contractId!),
                  borderColor: AppTheme.warning.withValues(alpha: 0.5),
                  child: Row(
                    children: [
                      Icon(Icons.draw_outlined, color: AppTheme.warning),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(row.eventTitle, style: TextStyle(fontWeight: FontWeight.w700, color: AppTheme.textPrimary)),
                            Text('${row.positionTitle} · ${Fmt.money(row.fee, row.currency)}', style: TextStyle(fontSize: 13, color: AppTheme.textSecondary)),
                          ],
                        ),
                      ),
                      Icon(Icons.chevron_right, color: AppTheme.textSecondary),
                    ],
                  ),
                ),
              ),
          ],
          if (pending.isNotEmpty) ...[
            const SizedBox(height: 24),
            SectionHeader(
              title: 'Czekają na Twoją odpowiedź',
              subtitle: '${pending.length} ${Fmt.plural(pending.length, 'propozycja', 'propozycje', 'propozycji')} angażu',
            ),
            for (final row in pending.take(3))
              Padding(padding: const EdgeInsets.only(bottom: 12), child: EngagementCard(row: row)),
            if (pending.length > 3)
              TextButton(onPressed: onOpenEngagements, child: Text('Pokaż wszystkie (${pending.length})')),
          ],
          if (upcoming.length > 1) ...[
            const SizedBox(height: 24),
            const SectionHeader(title: 'Kolejne koncerty'),
            for (final row in upcoming.skip(1).take(4))
              Padding(padding: const EdgeInsets.only(bottom: 10), child: _CompactConcertRow(row: row)),
          ],
        ],
      ),
    );
  }
}

class _Summary extends StatelessWidget {
  final int upcoming;
  final int pending;
  final int contracts;
  final VoidCallback onTap;

  const _Summary({required this.upcoming, required this.pending, required this.contracts, required this.onTap});

  @override
  Widget build(BuildContext context) {
    Widget tile(String value, String label, Color color) => Expanded(
      child: AppCard(
        onTap: onTap,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(value, style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: color)),
            Text(label, style: TextStyle(fontSize: 12.5, color: AppTheme.textSecondary, height: 1.2)),
          ],
        ),
      ),
    );
    return Row(
      children: [
        tile('$upcoming', 'potwierdzone\nkoncerty', AppTheme.primary),
        const SizedBox(width: 10),
        tile('$pending', 'propozycje\ndo decyzji', pending > 0 ? AppTheme.warning : AppTheme.textPrimary),
        const SizedBox(width: 10),
        tile('$contracts', 'umowy\ndo podpisu', contracts > 0 ? AppTheme.danger : AppTheme.textPrimary),
      ],
    );
  }
}

class _NextConcertCard extends StatelessWidget {
  final EngagementModel row;

  const _NextConcertCard({required this.row});

  @override
  Widget build(BuildContext context) {
    final start = row.startsAt;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(20),
            gradient: const LinearGradient(
              colors: [Color(0xFF0F172A), Color(0xFF1E3A8A)],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text(
                    'NAJBLIŻSZY KONCERT',
                    style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, letterSpacing: 1, color: Colors.white.withValues(alpha: 0.7)),
                  ),
                  const Spacer(),
                  if (start != null)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.14), borderRadius: BorderRadius.circular(8)),
                      child: Text(Fmt.daysUntil(start), style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 12)),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              Text(row.eventTitle, style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800, height: 1.2)),
              if (row.organizationName != null)
                Padding(
                  padding: const EdgeInsets.only(top: 2),
                  child: Text(row.organizationName!, style: TextStyle(color: Colors.white.withValues(alpha: 0.75), fontSize: 14)),
                ),
              const SizedBox(height: 14),
              _heroLine(Icons.schedule, start == null ? 'Termin do ustalenia' : '${Fmt.dayLong(start)} · ${row.eventStartTime ?? ''}'),
              if (row.eventLocation != null) _heroLine(Icons.place_outlined, row.eventLocation!),
              _heroLine(Icons.music_note_outlined, '${row.positionTitle} · ${Fmt.money(row.fee, row.currency)}'),
              const SizedBox(height: 16),
              Row(
                children: [
                  if (row.eventLocation != null)
                    Expanded(
                      child: FilledButton.icon(
                        style: FilledButton.styleFrom(backgroundColor: Colors.white, foregroundColor: const Color(0xFF0F172A)),
                        onPressed: () => openMaps(context, row.eventLocation!),
                        icon: const Icon(Icons.navigation_outlined, size: 18),
                        label: const Text('Nawiguj'),
                      ),
                    ),
                  if (row.contractId != null) ...[
                    const SizedBox(width: 10),
                    Expanded(
                      child: OutlinedButton.icon(
                        style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.white,
                          side: BorderSide(color: Colors.white.withValues(alpha: 0.4)),
                        ),
                        onPressed: () => openContract(context, row.contractId!),
                        icon: Icon(row.needsContractAcceptance ? Icons.draw_outlined : Icons.verified_outlined, size: 18),
                        label: Text(row.needsContractAcceptance ? 'Podpisz' : 'Umowa'),
                      ),
                    ),
                  ],
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        SectionHeader(title: 'Plan dnia', subtitle: start == null ? null : Fmt.dayShort(start)),
        AppCard(
          padding: const EdgeInsets.fromLTRB(16, 18, 16, 2),
          child: DayPlanTimeline(key: ValueKey(row.eventId), eventId: row.eventId),
        ),
        const SizedBox(height: 20),
        SheetMusicSection(key: ValueKey('sheets-${row.eventId}'), eventId: row.eventId),
      ],
    );
  }

  Widget _heroLine(IconData icon, String text) => Padding(
    padding: const EdgeInsets.only(top: 6),
    child: Row(
      children: [
        Icon(icon, size: 16, color: Colors.white.withValues(alpha: 0.7)),
        const SizedBox(width: 8),
        Expanded(child: Text(text, style: const TextStyle(color: Colors.white, fontSize: 14))),
      ],
    ),
  );
}

class _CompactConcertRow extends StatelessWidget {
  final EngagementModel row;

  const _CompactConcertRow({required this.row});

  @override
  Widget build(BuildContext context) {
    return AppCard(
      onTap: () => openDayPlan(context, row),
      padding: const EdgeInsets.all(12),
      child: Row(
        children: [
          DateBadge(row.startsAt),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(row.eventTitle, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontWeight: FontWeight.w700, color: AppTheme.textPrimary)),
                Text(
                  [row.eventStartTime, row.eventLocation].whereType<String>().join(' · '),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 13, color: AppTheme.textSecondary),
                ),
              ],
            ),
          ),
          if (row.needsContractAcceptance) const StatusPill('Umowa', tone: PillTone.warning),
          Icon(Icons.chevron_right, color: AppTheme.textSecondary),
        ],
      ),
    );
  }
}
