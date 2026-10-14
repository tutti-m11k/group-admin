import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/ui_kit.dart';
import '../../sheet_music/widgets/sheet_music_section.dart';
import '../models/workforce_models.dart';
import '../services/workforce_service.dart';
import 'contract_pdf_button.dart';
import 'contract_text.dart';

// ─────────────────────────────────────────────────────────
//  Akcje wspólne dla ekranów „Dziś” i „Angaże”
// ─────────────────────────────────────────────────────────

void showAppMessage(BuildContext context, String message, {bool error = false}) {
  ScaffoldMessenger.of(context).showSnackBar(
    SnackBar(
      content: Text(message),
      backgroundColor: error ? AppTheme.danger : const Color(0xFF0F172A),
    ),
  );
}

String _errorText(Object error) {
  final text = error.toString();
  return text.startsWith('Exception: ') ? text.substring(11) : text;
}

Future<void> respondToEngagement(
  BuildContext context,
  EngagementModel row,
  String status,
) async {
  if (status == 'declined') {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Odrzucić propozycję?'),
        content: Text('${row.eventTitle}\n${row.positionTitle}'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialogContext, false), child: const Text('Anuluj')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppTheme.danger),
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Odrzuć'),
          ),
        ],
      ),
    );
    if (confirmed != true || !context.mounted) return;
  }
  try {
    await context.read<WorkforceService>().respondToEngagement(row.id, status);
    if (!context.mounted) return;
    showAppMessage(
      context,
      status == 'accepted' ? 'Angaż potwierdzony — do zobaczenia na scenie.' : 'Propozycja została odrzucona.',
    );
  } catch (error) {
    if (context.mounted) showAppMessage(context, _errorText(error), error: true);
  }
}

Future<void> openMaps(BuildContext context, String location) async {
  final uri = Uri.parse('https://maps.apple.com/?q=${Uri.encodeQueryComponent(location)}');
  if (!await launchUrl(uri, mode: LaunchMode.externalApplication) && context.mounted) {
    showAppMessage(context, 'Nie udało się otworzyć mapy.', error: true);
  }
}

Future<void> openDayPlan(BuildContext context, EngagementModel row) async {
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (sheetContext) => DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.6,
      maxChildSize: 0.92,
      builder: (_, controller) => ListView(
        controller: controller,
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 32),
        children: [
          Text('Plan dnia', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppTheme.primary)),
          const SizedBox(height: 4),
          Text(row.eventTitle, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: AppTheme.textPrimary)),
          if (row.startsAt != null)
            InfoLine(Icons.event_outlined, Fmt.dayLong(row.startsAt!)),
          if (row.eventLocation != null) InfoLine(Icons.place_outlined, row.eventLocation!),
          const SizedBox(height: 20),
          DayPlanTimeline(eventId: row.eventId),
          const SizedBox(height: 20),
          SheetMusicSection(eventId: row.eventId),
        ],
      ),
    ),
  );
}

