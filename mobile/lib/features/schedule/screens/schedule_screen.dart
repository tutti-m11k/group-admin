import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../core/network/api_client.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/ui_kit.dart';
import '../services/schedule_api.dart';
import '../widgets/schedule_month_calendar.dart';

DateTime _dateOnly(DateTime value) => DateTime(value.year, value.month, value.day);

String _when(DateTime? date, String? time) => [if (date != null) Fmt.dayShort(date), ?time].join(', ');

String _errorText(Object error) => error is ApiException ? error.message : 'Nie udało się połączyć z serwerem.';

String _placeLabel(ScheduleItem item) {
  final parts = <String>[
    if (item.venueName != null && item.venueName!.isNotEmpty) item.venueName!,
    if (item.facilityName != null && item.facilityName!.isNotEmpty) item.facilityName!,
    if (item.location != null && item.location!.isNotEmpty) item.location!,
    if (item.city != null && item.city!.isNotEmpty) item.city!,
  ];
  return parts.isEmpty ? 'Miejsce do uzupełnienia' : parts.first;
}

/// Próby + koncert (ten sam `parent` / id koncertu) = jedna sekcja w grafiku.
class _ScheduleGroup {
  final int key;
  final List<ScheduleItem> events;

  const _ScheduleGroup({required this.key, required this.events});

  ScheduleItem get first => events.first;
  ScheduleItem get last => events.last;
  bool get canExpand => events.length > 1;
  bool get isPlaying => events.any((event) => event.isPlaying);

  /// Tytuł sekcji = koncert, bez prefiksu „Próba — …”.
  ScheduleItem get concert {
    for (var i = events.length - 1; i >= 0; i--) {
      if (events[i].parentEventId == null) return events[i];
    }
    return last;
  }

  String get title => concert.title.replaceFirst(RegExp(r'^Próba\s*[—–-]\s*'), '');
}

String _eventKind(ScheduleItem item) {
  final type = item.eventType ?? '';
  if (type.contains('dress')) return 'Próba generalna';
  if (type.contains('tutti')) return 'Próba tutti';
  if (type.contains('section')) return 'Próba sekcyjna';
  if (type.contains('rehearsal')) return 'Próba';
  if (type == 'concert' || item.parentEventId == null) return 'Koncert';
  return 'Wydarzenie';
}

List<_ScheduleGroup> _groupByConcert(List<ScheduleItem> items) {
  final buckets = <int, List<ScheduleItem>>{};
  for (final item in items) {
    final key = item.parentEventId ?? item.id;
    buckets.putIfAbsent(key, () => []).add(item);
  }
  final groups = <_ScheduleGroup>[];
  for (final entry in buckets.entries) {
    final events = [...entry.value]..sort((a, b) {
      final byDate = (a.date ?? DateTime(0)).compareTo(b.date ?? DateTime(0));
      if (byDate != 0) return byDate;
      return (a.startTime ?? '').compareTo(b.startTime ?? '');
    });
    final hasConcert = events.any((event) => event.parentEventId == null);
    // Bez koncertu w liście nie sklejaj prób w sekcję (tytuł byłby z próby).
    if (!hasConcert && events.length > 1) {
      for (final event in events) {
        groups.add(_ScheduleGroup(key: event.id, events: [event]));
      }
      continue;
    }
    groups.add(_ScheduleGroup(key: entry.key, events: events));
  }
  groups.sort((a, b) {
    final byDate = (a.first.date ?? DateTime(0)).compareTo(b.first.date ?? DateTime(0));
    if (byDate != 0) return byDate;
    return (a.first.startTime ?? '').compareTo(b.first.startTime ?? '');
  });
  return groups;
}

/// Zakładka Grafik: koncerty w których grasz + szare (data + program) dla reszty orkiestry.
class ScheduleScreen extends StatefulWidget {
  final ScheduleApi api;

  const ScheduleScreen({super.key, this.api = const HttpScheduleApi()});

  @override
  State<ScheduleScreen> createState() => _ScheduleScreenState();
}

class _ScheduleScreenState extends State<ScheduleScreen> {
  List<ScheduleItem>? _items;
  String? _error;
  final Set<int> _expanded = {};
  final ScrollController _scrollController = ScrollController();
  final Map<int, GlobalKey> _groupKeys = {};
  bool _calendarOpen = false;
  DateTime _focusedMonth = DateTime(DateTime.now().year, DateTime.now().month);
  DateTime? _selectedDay;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final now = DateTime.now();
      final from = DateTime(now.year, now.month, 1).subtract(const Duration(days: 14));
      final to = DateTime(now.year + 1, now.month, now.day);
      final items = await widget.api.list(from: from, to: to);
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

  Set<DateTime> _myEventDays(List<ScheduleItem> items) => {
        for (final item in items)
          if (item.isPlaying && item.date != null) _dateOnly(item.date!),
      };

  void _open(ScheduleItem item) {
    if (!item.isPlaying) return;
    context.push('/dashboard/schedule/${item.id}');
  }

