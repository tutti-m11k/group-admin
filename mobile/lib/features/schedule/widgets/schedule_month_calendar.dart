import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../../core/theme/app_theme.dart';

DateTime _dateOnly(DateTime value) => DateTime(value.year, value.month, value.day);

/// Mini-kalendarz miesiąca: zielone kółko = moje wydarzenia (gra).
class ScheduleMonthCalendar extends StatelessWidget {
  final DateTime focusedMonth;
  final DateTime? selectedDay;
  final Set<DateTime> myEventDays;
  final ValueChanged<DateTime> onMonthChanged;
  final ValueChanged<DateTime> onDaySelected;

  const ScheduleMonthCalendar({
    super.key,
    required this.focusedMonth,
    required this.selectedDay,
    required this.myEventDays,
    required this.onMonthChanged,
    required this.onDaySelected,
  });

  static const _weekdays = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];

  @override
  Widget build(BuildContext context) {
    final monthLabel = DateFormat('MMMM yyyy', 'pl').format(focusedMonth);
    final first = DateTime(focusedMonth.year, focusedMonth.month, 1);
    final daysInMonth = DateTime(focusedMonth.year, focusedMonth.month + 1, 0).day;
    final leading = (first.weekday + 6) % 7; // Monday-first
    final cells = <Widget>[
      for (var i = 0; i < leading; i++) const SizedBox.shrink(),
      for (var day = 1; day <= daysInMonth; day++) _dayCell(DateTime(focusedMonth.year, focusedMonth.month, day)),
    ];

    return Material(
      color: AppTheme.cardColor,
      elevation: 0,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    '${monthLabel[0].toUpperCase()}${monthLabel.substring(1)}',
                    style: TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w700,
                      color: AppTheme.textPrimary,
                    ),
                  ),
                ),
                IconButton(
                  visualDensity: VisualDensity.compact,
                  onPressed: () => onMonthChanged(DateTime(focusedMonth.year, focusedMonth.month - 1)),
                  icon: Icon(Icons.chevron_left, color: AppTheme.textSecondary),
                ),
                IconButton(
                  visualDensity: VisualDensity.compact,
                  onPressed: () => onMonthChanged(DateTime(focusedMonth.year, focusedMonth.month + 1)),
                  icon: Icon(Icons.chevron_right, color: AppTheme.textSecondary),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Row(
              children: [
                for (final label in _weekdays)
                  Expanded(
                    child: Text(
                      label,
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: AppTheme.textSecondary),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 6),
            GridView.count(
              crossAxisCount: 7,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              childAspectRatio: 1.15,
              children: cells,
            ),
          ],
        ),
      ),
    );
  }

  Widget _dayCell(DateTime day) {
    final key = _dateOnly(day);
    final mine = myEventDays.contains(key);
    final selected = selectedDay != null && _dateOnly(selectedDay!) == key;
    final today = _dateOnly(DateTime.now()) == key;

    Color bg = Colors.transparent;
    Color fg = AppTheme.textSecondary;
    if (mine) {
      bg = AppTheme.mint;
      fg = AppTheme.textOnColor(AppTheme.mint);
    } else if (selected) {
      bg = AppTheme.primaryLight;
      fg = AppTheme.primary;
    } else if (today) {
      fg = AppTheme.primary;
    }

    return InkWell(
      onTap: () => onDaySelected(key),
      customBorder: const CircleBorder(),
      child: Center(
        child: Container(
          width: 36,
          height: 36,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: bg,
            shape: BoxShape.circle,
            border: selected && !mine ? Border.all(color: AppTheme.primary, width: 1.5) : null,
          ),
          child: Text(
            '${day.day}',
            style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: fg),
          ),
        ),
      ),
    );
  }
}

/// Pasek otwierający kalendarz od góry.
class ScheduleCalendarToggle extends StatelessWidget {
  final bool open;
  final DateTime? selectedDay;
  final VoidCallback onToggle;

  const ScheduleCalendarToggle({
    super.key,
    required this.open,
    required this.selectedDay,
    required this.onToggle,
  });

  @override
  Widget build(BuildContext context) {
    final label = selectedDay == null
        ? 'Kalendarz'
        : DateFormat('d MMMM yyyy', 'pl').format(selectedDay!);
    return Material(
      color: AppTheme.background,
      child: InkWell(
        onTap: onToggle,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 12, 8),
          child: Row(
            children: [
              Icon(Icons.calendar_month_outlined, size: 20, color: AppTheme.primary),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  label,
                  style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600, color: AppTheme.textPrimary),
                ),
              ),
              Icon(
                open ? Icons.expand_less : Icons.expand_more,
                color: AppTheme.textSecondary,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
