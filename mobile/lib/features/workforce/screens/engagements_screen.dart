import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/widgets/ui_kit.dart';
import '../models/workforce_models.dart';
import '../services/workforce_service.dart';
import '../widgets/engagement_widgets.dart';

enum _Filter { pending, upcoming, archive }

class EngagementsScreen extends StatefulWidget {
  const EngagementsScreen({super.key});

  @override
  State<EngagementsScreen> createState() => _EngagementsScreenState();
}

class _EngagementsScreenState extends State<EngagementsScreen> {
  _Filter? _filter;

  List<EngagementModel> _rows(List<EngagementModel> all, _Filter filter) {
    final rows = switch (filter) {
      _Filter.pending => all.where((row) => row.status == 'sent'),
      _Filter.upcoming => all.where((row) => row.status == 'accepted' && row.isUpcoming),
      _Filter.archive => all.where((row) => row.status == 'declined' || row.status == 'cancelled' || (row.status == 'accepted' && !row.isUpcoming)),
    }.toList();
    rows.sort((a, b) {
      final left = a.startsAt ?? DateTime(2100);
      final right = b.startsAt ?? DateTime(2100);
      return filter == _Filter.archive ? right.compareTo(left) : left.compareTo(right);
    });
    return rows;
  }

  @override
  Widget build(BuildContext context) {
    final service = context.watch<WorkforceService>();
    final counts = {for (final filter in _Filter.values) filter: _rows(service.engagements, filter).length};
    // Domyślnie pokazujemy propozycje do decyzji, a gdy ich brak — nadchodzące.
    final filter = _filter ?? (counts[_Filter.pending]! > 0 ? _Filter.pending : _Filter.upcoming);
    final rows = _rows(service.engagements, filter);
    const labels = {
      _Filter.pending: 'Do decyzji',
      _Filter.upcoming: 'Nadchodzące',
      _Filter.archive: 'Archiwum',
    };

    return RefreshIndicator(
      onRefresh: service.loadAll,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                for (final option in _Filter.values)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text('${labels[option]} · ${counts[option]}'),
                      selected: option == filter,
                      showCheckmark: false,
                      onSelected: (_) => setState(() => _filter = option),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          if (service.loading && service.engagements.isEmpty)
            const Padding(padding: EdgeInsets.all(32), child: Center(child: CircularProgressIndicator()))
          else if (rows.isEmpty)
            EmptyState(
              icon: filter == _Filter.archive ? Icons.inventory_2_outlined : Icons.work_outline,
              title: switch (filter) {
                _Filter.pending => 'Brak propozycji do decyzji',
                _Filter.upcoming => 'Brak nadchodzących koncertów',
                _Filter.archive => 'Archiwum jest puste',
              },
              message: service.profile == null
                  ? 'Uzupełnij wizytówkę w zakładce Profil — organizatorzy znajdą Cię po instrumencie i mieście.'
                  : 'Nowe propozycje angażu pojawią się tutaj razem z powiadomieniem.',
            )
          else
            for (final row in rows)
              Padding(padding: const EdgeInsets.only(bottom: 12), child: EngagementCard(row: row)),
        ],
      ),
    );
  }
}
