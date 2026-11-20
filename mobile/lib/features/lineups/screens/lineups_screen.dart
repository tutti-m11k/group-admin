import 'package:flutter/material.dart';

import '../../../core/network/api_client.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/ui_kit.dart';
import '../services/lineup_api.dart';

String _when(DateTime? date, String? time) => [if (date != null) Fmt.dayShort(date), ?time].join(', ');

String _errorText(Object error) => error is ApiException ? error.message : 'Nie udało się połączyć z serwerem.';

/// Zakładka Składy: wydarzenia, na które kierownik sekcji (albo inspektor) zgłasza skład.
class LineupsScreen extends StatefulWidget {
  final LineupApi api;

  const LineupsScreen({super.key, this.api = const HttpLineupApi()});

  @override
  State<LineupsScreen> createState() => _LineupsScreenState();
}

class _LineupsScreenState extends State<LineupsScreen> {
  List<LineupItem>? _items;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final items = await widget.api.mine();
      if (!mounted) return;
      setState(() {
        _items = items;
        _error = null;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = _errorText(error));
    }
  }

  Future<void> _open(LineupItem item) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => LineupEventScreen(eventId: item.eventId, sectionId: item.sectionId, api: widget.api),
      ),
    );
    await _load();
  }

  @override
  Widget build(BuildContext context) {
    final items = _items;
    final todo = items?.where((item) => item.needsAction).toList() ?? [];
    final rest = items?.where((item) => !item.needsAction).toList() ?? [];
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          if (_error != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: AppCard(
                child: Text(_error!, style: TextStyle(color: AppTheme.danger)),
              ),
            ),
          if (items == null && _error == null)
            const Padding(padding: EdgeInsets.all(32), child: Center(child: CircularProgressIndicator()))
          else if (items != null && items.isEmpty)
            const EmptyState(
              icon: Icons.groups_outlined,
              title: 'Brak składów do zgłoszenia',
              message: 'Gdy inspektor ustali wymagania koncertu w opublikowanym sezonie, wydarzenie pojawi się tutaj.',
            )
          else ...[
            if (todo.isNotEmpty) ...[
              SectionHeader(title: 'Do zgłoszenia', subtitle: '${todo.length} ${Fmt.plural(todo.length, 'skład', 'składy', 'składów')}'),
              for (final item in todo) _LineupCard(item: item, onTap: () => _open(item)),
            ],
            if (rest.isNotEmpty) ...[
              const SectionHeader(title: 'Zgłoszone i opublikowane'),
              for (final item in rest) _LineupCard(item: item, onTap: () => _open(item)),
            ],
          ],
        ],
      ),
    );
  }
}

class _LineupCard extends StatelessWidget {
  final LineupItem item;
  final VoidCallback onTap;

