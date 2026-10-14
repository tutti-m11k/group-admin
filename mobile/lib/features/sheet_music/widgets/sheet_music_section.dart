import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/widgets/ui_kit.dart';
import '../models/sheet_material.dart';
import '../screens/sheet_reader_screen.dart';
import '../services/sheet_music_repository.dart';

/// Lista „Nuty” w szczegółach angażu (wydarzenia).
class SheetMusicSection extends StatefulWidget {
  final int eventId;

  const SheetMusicSection({super.key, required this.eventId});

  @override
  State<SheetMusicSection> createState() => _SheetMusicSectionState();
}

class _SheetMusicSectionState extends State<SheetMusicSection> {
  late final SheetMusicRepository _repository = context.read<SheetMusicRepository>();
  late Future<SheetListing> _listing = _repository.listForEvent(widget.eventId);

  Future<void> _open(SheetMaterial material) async {
    await Navigator.of(context).push(
      MaterialPageRoute(
        fullscreenDialog: true,
        builder: (_) => SheetReaderScreen(
          title: material.title,
          subtitle: material.targetSection,
          load: () => _repository.obtainFile(material),
        ),
      ),
    );
    // Po otwarciu pliku odświeżamy znacznik „na urządzeniu”.
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<SheetListing>(
      future: _listing,
      builder: (context, snapshot) {
        final listing = snapshot.data;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SectionHeader(title: 'Nuty', subtitle: listing?.offline == true ? 'Offline — ostatnio pobrana lista' : null),
            if (snapshot.connectionState != ConnectionState.done)
              const Padding(padding: EdgeInsets.all(16), child: Center(child: CircularProgressIndicator()))
            else if (snapshot.hasError)
              AppCard(
                onTap: () => setState(() => _listing = _repository.listForEvent(widget.eventId)),
                child: Row(
                  children: [
                    Icon(Icons.cloud_off_outlined, color: AppTheme.textSecondary),
                    const SizedBox(width: 12),
                    Expanded(child: Text('Nie udało się pobrać nut. Dotknij, aby spróbować ponownie.', style: TextStyle(color: AppTheme.textSecondary))),
                  ],
                ),
              )
            else if (listing!.materials.isEmpty)
              AppCard(
                child: Text('Organizator nie udostępnił jeszcze nut do tego koncertu.', style: TextStyle(color: AppTheme.textSecondary)),
              )
            else
              AppCard(
                padding: EdgeInsets.zero,
                child: Column(
                  children: [
                    for (final material in listing.materials)
                      ListTile(
                        onTap: () => _open(material),
                        leading: Icon(Icons.library_music_outlined, color: AppTheme.primary),
                        title: Text(material.title, style: TextStyle(fontWeight: FontWeight.w600, color: AppTheme.textPrimary)),
                        subtitle: Text(
                          [
                            material.targetSection ?? 'Cały skład',
                            if (material.pageCount != null) '${material.pageCount} str.',
                          ].join(' · '),
                          style: TextStyle(fontSize: 12.5, color: AppTheme.textSecondary),
                        ),
                        trailing: FutureBuilder<bool>(
                          future: _repository.hasLocalCopy(material),
                          builder: (context, local) => Icon(
                            local.data == true ? Icons.offline_pin : Icons.chevron_right,
                            color: local.data == true ? AppTheme.success : AppTheme.textSecondary,
                          ),
                        ),
                      ),
                  ],
                ),
              ),
          ],
        );
      },
    );
  }
}
