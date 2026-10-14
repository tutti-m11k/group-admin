import 'package:flutter/material.dart';

import '../../sheet_music/screens/sheet_reader_screen.dart';
import '../../sheet_music/services/sheet_music_repository.dart';
import '../models/workforce_models.dart';
import '../services/contract_pdf.dart';

/// „Pokaż PDF” przy umowie wysłanej lub zaakceptowanej: otwiera dokument
/// w czytniku pdfrx bez zapisywania go na stałe na urządzeniu.
class ContractPdfButton extends StatelessWidget {
  final ContractModel contract;
  final ContractPdfDownloader? downloader;

  /// Podmiana otwierania (testy widżetów nie renderują natywnego PDFium).
  final void Function(BuildContext context, Widget reader)? onOpen;

  const ContractPdfButton({super.key, required this.contract, this.downloader, this.onOpen});

  static bool isAvailable(ContractModel contract) => contract.status == 'accepted' || contract.status == 'sent';

  Widget buildReader() {
    final pdf = downloader ?? ContractPdfDownloader();
    return SheetReaderScreen(
      title: 'Umowa · wersja ${contract.version}',
      subtitle: contract.status == 'accepted' ? 'zaakceptowana' : 'do akceptacji',
      keepAwake: false,
      load: () async => SheetFile(await pdf.download(contract.id)),
      onClose: (sheet) => ContractPdfDownloader.discard(sheet.file),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (!isAvailable(contract)) return const SizedBox.shrink();
    return OutlinedButton.icon(
      icon: const Icon(Icons.picture_as_pdf_outlined),
      label: const Text('Pokaż PDF'),
      onPressed: () {
        final reader = buildReader();
        if (onOpen != null) {
          onOpen!(context, reader);
        } else {
          Navigator.of(context).push(MaterialPageRoute(fullscreenDialog: true, builder: (_) => reader));
        }
      },
    );
  }
}