  void _toggle(int key) {
    setState(() {
      if (_expanded.contains(key)) {
        _expanded.remove(key);
      } else {
        _expanded.add(key);
      }
    });
  }

  GlobalKey _keyFor(int groupKey) => _groupKeys.putIfAbsent(groupKey, GlobalKey.new);

  void _selectDay(DateTime day, List<_ScheduleGroup> groups) {
    setState(() {
      _selectedDay = day;
      _focusedMonth = DateTime(day.year, day.month);
      _calendarOpen = false;
    });
    _ScheduleGroup? match;
    for (final group in groups) {
      if (group.events.any((event) => event.date != null && _dateOnly(event.date!) == day)) {
        match = group;
        break;
      }
    }
    if (match == null) return;
    final groupKey = match.key;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final target = _keyFor(groupKey).currentContext;
      if (target == null) return;
      Scrollable.ensureVisible(
        target,
        duration: const Duration(milliseconds: 280),
        curve: Curves.easeOutCubic,
        alignment: 0.08,
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final items = _items;
    final groups = items == null ? const <_ScheduleGroup>[] : _groupByConcert(items);
    final myDays = items == null ? <DateTime>{} : _myEventDays(items);
    return Column(
      children: [
        ScheduleCalendarToggle(
          open: _calendarOpen,
          selectedDay: _selectedDay,
          onToggle: () => setState(() => _calendarOpen = !_calendarOpen),
        ),
        AnimatedSize(
          duration: const Duration(milliseconds: 240),
          curve: Curves.easeOutCubic,
          alignment: Alignment.topCenter,
          child: _calendarOpen
              ? Column(
                  children: [
                    ScheduleMonthCalendar(
                      focusedMonth: _focusedMonth,
                      selectedDay: _selectedDay,
                      myEventDays: myDays,
                      onMonthChanged: (month) => setState(() => _focusedMonth = month),
                      onDaySelected: (day) => _selectDay(day, groups),
                    ),
                    Divider(height: 1, color: AppTheme.cardBorderColor),
                  ],
                )
              : const SizedBox.shrink(),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: _load,
            child: ListView(
              controller: _scrollController,
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
              children: [
                if (_error != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: AppCard(child: Text(_error!, style: TextStyle(color: AppTheme.danger))),
                  ),
                if (items == null && _error == null)
                  const Padding(padding: EdgeInsets.all(32), child: Center(child: CircularProgressIndicator()))
                else if (items != null && items.isEmpty)
                  const EmptyState(
                    icon: Icons.calendar_month_outlined,
                    title: 'Brak wydarzeń w grafiku',
                    message: 'Gdy sezon zostanie opublikowany, pojawią się tu koncerty i próby.',
                  )
                else ...[
                  for (final group in groups)
                    KeyedSubtree(
                      key: _keyFor(group.key),
                      child: _ScheduleGroupCard(
                        group: group,
                        expanded: _expanded.contains(group.key),
                        onToggle: group.canExpand ? () => _toggle(group.key) : null,
                        onOpen: _open,
                      ),
                    ),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _ScheduleGroupCard extends StatelessWidget {
  final _ScheduleGroup group;
  final bool expanded;
  final VoidCallback? onToggle;
  final void Function(ScheduleItem item) onOpen;

  const _ScheduleGroupCard({
    required this.group,
    required this.expanded,
    required this.onToggle,
    required this.onOpen,
  });

  @override
  Widget build(BuildContext context) {
    final muted = !group.isPlaying;
    final titleColor = muted ? AppTheme.textSecondary : AppTheme.textPrimary;
    final visible = !group.canExpand || expanded ? group.events : [group.first, group.last];
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Opacity(
        opacity: muted ? 0.72 : 1,
        child: AppCard(
          color: muted ? AppTheme.surfaceLight : null,
          borderColor: muted ? AppTheme.cardBorderColor.withValues(alpha: 0.7) : null,
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                group.title,
                style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w700, color: titleColor),
              ),
              if (!group.isPlaying &&
                  group.concert.programSummary != null &&
                  group.concert.programSummary!.isNotEmpty) ...[
                const SizedBox(height: 4),
                InfoLine(
                  Icons.music_note_outlined,
                  group.concert.programSummary!,
                  color: AppTheme.textSecondary,
                ),
              ],
              const SizedBox(height: 10),
              for (var i = 0; i < visible.length; i++) ...[
                if (i > 0 && group.canExpand && !expanded)
                  _ExpandHint(expanded: false, onTap: onToggle!),
                if (i > 0 && (expanded || !group.canExpand))
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Divider(height: 1, color: AppTheme.cardBorderColor.withValues(alpha: 0.8)),
                  ),
                _EventRow(
                  item: visible[i],
                  showProgram: group.isPlaying && visible[i].parentEventId == null,
                  onTap: visible[i].isPlaying ? () => onOpen(visible[i]) : null,
                ),
              ],
              if (group.canExpand && expanded)
                _ExpandHint(expanded: true, onTap: onToggle!),
            ],
          ),
        ),
      ),
    );
  }
}

class _ExpandHint extends StatelessWidget {
  final bool expanded;
  final VoidCallback onTap;

  const _ExpandHint({required this.expanded, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(20),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 6),
        child: Row(
          children: [
            const SizedBox(width: 52),
            const SizedBox(width: 14),
            Icon(
              expanded ? Icons.expand_less : Icons.unfold_more,
              size: 22,
              color: AppTheme.primary,
            ),
            const SizedBox(width: 6),
            Text(
              expanded ? 'Zwiń' : 'Więcej wydarzeń',
              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppTheme.primary),
            ),
          ],
        ),
      ),
    );
  }
}

