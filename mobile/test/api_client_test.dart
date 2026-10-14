import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:group_admin_flutter/core/network/api_client.dart';
import 'package:http/http.dart' as http;

http.Response _json(Object body, int status) => http.Response.bytes(utf8.encode(jsonEncode(body)), status);

void main() {
  test('422 z walidacji pydantic zamienia się w przyjazny komunikat', () {
    final response = _json({
      'detail': [
        {'type': 'string_too_short', 'loc': ['body', 'token'], 'msg': 'String should have at least 16 characters'},
      ],
    }, 422);
    expect(
      () => ApiClient.processResponse(response),
      throwsA(isA<ApiException>()
          .having((e) => e.message, 'message', validationErrorMessage)
          .having((e) => e.isValidationError, 'isValidationError', isTrue)),
    );
  });

  test('komunikat biznesowy (detail jako tekst) przechodzi bez zmian', () {
    final response = _json({'detail': 'Instrument skrzypce został dodany więcej niż raz'}, 422);
    expect(
      () => ApiClient.processResponse(response),
      throwsA(isA<ApiException>().having((e) => e.message, 'message', 'Instrument skrzypce został dodany więcej niż raz')),
    );
  });

  test('detail jako obiekt z message (braki w szablonie umowy)', () {
    final response = _json({'detail': {'message': 'Uzupełnij brakujące zmienne dokumentu', 'missing': ['organization.tax_id']}}, 422);
    expect(
      () => ApiClient.processResponse(response),
      throwsA(isA<ApiException>().having((e) => e.message, 'message', 'Uzupełnij brakujące zmienne dokumentu')),
    );
  });

  test('2xx zwraca zdekodowane ciało', () {
    expect(ApiClient.processResponse(_json({'ok': true}, 200)), {'ok': true});
  });
}