Future<void> openContract(BuildContext context, int contractId) async {
  final service = context.read<WorkforceService>();
  ContractModel contract;
  try {
    contract = await service.loadContract(contractId);
  } catch (error) {
    if (context.mounted) showAppMessage(context, _errorText(error), error: true);
    return;
  }
  if (!context.mounted) return;
  final profile = service.profile;
  final nameController = TextEditingController(
    text: [profile?.firstName, profile?.lastName].whereType<String>().where((part) => part.isNotEmpty).join(' '),
  );
  var confirmed = false;
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (sheetContext) => StatefulBuilder(
      builder: (context, setSheetState) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.of(sheetContext).viewInsets.bottom),
        child: DraggableScrollableSheet(
          expand: false,
          initialChildSize: 0.85,
          maxChildSize: 0.95,
          builder: (_, controller) => ListView(
            controller: controller,
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 32),
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'Umowa · wersja ${contract.version}',
                      style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: AppTheme.textPrimary),
                    ),
                  ),
                  StatusPill(
                    contract.status == 'accepted' ? 'Zaakceptowana' : 'Do akceptacji',
                    tone: contract.status == 'accepted' ? PillTone.success : PillTone.warning,
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppTheme.surfaceLight,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: ContractText(contract.content),
              ),
              const SizedBox(height: 12),
              InfoLine(Icons.fingerprint, 'Suma kontrolna SHA-256: ${contract.termsHash.substring(0, 16)}…'),
              if (contract.acceptedAt != null)
                InfoLine(Icons.verified_outlined, 'Zaakceptowano ${Fmt.date(contract.acceptedAt!)}, ${Fmt.time(contract.acceptedAt!)}', color: AppTheme.success),
              if (ContractPdfButton.isAvailable(contract)) ...[
                const SizedBox(height: 12),
                ContractPdfButton(contract: contract),
              ],
              if (contract.status == 'sent') ...[
                const SizedBox(height: 20),
                TextField(
                  controller: nameController,
                  decoration: const InputDecoration(labelText: 'Imię i nazwisko akceptującego'),
                ),
                const SizedBox(height: 8),
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  controlAffinity: ListTileControlAffinity.leading,
                  value: confirmed,
                  onChanged: (value) => setSheetState(() => confirmed = value ?? false),
                  title: Text(
                    'Zapoznałem(-am) się z treścią umowy i akceptuję ją elektronicznie.',
                    style: TextStyle(fontSize: 14, color: AppTheme.textPrimary),
                  ),
                ),
                const SizedBox(height: 8),
                FilledButton.icon(
                  icon: const Icon(Icons.draw_outlined),
                  label: const Text('Akceptuję umowę'),
                  onPressed: !confirmed
                      ? null
                      : () async {
                          if (nameController.text.trim().length < 2) {
                            showAppMessage(sheetContext, 'Wpisz imię i nazwisko.', error: true);
                            return;
                          }
                          try {
                            await service.acceptContract(contract.id, nameController.text.trim());
                            if (sheetContext.mounted) Navigator.pop(sheetContext);
                            if (context.mounted) showAppMessage(context, 'Umowa zaakceptowana i zapisana w historii.');
                          } catch (error) {
                            if (sheetContext.mounted) showAppMessage(sheetContext, _errorText(error), error: true);
                          }
                        },
                ),
              ],
            ],
          ),
        ),
      ),
    ),
  );
  nameController.dispose();
}

// ─────────────────────────────────────────────────────────
//  Widgety
// ─────────────────────────────────────────────────────────

class DayPlanTimeline extends StatefulWidget {
  final int eventId;

  const DayPlanTimeline({super.key, required this.eventId});

  @override
  State<DayPlanTimeline> createState() => _DayPlanTimelineState();
}

class _DayPlanTimelineState extends State<DayPlanTimeline> {
  late Future<List<DayPlanItemModel>> _future;

  @override
  void initState() {
    super.initState();
    _future = context.read<WorkforceService>().loadDayPlan(widget.eventId);
  }

  @override
  void didUpdateWidget(DayPlanTimeline oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.eventId != widget.eventId) {
      _future = context.read<WorkforceService>().loadDayPlan(widget.eventId);
    }
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<List<DayPlanItemModel>>(
      future: _future,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return const Padding(
            padding: EdgeInsets.all(24),
            child: Center(child: CircularProgressIndicator()),
          );
        }
        final items = snapshot.data ?? const [];
        if (items.isEmpty) {
          return Text(
            'Organizator nie opublikował jeszcze planu dnia.',
            style: TextStyle(color: AppTheme.textSecondary),
          );
        }
        return Column(
          children: [
            for (var index = 0; index < items.length; index++)
              _TimelineRow(item: items[index], isLast: index == items.length - 1),
          ],
        );
      },
    );
  }
}

class _TimelineRow extends StatelessWidget {
  final DayPlanItemModel item;
  final bool isLast;

  const _TimelineRow({required this.item, required this.isLast});