class _EventRow extends StatelessWidget {
  final ScheduleItem item;
  final bool showProgram;
  final VoidCallback? onTap;

  const _EventRow({required this.item, required this.showProgram, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final muted = !item.isPlaying;
    final kindColor = muted ? AppTheme.textSecondary : AppTheme.textPrimary;
    final lineColor = muted ? AppTheme.textSecondary.withValues(alpha: 0.85) : null;
    final content = Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        DateBadge(item.date, highlighted: item.isPlaying),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                _eventKind(item),
                style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700, color: kindColor),
              ),
              if (item.isPlaying) ...[
                if (item.startTime != null && item.startTime!.isNotEmpty)
                  InfoLine(Icons.schedule, item.startTime!, color: lineColor),
                InfoLine(Icons.place_outlined, _placeLabel(item), color: lineColor),
                if (item.dressCode != null && item.dressCode!.isNotEmpty)
                  InfoLine(Icons.checkroom_outlined, item.dressCode!, color: lineColor),
                if (showProgram && item.programSummary != null && item.programSummary!.isNotEmpty)
                  InfoLine(Icons.music_note_outlined, item.programSummary!, color: lineColor),
              ],
            ],
          ),
        ),
      ],
    );
    if (onTap == null) return content;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: content,
    );
  }
}

class ScheduleEventScreen extends StatefulWidget {
  final int eventId;
  final ScheduleApi api;

  const ScheduleEventScreen({super.key, required this.eventId, this.api = const HttpScheduleApi()});

  @override
  State<ScheduleEventScreen> createState() => _ScheduleEventScreenState();
}

class _ScheduleEventScreenState extends State<ScheduleEventScreen> {
  ScheduleDetail? _detail;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final detail = await widget.api.detail(widget.eventId);
      if (!mounted) return;
      setState(() {
        _detail = detail;
        _error = null;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = _errorText(error));
    }
  }

  @override
  Widget build(BuildContext context) {
    final detail = _detail;
    final event = detail?.event;
    return Scaffold(
      appBar: AppBar(title: Text(event?.title ?? 'Wydarzenie')),
      body: detail == null
          ? Center(
              child: _error != null
                  ? Padding(
                      padding: const EdgeInsets.all(24),
                      child: Text(_error!, textAlign: TextAlign.center, style: TextStyle(color: AppTheme.danger)),
                    )
                  : const CircularProgressIndicator(),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
              children: [
                AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(event!.title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                      const SizedBox(height: 10),
                      InfoLine(Icons.schedule, _when(event.date, event.startTime)),
                      if (event.endTime != null) InfoLine(Icons.timelapse_outlined, 'Do ${event.endTime}'),
                      InfoLine(Icons.place_outlined, _placeLabel(event)),
                      if (event.address != null && event.address!.isNotEmpty)
                        InfoLine(Icons.location_on_outlined, event.address!),
                      if (event.departureTime != null)
                        InfoLine(Icons.directions_bus_outlined, 'Wyjazd ${event.departureTime}'),
                      if (event.dressCode != null && event.dressCode!.isNotEmpty)
                        InfoLine(Icons.checkroom_outlined, event.dressCode!),
                      if (detail.series != null && detail.series!.isNotEmpty)
                        InfoLine(Icons.album_outlined, detail.series!),
                    ],
                  ),
                ),
                if (detail.program.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  const SectionHeader(title: 'Program'),
                  AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        for (var i = 0; i < detail.program.length; i++) ...[
                          if (i > 0) const Divider(height: 20),
                          Text(
                            detail.program[i].label,
                            style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600),
                          ),
                          if (detail.program[i].durationMin != null)
                            Text(
                              '${detail.program[i].durationMin} min',
                              style: TextStyle(fontSize: 13, color: AppTheme.textSecondary),
                            ),
                        ],
                      ],
                    ),
                  ),
                ] else if (event.programSummary != null && event.programSummary!.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  const SectionHeader(title: 'Program'),
                  AppCard(child: Text(event.programSummary!)),
                ],
                if (detail.description != null && detail.description!.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  const SectionHeader(title: 'Opis'),
                  AppCard(child: Text(detail.description!)),
                ],
              ],
            ),
    );
  }
}
