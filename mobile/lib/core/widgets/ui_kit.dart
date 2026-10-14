import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../theme/app_theme.dart';

/// Monogram marki — używany zamiast starego logo z obrazka.
class BrandMark extends StatelessWidget {
  final double size;

  const BrandMark({super.key, this.size = 64});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(size * 0.26),
        gradient: const LinearGradient(
          colors: [Color(0xFF0F172A), Color(0xFF1D4ED8)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF1D4ED8).withValues(alpha: 0.25),
            blurRadius: size * 0.3,
            offset: Offset(0, size * 0.1),
          ),
        ],
      ),
      alignment: Alignment.center,
      child: Text(
        'GA',
        style: TextStyle(
          color: Colors.white,
          fontSize: size * 0.38,
          fontWeight: FontWeight.w800,
          letterSpacing: -0.5,
        ),
      ),
    );
  }
}

/// Karta z jednolitą ramką i paddingiem.
class AppCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;
  final Color? color;
  final Color? borderColor;

  const AppCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.onTap,
    this.color,
    this.borderColor,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: color ?? AppTheme.cardColor,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: Container(
          padding: padding,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: borderColor ?? AppTheme.cardBorderColor),
          ),
          child: child,
        ),
      ),
    );
  }
}

class SectionHeader extends StatelessWidget {
  final String title;
  final String? subtitle;
  final Widget? trailing;

  const SectionHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.trailing,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10, top: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w700,
                    color: AppTheme.textPrimary,
                    letterSpacing: -0.2,
                  ),
                ),
                if (subtitle != null) ...[
                  const SizedBox(height: 2),
                  Text(
                    subtitle!,
                    style: TextStyle(
                      fontSize: 13,
                      color: AppTheme.textSecondary,
                    ),
                  ),
                ],
              ],
            ),
          ),
          ?trailing,
        ],
      ),
    );
  }
}

enum PillTone { neutral, info, success, warning, danger }

class StatusPill extends StatelessWidget {
  final String label;
  final PillTone tone;
  final IconData? icon;

  const StatusPill(this.label, {super.key, this.tone = PillTone.neutral, this.icon});

  Color get _color => switch (tone) {
    PillTone.info => AppTheme.primary,
    PillTone.success => AppTheme.success,
    PillTone.warning => AppTheme.warning,
    PillTone.danger => AppTheme.danger,
    PillTone.neutral => AppTheme.textSecondary,
  };

  @override
  Widget build(BuildContext context) {
    final color = _color;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: AppTheme.isDark ? 0.18 : 0.1),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 13, color: color),
            const SizedBox(width: 4),
          ],
          Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}

class EmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String message;
  final Widget? action;

  const EmptyState({
    super.key,
    required this.icon,
    required this.title,
    required this.message,
    this.action,
  });

  @override
  Widget build(BuildContext context) {
    return AppCard(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 28),
      child: Column(
        children: [
          Container(
            width: 52,
            height: 52,
            decoration: BoxDecoration(
              color: AppTheme.primaryLight,
              borderRadius: BorderRadius.circular(14),
            ),
            child: Icon(icon, color: AppTheme.primary, size: 26),
          ),
          const SizedBox(height: 14),
          Text(
            title,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w700,
              color: AppTheme.textPrimary,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            message,
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 14, color: AppTheme.textSecondary, height: 1.4),
          ),
          if (action != null) ...[const SizedBox(height: 16), action!],
        ],
      ),
    );
  }
}

/// Wiersz z ikoną i tekstem, np. „19:00 · Sala Główna”.
class InfoLine extends StatelessWidget {
  final IconData icon;
  final String text;
  final Color? color;

  const InfoLine(this.icon, this.text, {super.key, this.color});

  @override
  Widget build(BuildContext context) {
    final tint = color ?? AppTheme.textSecondary;
    return Padding(
      padding: const EdgeInsets.only(top: 4),
      child: Row(
        children: [
          Icon(icon, size: 15, color: tint),
          const SizedBox(width: 6),
          Expanded(
            child: Text(
              text,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 13.5, color: tint),
            ),
          ),
        ],
      ),
    );
  }
}

/// Blok daty („27 / PAŹ”) na lewej krawędzi kart wydarzeń.
class DateBadge extends StatelessWidget {
  final DateTime? date;
  final bool highlighted;

  const DateBadge(this.date, {super.key, this.highlighted = false});

  @override
  Widget build(BuildContext context) {
    final bg = highlighted ? AppTheme.primary : AppTheme.primaryLight;
    final fg = highlighted ? Colors.white : AppTheme.primary;
    return Container(
      width: 52,
      padding: const EdgeInsets.symmetric(vertical: 8),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(12)),
      child: Column(
        children: [
          Text(
            date == null ? '–' : '${date!.day}',
            style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: fg, height: 1.1),
          ),
          Text(
            date == null ? '' : Fmt.monthShort(date!).toUpperCase(),
            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: fg, letterSpacing: 0.5),
          ),
        ],
      ),
    );
  }
}

/// Formatowanie dat i kwot po polsku.
class Fmt {
  Fmt._();

  static DateTime? parseDate(String? value) =>
      value == null ? null : DateTime.tryParse(value);

  static String monthShort(DateTime date) =>
      DateFormat('MMM', 'pl').format(date).replaceAll('.', '');

  static String dayLong(DateTime date) =>
      DateFormat('EEEE, d MMMM', 'pl').format(date);

  static String dayShort(DateTime date) =>
      DateFormat('EEE, d MMM', 'pl').format(date);

  static String date(DateTime date) => DateFormat('d.MM.yyyy', 'pl').format(date);

  static String time(DateTime date) => DateFormat('HH:mm', 'pl').format(date);

  static String money(double? value, String currency) {
    if (value == null) return 'Stawka do ustalenia';
    return '${NumberFormat.decimalPattern('pl').format(value)} $currency';
  }

  /// Odmiana: 1 termin, 2–4 terminy, 5+ terminów.
  static String plural(int count, String one, String few, String many) {
    if (count == 1) return one;
    final mod10 = count % 10;
    final mod100 = count % 100;
    return mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? few : many;
  }

  /// „za 3 dni”, „za 20 h”, „termin minął”.
  static String relative(DateTime target) {
    final diff = target.difference(DateTime.now());
    if (diff.isNegative) return 'termin minął';
    if (diff.inHours < 24) return 'za ${diff.inHours} h';
    final days = (diff.inHours / 24).round();
    return 'za $days ${days == 1 ? 'dzień' : 'dni'}';
  }

  static String daysUntil(DateTime date) {
    final today = DateTime.now();
    final start = DateTime(today.year, today.month, today.day);
    final days = DateTime(date.year, date.month, date.day).difference(start).inDays;
    if (days == 0) return 'dziś';
    if (days == 1) return 'jutro';
    if (days < 0) return '${-days} dni temu';
    return 'za $days dni';
  }
}
