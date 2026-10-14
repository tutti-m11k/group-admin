import '../../../core/network/api_client.dart';
import '../models/invitation_model.dart';

/// Endpointy wykonawcy z kontraktu A. Abstrakcja pozwala testować UI na
/// fake'u, dopóki backend zaproszeń (sesja Admin) nie jest gotowy.
abstract class InvitationApi {
  Future<List<InvitationModel>> listPending();
  Future<InvitationModel> accept(int id);
  Future<InvitationModel> decline(int id);

  /// Przypina zaproszenie z linku do konta; akceptacja to osobne wywołanie.
  Future<InvitationModel> redeem(String token);
}

class HttpInvitationApi implements InvitationApi {
  const HttpInvitationApi();

  static const _base = '/users/workforce/invitations';

  InvitationModel _one(dynamic data) => InvitationModel.fromJson(Map<String, dynamic>.from(data as Map));

  @override
  Future<List<InvitationModel>> listPending() async {
    try {
      final data = await ApiClient.get(_base) as List;
      return data.map(_one).toList();
    } on ApiException catch (exception) {
      // Backend bez modułu zaproszeń (starsza wersja API) — brak zaproszeń.
      if (exception.statusCode == 404) return [];
      rethrow;
    }
  }

  // Kontrakt nie określa ciała odpowiedzi accept/decline. Akceptujemy
  // InvitationOut, a w innym przypadku serwis po prostu przeładuje listę.
  @override
  Future<InvitationModel> accept(int id) async => _one(await ApiClient.post('$_base/$id/accept'));

  @override
  Future<InvitationModel> decline(int id) async => _one(await ApiClient.post('$_base/$id/decline'));

  @override
  Future<InvitationModel> redeem(String token) async =>
      _one(await ApiClient.post('$_base/redeem', body: {'token': token}));
}