  const _LineupCard({required this.item, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final missing = item.requiredCount - item.filled;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: AppCard(
        onTap: onTap,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            DateBadge(item.date, highlighted: item.needsAction),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(item.title, style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w700, color: AppTheme.textPrimary)),
                  InfoLine(Icons.schedule, _when(item.date, item.startTime)),
                  InfoLine(Icons.groups_outlined, '${item.sectionName} · ${item.filled} z ${item.requiredCount}'),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      StatusPill(lineupStatusLabels[item.status] ?? item.status, tone: lineupStatusTone(item.status)),
                      if (item.needsAction && item.note != null) const StatusPill('Do poprawy', tone: PillTone.danger),
                      if (item.needsAction && missing > 0) StatusPill('brakuje $missing', tone: PillTone.warning),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Skład sekcji na wydarzenie. Z linku `groupadmin://lineups/{event_id}` przychodzi bez sekcji:
/// wtedy bierzemy sekcje tego wydarzenia z „moich składów”.
class LineupEventScreen extends StatefulWidget {
  final int eventId;
  final int? sectionId;
  final LineupApi api;

  const LineupEventScreen({super.key, required this.eventId, this.sectionId, this.api = const HttpLineupApi()});

  @override
  State<LineupEventScreen> createState() => _LineupEventScreenState();
}

class _LineupEventScreenState extends State<LineupEventScreen> {
  List<LineupItem>? _sections;
  int? _sectionId;
  LineupDetail? _detail;
  List<int>? _selected;
  String? _error;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _sectionId = widget.sectionId;
    _start();
  }

  Future<void> _start() async {
    try {
      if (_sectionId == null) {
        final sections = (await widget.api.mine()).where((item) => item.eventId == widget.eventId).toList();
        if (!mounted) return;
        setState(() => _sections = sections);
        if (sections.isEmpty) return;
        _sectionId = sections.first.sectionId;
      }
      await _loadSection();
    } catch (error) {
      if (mounted) setState(() => _error = _errorText(error));
    }
  }

  Future<void> _loadSection() async {
    final detail = await widget.api.section(widget.eventId, _sectionId!);
    if (!mounted) return;
    setState(() {
      _detail = detail;
      _selected = null;
      _error = null;
    });
  }

  Future<void> _selectSection(int sectionId) async {
    setState(() {
      _sectionId = sectionId;
      _detail = null;
    });
    try {
      await _loadSection();
    } catch (error) {
      if (mounted) setState(() => _error = _errorText(error));
    }
  }

  Future<void> _run(Future<LineupDetail> Function() action, String message) async {
    setState(() => _busy = true);
    try {
      final detail = await action();
      if (!mounted) return;
      setState(() {
        _detail = detail;
        _selected = null;
      });
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(_errorText(error))));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  List<int> get _chosen => _selected ?? [for (final member in _detail!.members) member.staffId];

  void _toggle(int staffId) {
    final chosen = [..._chosen];
    chosen.contains(staffId) ? chosen.remove(staffId) : chosen.add(staffId);
    setState(() => _selected = chosen);
  }

  Future<void> _submit() async {
    final detail = _detail!;
    final chosen = _chosen;
    await _run(() async {
      if (_selected != null) await widget.api.saveMembers(detail.eventId, detail.sectionId, chosen);
      return widget.api.submit(detail.eventId, detail.sectionId);
    }, 'Skład zgłoszony do inspektora');
  }

  @override
  Widget build(BuildContext context) {
    final detail = _detail;
    return Scaffold(
      appBar: AppBar(title: Text(detail?.title ?? 'Skład')),
      body: _body(detail),
      bottomNavigationBar: detail != null && detail.canEdit ? _actions(detail) : null,
    );
  }

  Widget _body(LineupDetail? detail) {
    if (_error != null && detail == null) {
      return ListView(padding: const EdgeInsets.all(16), children: [
        EmptyState(icon: Icons.error_outline, title: 'Nie udało się wczytać składu', message: _error!),
      ]);
    }
    if (_sections != null && _sections!.isEmpty) {
      return ListView(padding: const EdgeInsets.all(16), children: const [
        EmptyState(
          icon: Icons.groups_outlined,
          title: 'Brak składu do zgłoszenia',
          message: 'To wydarzenie nie ma składu Twojej sekcji albo sezon nie jest jeszcze opublikowany.',
        ),
      ]);
    }
    if (detail == null) return const Center(child: CircularProgressIndicator());

    final everyone = [...detail.members, ...detail.candidates];
    final chosen = _chosen;
    final byId = {for (final person in everyone) person.staffId: person};
    final chosenPeople = [for (final id in chosen) ?byId[id]];
    final others = everyone.where((person) => !chosen.contains(person.staffId)).toList()
      ..sort((a, b) => a.fullName.compareTo(b.fullName));
    final absent = chosenPeople.where((person) => person.absent).length;
    final missing = detail.requiredCount - chosen.length;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        if (_sections != null && _sections!.length > 1)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final section in _sections!)
                  ChoiceChip(
                    label: Text(section.sectionName),
                    selected: section.sectionId == detail.sectionId,
                    showCheckmark: false,
                    onSelected: (_) => _selectSection(section.sectionId),
                  ),
              ],
            ),
          ),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(detail.sectionName, style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: AppTheme.textPrimary)),
              InfoLine(Icons.schedule, _when(detail.date, detail.startTime)),
              const SizedBox(height: 10),
              Wrap(spacing: 6, runSpacing: 6, children: [
                StatusPill(lineupStatusLabels[detail.status] ?? detail.status, tone: lineupStatusTone(detail.status)),
                StatusPill('${chosen.length} z ${detail.requiredCount}'),
                if (missing > 0) StatusPill('brakuje $missing', tone: PillTone.warning),
              ]),
              if (detail.note != null && detail.status == 'draft') ...[
                const SizedBox(height: 12),
                Text('Do poprawy: ${detail.note}', style: TextStyle(color: AppTheme.danger, fontWeight: FontWeight.w600)),
              ],
              if (absent > 0) ...[
                const SizedBox(height: 12),
                Text(
                  '$absent ${Fmt.plural(absent, 'osoba ma', 'osoby mają', 'osób ma')} zgłoszoną nieobecność w tym terminie. '
                  'Skład można zgłosić, inspektor zobaczy ostrzeżenie.',
                  style: TextStyle(color: AppTheme.warning, fontSize: 13.5),
                ),
              ],
              if (!detail.canEdit) ...[
                const SizedBox(height: 12),
                Text(
                  detail.status == 'submitted' || detail.status == 'approved'
                      ? 'Skład czeka na decyzję inspektora.'
                      : 'Ten skład możesz tylko przeglądać.',
                  style: TextStyle(color: AppTheme.textSecondary, fontSize: 13.5),
                ),
              ] else if (detail.status == 'published') ...[
                const SizedBox(height: 12),
                Text(
                  'Zmiana osób cofa skład do przygotowania i wymaga ponownego zgłoszenia.',
                  style: TextStyle(color: AppTheme.textSecondary, fontSize: 13.5),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 16),
        SectionHeader(title: 'W składzie', subtitle: chosenPeople.isEmpty ? 'Zaznacz osoby z listy poniżej.' : null),
        for (final person in chosenPeople) _PersonTile(person: person, selected: true, enabled: detail.canEdit && !_busy, onTap: () => _toggle(person.staffId)),
        if (detail.canEdit && others.isNotEmpty) ...[
          const SizedBox(height: 12),
          const SectionHeader(title: 'Pozostali w sekcji'),
          for (final person in others) _PersonTile(person: person, selected: false, enabled: !_busy, onTap: () => _toggle(person.staffId)),
        ],
      ],
    );
  }

  Widget _actions(LineupDetail detail) {
    final dirty = _selected != null;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
        child: Row(
          children: [
            if (dirty)
              Expanded(
                child: OutlinedButton(
                  onPressed: _busy ? null : () => _run(() => widget.api.saveMembers(detail.eventId, detail.sectionId, _chosen), 'Skład zapisany'),
                  child: const Text('Zapisz'),
                ),
              ),
            if (dirty && detail.canSubmit) const SizedBox(width: 12),
            if (detail.canSubmit || (detail.status == 'published' && dirty))
              Expanded(
                child: FilledButton(
                  onPressed: _busy || _chosen.isEmpty ? null : _submit,
                  child: const Text('Zgłoś skład'),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _PersonTile extends StatelessWidget {
  final LineupPerson person;
  final bool selected;
  final bool enabled;
  final VoidCallback onTap;

  const _PersonTile({required this.person, required this.selected, required this.enabled, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return CheckboxListTile(
      value: selected,
      onChanged: enabled ? (_) => onTap() : null,
      contentPadding: EdgeInsets.zero,
      controlAffinity: ListTileControlAffinity.leading,
      title: Text(person.fullName),
      subtitle: person.position == null ? null : Text(_positionLabel(person.position!)),
      secondary: person.absent ? const StatusPill('nieobecność', tone: PillTone.warning) : null,
    );
  }
}

String _positionLabel(String position) => switch (position) {
  'concertmaster' => 'koncertmistrz',
  'assistant_concertmaster' => 'z-ca koncertmistrza',
  'principal' => 'prowadzący',
  _ => position,
};