  @override
  Widget build(BuildContext context) {
    final key = item.title.toLowerCase().contains('koncert') || item.title.toLowerCase().contains('spektakl') || item.title.toLowerCase().contains('gala');
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: 52,
            child: Text(
              Fmt.time(item.startsAt),
              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15, color: key ? AppTheme.primary : AppTheme.textPrimary),
            ),
          ),
          Column(
            children: [
              Container(
                margin: const EdgeInsets.only(top: 4),
                width: 12,
                height: 12,
                decoration: BoxDecoration(
                  color: key ? AppTheme.primary : AppTheme.surface,
                  shape: BoxShape.circle,
                  border: Border.all(color: AppTheme.primary, width: 2),
                ),
              ),
              if (!isLast)
                Expanded(child: Container(width: 2, color: AppTheme.cardBorderColor)),
            ],
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(bottom: 18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    item.title,
                    style: TextStyle(fontSize: 15, fontWeight: key ? FontWeight.w700 : FontWeight.w600, color: AppTheme.textPrimary),
                  ),
                  if ((item.location ?? '').isNotEmpty)
                    Text(item.location!, style: TextStyle(fontSize: 13, color: AppTheme.textSecondary)),
                  if ((item.notes ?? '').isNotEmpty)
                    Text(item.notes!, style: TextStyle(fontSize: 13, color: AppTheme.textSecondary)),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class EngagementCard extends StatelessWidget {
  final EngagementModel row;

  const EngagementCard({super.key, required this.row});

  ({String label, PillTone tone}) get _status => switch (row.status) {
    'accepted' => (label: 'Potwierdzony', tone: PillTone.success),
    'declined' => (label: 'Odrzucony', tone: PillTone.neutral),
    'cancelled' => (label: 'Odwołany przez organizatora', tone: PillTone.danger),
    _ => (label: 'Oczekuje na odpowiedź', tone: PillTone.warning),
  };

  @override
  Widget build(BuildContext context) {
    final status = _status;
    final start = row.startsAt;
    final inactive = row.status == 'declined' || row.status == 'cancelled';
    return Opacity(
      opacity: inactive ? 0.6 : 1,
      child: AppCard(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                DateBadge(start, highlighted: row.status == 'accepted' && row.isUpcoming),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      StatusPill(status.label, tone: status.tone),
                      const SizedBox(height: 6),
                      Text(
                        row.eventTitle,
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppTheme.textPrimary, height: 1.25),
                      ),
                      if (row.organizationName != null)
                        Text(row.organizationName!, style: TextStyle(fontSize: 13, color: AppTheme.textSecondary)),
                      const SizedBox(height: 4),
                      InfoLine(Icons.music_note_outlined, row.positionTitle),
                      if (start != null)
                        InfoLine(Icons.schedule, '${Fmt.dayShort(start)} · ${row.eventStartTime ?? ''}'),
                      if (row.eventLocation != null) InfoLine(Icons.place_outlined, row.eventLocation!),
                    ],
                  ),
                ),
                Text(
                  Fmt.money(row.fee, row.currency),
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: AppTheme.textPrimary),
                ),
              ],
            ),
            if (row.message?.isNotEmpty == true && row.status == 'sent') ...[
              const SizedBox(height: 12),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: AppTheme.surfaceLight, borderRadius: BorderRadius.circular(10)),
                child: Text('„${row.message!}”', style: TextStyle(fontSize: 13.5, color: AppTheme.textPrimary, fontStyle: FontStyle.italic)),
              ),
            ],
            if (row.status == 'sent') ...[
              if (row.responseDeadline != null) ...[
                const SizedBox(height: 10),
                InfoLine(
                  Icons.hourglass_bottom_rounded,
                  'Odpowiedz do ${Fmt.date(row.responseDeadline!)}, ${Fmt.time(row.responseDeadline!)} (${Fmt.relative(row.responseDeadline!)})',
                  color: row.responseDeadline!.difference(DateTime.now()).inHours < 48 ? AppTheme.danger : AppTheme.textSecondary,
                ),
              ],
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => respondToEngagement(context, row, 'declined'),
                      child: const Text('Odrzuć'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: FilledButton(
                      onPressed: () => respondToEngagement(context, row, 'accepted'),
                      child: const Text('Potwierdzam'),
                    ),
                  ),
                ],
              ),
            ],
            if (row.status == 'accepted') ...[
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => openDayPlan(context, row),
                      icon: const Icon(Icons.view_timeline_outlined, size: 18),
                      label: const Text('Plan i nuty'),
                    ),
                  ),
                  if (row.contractId != null) ...[
                    const SizedBox(width: 10),
                    Expanded(
                      child: row.needsContractAcceptance
                          ? FilledButton.icon(
                              onPressed: () => openContract(context, row.contractId!),
                              icon: const Icon(Icons.draw_outlined, size: 18),
                              label: const Text('Podpisz umowę'),
                            )
                          : OutlinedButton.icon(
                              onPressed: () => openContract(context, row.contractId!),
                              icon: Icon(Icons.verified_outlined, size: 18, color: AppTheme.success),
                              label: const Text('Umowa'),
                            ),
                    ),
                  ],
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}
