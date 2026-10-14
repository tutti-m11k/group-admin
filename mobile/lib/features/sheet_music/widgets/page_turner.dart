import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Przewracanie stron nut: tapnięcie w lewą/prawą krawędź oraz klawisze.
/// Pedały Bluetooth (AirTurn, PageFlip itp.) wysyłają strzałki, PageUp/PageDown
/// albo spację, więc obsługujemy wszystkie te warianty.
class PageTurner extends StatelessWidget {
  final Widget child;
  final VoidCallback onNext;
  final VoidCallback onPrevious;
  final VoidCallback? onCenterTap;

  /// Szerokość strefy tapnięcia przy krawędzi jako ułamek szerokości ekranu.
  final double edgeFraction;

  const PageTurner({
    super.key,
    required this.child,
    required this.onNext,
    required this.onPrevious,
    this.onCenterTap,
    this.edgeFraction = 0.22,
  });

  static const nextKeys = [
    LogicalKeyboardKey.arrowRight,
    LogicalKeyboardKey.arrowDown,
    LogicalKeyboardKey.pageDown,
    LogicalKeyboardKey.space,
    LogicalKeyboardKey.enter,
  ];

  static const previousKeys = [
    LogicalKeyboardKey.arrowLeft,
    LogicalKeyboardKey.arrowUp,
    LogicalKeyboardKey.pageUp,
  ];

  @override
  Widget build(BuildContext context) {
    return CallbackShortcuts(
      bindings: {
        for (final key in nextKeys) SingleActivator(key): onNext,
        for (final key in previousKeys) SingleActivator(key): onPrevious,
      },
      child: Focus(
        autofocus: true,
        child: LayoutBuilder(
          builder: (context, constraints) {
            final edge = constraints.maxWidth * edgeFraction;
            return Stack(
              children: [
                Positioned.fill(child: child),
                // Translucent: powiększanie i przesuwanie PDF działa dalej.
                if (onCenterTap != null)
                  Positioned(
                    left: edge,
                    right: edge,
                    top: 0,
                    bottom: 0,
                    child: GestureDetector(
                      key: const ValueKey('page-turner-center'),
                      behavior: HitTestBehavior.translucent,
                      onTap: onCenterTap,
                    ),
                  ),
                Positioned(
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: edge,
                  child: GestureDetector(
                    key: const ValueKey('page-turner-previous'),
                    behavior: HitTestBehavior.opaque,
                    onTap: onPrevious,
                  ),
                ),
                Positioned(
                  right: 0,
                  top: 0,
                  bottom: 0,
                  width: edge,
                  child: GestureDetector(
                    key: const ValueKey('page-turner-next'),
                    behavior: HitTestBehavior.opaque,
                    onTap: onNext,
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}
