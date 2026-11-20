import '../../../core/network/api_client.dart';
import '../../../core/widgets/ui_kit.dart';

const lineupStatusLabels = {
  'draft': 'W przygotowaniu',
  'submitted': 'Zgłoszony',
  'approved': 'Zatwierdzony',
  'published': 'Opublikowany',
};

PillTone lineupStatusTone(String status) => switch (status) {
  'submitted' => PillTone.warning,
  'approved' => PillTone.info,
  'published' => PillTone.success,
  _ => PillTone.neutral,
};

/// Pozycja z `GET /users/lineups/mine`: skład sekcji do obsadzenia.
class LineupItem {
  final int eventId;
  final String title;
  final DateTime? date;
  final String? startTime;
  final int sectionId;
  final String sectionName;
  final String status;
  final String? note;
  final int requiredCount;
  final int filled;

  const LineupItem({
    required this.eventId,
    required this.title,
    required this.date,
    required this.startTime,
    required this.sectionId,
    required this.sectionName,
    required this.status,
    required this.note,
    required this.requiredCount,
    required this.filled,
  });

  factory LineupItem.fromJson(Map<String, dynamic> json) => LineupItem(
    eventId: json['event_id'] as int,
    title: json['title'] as String,
    date: Fmt.parseDate(json['event_date'] as String?),
    startTime: json['start_time'] as String?,
    sectionId: json['section_id'] as int,
    sectionName: json['section_name'] as String? ?? '',
    status: json['status'] as String,
    note: json['note'] as String?,
    requiredCount: json['required_count'] as int? ?? 0,
    filled: json['filled'] as int? ?? 0,
  );

  bool get needsAction => status == 'draft';
}

class LineupPerson {
  final int staffId;
  final String fullName;
  final String? position;
  final bool absent;

  const LineupPerson({required this.staffId, required this.fullName, this.position, this.absent = false});

  factory LineupPerson.fromJson(Map<String, dynamic> json) => LineupPerson(
    staffId: json['staff_id'] as int,
    fullName: json['full_name'] as String,
    position: json['position_in_section'] as String?,
    absent: json['absent'] as bool? ?? false,
  );
}

/// Odpowiedź `GET /users/lineups/events/{id}/sections/{section_id}`.
class LineupDetail {
  final int eventId;
  final String title;
  final DateTime? date;
  final String? startTime;
  final int sectionId;
  final String sectionName;
  final int requiredCount;
  final String status;
  final String? note;
  final List<LineupPerson> members;
  final List<LineupPerson> candidates;
  final bool canEdit;
  final bool canSubmit;

  const LineupDetail({
    required this.eventId,
    required this.title,
    required this.date,
    required this.startTime,
    required this.sectionId,
    required this.sectionName,
    required this.requiredCount,
    required this.status,
    required this.note,
    required this.members,
    required this.candidates,
    required this.canEdit,
    required this.canSubmit,
  });

  factory LineupDetail.fromJson(Map<String, dynamic> json) {
    final event = Map<String, dynamic>.from(json['event'] as Map);
    final section = Map<String, dynamic>.from(json['section'] as Map);
    List<LineupPerson> people(String key) => [
      for (final row in section[key] as List) LineupPerson.fromJson(Map<String, dynamic>.from(row as Map)),
    ];
    return LineupDetail(
      eventId: event['id'] as int,
      title: event['title'] as String,
      date: Fmt.parseDate(event['event_date'] as String?),
      startTime: event['start_time'] as String?,
      sectionId: section['section_id'] as int,
      sectionName: section['section_name'] as String? ?? '',
      requiredCount: section['required_count'] as int? ?? 0,
      status: section['status'] as String,
      note: section['note'] as String?,
      members: people('members'),
      candidates: people('candidates'),
      canEdit: section['can_edit'] as bool? ?? false,
      canSubmit: section['can_submit'] as bool? ?? false,
    );
  }
}

abstract class LineupApi {
  Future<List<LineupItem>> mine();
  Future<LineupDetail> section(int eventId, int sectionId);
  Future<LineupDetail> saveMembers(int eventId, int sectionId, List<int> staffIds);
  Future<LineupDetail> submit(int eventId, int sectionId);
}

class HttpLineupApi implements LineupApi {
  const HttpLineupApi();

  String _path(int eventId, int sectionId) => '/users/lineups/events/$eventId/sections/$sectionId';

  LineupDetail _detail(dynamic json) => LineupDetail.fromJson(Map<String, dynamic>.from(json as Map));

  @override
  Future<List<LineupItem>> mine() async {
    final json = Map<String, dynamic>.from(await ApiClient.get('/users/lineups/mine') as Map);
    return [for (final row in json['items'] as List) LineupItem.fromJson(Map<String, dynamic>.from(row as Map))];
  }

  @override
  Future<LineupDetail> section(int eventId, int sectionId) async => _detail(await ApiClient.get(_path(eventId, sectionId)));

  @override
  Future<LineupDetail> saveMembers(int eventId, int sectionId, List<int> staffIds) async =>
      _detail(await ApiClient.put(_path(eventId, sectionId), body: {'staff_ids': staffIds}));

  @override
  Future<LineupDetail> submit(int eventId, int sectionId) async =>
      _detail(await ApiClient.post('${_path(eventId, sectionId)}/submit'));
}
