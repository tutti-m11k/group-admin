import 'package:group_admin_flutter/core/network/api_client.dart';
import 'package:group_admin_flutter/features/invitations/models/invitation_model.dart';
import 'package:group_admin_flutter/features/invitations/services/invitation_api.dart';

/// Odpowiedź `InvitationOut` dokładnie w kształcie z kontraktu A.
Map<String, dynamic> invitationJson({
  int id = 1,
  String status = 'pending',
  String name = 'Filharmonia Testowa',
  String? city = 'Wrocław',
  String? message = 'Zapraszamy do sekcji smyczkowej',
  DateTime? expiresAt,
}) => {
  'id': id,
  'organization': {'id': 10 + id, 'name': name, 'city': city},
  'role': 'member',
  'status': status,
  'message': message,
  'expires_at': (expiresAt ?? DateTime.now().add(const Duration(days: 14))).toUtc().toIso8601String(),
  'created_at': DateTime.now().toUtc().toIso8601String(),
};

/// Fake backendu zaproszeń (sesja Admin jeszcze go buduje).
class FakeInvitationApi implements InvitationApi {
  final Map<int, Map<String, dynamic>> rows = {};
  final Map<String, int> tokens = {};
  final List<String> calls = [];

  FakeInvitationApi({List<Map<String, dynamic>> initial = const []}) {
    for (final row in initial) {
      rows[row['id'] as int] = Map.of(row);
    }
  }

  InvitationModel _model(int id) => InvitationModel.fromJson(rows[id]!);

  @override
  Future<List<InvitationModel>> listPending() async {
    calls.add('list');
    return rows.values.where((row) => row['status'] == 'pending').map(InvitationModel.fromJson).toList();
  }

  Future<InvitationModel> _setStatus(int id, String status) async {
    final row = rows[id];
    if (row == null) throw ApiException(404, 'Nie znaleziono zaproszenia.');
    if (row['status'] != 'pending') throw ApiException(409, 'Zaproszenie nie jest już aktywne.');
    row['status'] = status;
    return _model(id);
  }

  @override
  Future<InvitationModel> accept(int id) {
    calls.add('accept:$id');
    return _setStatus(id, 'accepted');
  }

  @override
  Future<InvitationModel> decline(int id) {
    calls.add('decline:$id');
    return _setStatus(id, 'declined');
  }

  @override
  Future<InvitationModel> redeem(String token) async {
    calls.add('redeem:$token');
    final id = tokens[token];
    if (id == null) throw ApiException(404, 'Zaproszenie nie istnieje lub wygasło.');
    return _model(id);
  }
}
