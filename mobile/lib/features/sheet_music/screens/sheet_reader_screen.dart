import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:pdfrx/pdfrx.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../../../core/network/api_client.dart';
import '../services/sheet_music_repository.dart';
import '../widgets/page_turner.dart';

/// Pełnoekranowy podgląd PDF (nuty, umowy): strony obok siebie, każda
/// dopasowana do ekranu, przewracane tapnięciem w krawędź albo pedałem/klawiaturą.
class SheetReaderScreen extends StatefulWidget {
  final String title;
  final String? subtitle;
  final Future<SheetFile> Function() load;

  /// Wywoływane po zamknięciu podglądu, np. aby usunąć plik tymczasowy.
  final Future<void> Function(SheetFile file)? onClose;

  /// Blokada wygaszania ekranu — potrzebna przy graniu z nut.
  final bool keepAwake;

  const SheetReaderScreen({
    super.key,
    required this.title,
    this.subtitle,
    required this.load,
    this.onClose,
    this.keepAwake = true,
  });

  @override
  State<SheetReaderScreen> createState() => _SheetReaderScreenState();
}

class _SheetReaderScreenState extends State<SheetReaderScreen> {
  final _controller = PdfViewerController();
  late Future<SheetFile> _file = widget.load();
  int _page = 1;
  int _pageCount = 0;
  bool _chromeVisible = true;

  @override
  void initState() {
    super.initState();
    // Na pulpicie nut często w poziomie; po wyjściu wracamy do pionu aplikacji.
    SystemChrome.setPreferredOrientations(DeviceOrientation.values);
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
    // Ekran nie gaśnie podczas grania; blokada tylko na czas czytnika.
    if (widget.keepAwake) WakelockPlus.enable().catchError((_) {});
  }

  @override
  void dispose() {
    if (widget.keepAwake) WakelockPlus.disable().catchError((_) {});
    final onClose = widget.onClose;
    if (onClose != null) {
      // Także gdy podgląd zamknięto w trakcie pobierania.
      _file.then(onClose).catchError((_) {});
    }
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
    SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp, DeviceOrientation.portraitDown]);
    super.dispose();
  }

  void _goTo(int page) {
    if (_pageCount == 0 || !_controller.isReady) return;
    final target = page.clamp(1, _pageCount);
    if (target == _page) return;
    setState(() => _page = target);
    _controller.goToPage(pageNumber: target, anchor: PdfPageAnchor.all, duration: const Duration(milliseconds: 120));
  }

  static PdfPageLayout _sideBySide(List<PdfPage> pages, PdfViewerParams params) {
    final height = pages.fold(0.0, (value, page) => max(value, page.height)) + params.margin * 2;
    final layouts = <Rect>[];
    var x = params.margin;
    for (final page in pages) {
      layouts.add(Rect.fromLTWH(x, (height - page.height) / 2, page.width, page.height));
      x += page.width + params.margin;
    }
    return PdfPageLayout(pageLayouts: layouts, documentSize: Size(x, height));
  }

  Widget _viewer(SheetFile sheet) {
    return PageTurner(
      onNext: () => _goTo(_page + 1),
      onPrevious: () => _goTo(_page - 1),
      onCenterTap: () => setState(() => _chromeVisible = !_chromeVisible),
      child: PdfViewer.file(
        sheet.file.path,
        controller: _controller,
        params: PdfViewerParams(
          backgroundColor: Colors.white,
          margin: 0,
          layoutPages: _sideBySide,
          // Klawisze obsługuje PageTurner (jedna strona na naciśnięcie pedału).
          keyHandlerParams: const PdfViewerKeyHandlerParams(enabled: false),
          onViewerReady: (document, controller) {
            setState(() => _pageCount = document.pages.length);
            controller.goToPage(pageNumber: _page, anchor: PdfPageAnchor.all, duration: Duration.zero);
          },
          onPageChanged: (page) {
            if (page != null && page != _page) setState(() => _page = page);
          },
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: FutureBuilder<SheetFile>(
        future: _file,
        builder: (context, snapshot) {
          final sheet = snapshot.data;
          return Stack(
            children: [
              if (sheet != null)
                Positioned.fill(child: _viewer(sheet))
              else if (snapshot.hasError)
                Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.cloud_off_outlined, size: 40),
                        const SizedBox(height: 12),
                        Text(
                          snapshot.error is ApiException
                              ? (snapshot.error as ApiException).message
                              : 'Nie udało się pobrać nut. Sprawdź połączenie — po pierwszym otwarciu nuty działają bez internetu.',
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: 16),
                        FilledButton(
                          onPressed: () => setState(() => _file = widget.load()),
                          child: const Text('Spróbuj ponownie'),
                        ),
                      ],
                    ),
                  ),
                )
              else
                const Center(child: CircularProgressIndicator()),
              if (_chromeVisible || sheet == null)
                Positioned(
                  left: 0,
                  right: 0,
                  top: 0,
                  child: _TopBar(
                    title: widget.title,
                    subtitle: [
                      widget.subtitle,
                      if (_pageCount > 0) 'strona $_page / $_pageCount',
                      if (sheet?.offline == true) 'offline',
                    ].whereType<String>().join(' · '),
                    onClose: () => Navigator.of(context).pop(),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}

class _TopBar extends StatelessWidget {
  final String title;
  final String subtitle;
  final VoidCallback onClose;

  const _TopBar({required this.title, required this.subtitle, required this.onClose});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.black.withValues(alpha: 0.72),
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(4, 2, 16, 6),
          child: Row(
            children: [
              IconButton(
                tooltip: 'Zamknij',
                icon: const Icon(Icons.close, color: Colors.white),
                onPressed: onClose,
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 16)),
                    if (subtitle.isNotEmpty)
                      Text(subtitle, style: TextStyle(color: Colors.white.withValues(alpha: 0.75), fontSize: 12.5)),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
