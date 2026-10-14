/// Zaproszenie do organizacji — kształt `InvitationOut` z kontraktu A
/// (docs/plans/2026-10-roadmap.md).
class InvitationOrganization {
  final int id;
  final String name;
  final String? city;

  const InvitationOrganization({required this.id, required this.name, this.city});

  factory InvitationOrganization.fromJson(Map<String, dynamic> json) => InvitationOrganization(
    id: json['id'] as int,
    name: json['name']?.toString() ?? 'Organizacja',
    city: json['city']?.toString(),
  );
}

class InvitationModel {
  final int id;
  final InvitationOrganization organization;
  final String role;
  // pending | accepted | declined | revoked | expired
  final String status;
  final String? message;
  final DateTime? expiresAt;
  final DateTime createdAt;

  const InvitationModel({
    required this.id,
    required this.organization,
    required this.role,
    required this.status,
    this.message,
    this.expiresAt,
    required this.createdAt,
  });

  bool get isPending => status == 'pending' && !isExpired;

  bool get isExpired => status == 'expired' || (expiresAt != null && expiresAt!.isBefore(DateTime.now()));

  String get roleLabel => switch (role) {
    'section_leader' => 'Lider sekcji',
    _ => 'Członek zespołu',
  };

  factory InvitationModel.fromJson(Map<String, dynamic> json) => InvitationModel(
    id: json['id'] as int,
    organization: InvitationOrganization.fromJson(Map<String, dynamic>.from(json['organization'] as Map)),
    role: json['role']?.toString() ?? 'member',
    status: json['status']?.toString() ?? 'pending',
    message: json['message']?.toString(),
    expiresAt: json['expires_at'] == null ? null : DateTime.parse(json['expires_at'].toString()).toLocal(),
    createdAt: DateTime.parse(json['created_at'].toString()).toLocal(),
  );
}
