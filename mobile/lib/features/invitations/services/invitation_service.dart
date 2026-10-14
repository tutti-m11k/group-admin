import 'package:flutter/foundation.dart';

import '../models/invitation_model.dart';
import 'invitation_api.dart';

class InvitationService extends ChangeNotifier {
  final InvitationApi _api;

  InvitationService({InvitationApi api = const HttpInvitationApi()}) : _api = api;

  List<InvitationModel> invitations = [];
  bool loading = false;
  String? error;

  List<InvitationModel> get pending => invitations.where((item) => item.isPending).toList();

  int get pendingCount => pending.length;

  Future<void> load() async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      invitations = await _api.listPending();
    } catch (exception) {
      error = exception.toString();
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<InvitationModel> redeem(String token) async {
    final invitation = await _api.redeem(token);
    _upsert(invitation);
    return invitation;
  }

  Future<InvitationModel> accept(int id) => _respond(id, _api.accept);

  Future<InvitationModel> decline(int id) => _respond(id, _api.decline);

  Future<InvitationModel> _respond(int id, Future<InvitationModel> Function(int) call) async {
    final result = await call(id);
    _upsert(result);
    return result;
  }

  void _upsert(InvitationModel invitation) {
    final index = invitations.indexWhere((item) => item.id == invitation.id);
    invitations = [...invitations];
    if (index == -1) {
      invitations.add(invitation);
    } else {
      invitations[index] = invitation;
    }
    notifyListeners();
  }

  void clear() {
    invitations = [];
    error = null;
    notifyListeners();
  }
}
