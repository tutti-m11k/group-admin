import 'package:flutter/services.dart';

/// Wymusza wielkie litery w polu tekstowym w czasie pisania — używane dla
/// kodu placówki (zawsze zapisywany wielkimi literami, np. P001-D5C2).
/// Celowo nie narzuca stałej długości/maski (myślnik w konkretnym miejscu),
/// bo istniejące kody testowe (np. "FC-001") mają inny format niż docelowy
/// standard XXXX-XXXX.
class UpperCaseTextFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    return newValue.copyWith(
      text: newValue.text.toUpperCase(),
      selection: newValue.selection,
    );
  }
}
