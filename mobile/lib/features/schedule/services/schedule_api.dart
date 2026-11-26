import '../../../core/network/api_client.dart';
import '../../../core/widgets/ui_kit.dart';

/// Wiersz z `GET /users/schedule`: gra (pełne) vs reszta orkiestry (data + program).
class ScheduleItem {
  final int id;
  final String title;
  final DateTime? date;
  final String? startTime;
  final String? endTime;
  final String? eventType;
  final String participation;
  final String? programSummary;
  final int? parentEventId;
  final String? placeKind;
  final String? facilityName;
  final String? venueName;
  final String? address;
  final String? city;
  final String? location;
  final String? departureTime;
  final String? dressCode;

  const ScheduleItem({
    required this.id,
    required this.title,
    required this.date,
    required this.startTime,
    this.endTime,
    required this.eventType,
    required this.participation,
    required this.programSummary,
    this.parentEventId,
    this.placeKind,
    this.facilityName,
    this.venueName,
    this.address,
    this.city,
    this.location,
    this.departureTime,
    this.dressCode,
  });

  bool get isPlaying => participation == 'playing';

  factory ScheduleItem.fromJson(Map<String, dynamic> json) => ScheduleItem(
        id: json['id'] as int,
        title: json['title'] as String,
        date: Fmt.parseDate(json['event_date'] as String?),
        startTime: json['start_time'] as String?,
        endTime: json['end_time'] as String?,
        eventType: json['event_type'] as String?,
        participation: json['participation'] as String? ?? 'other',
        programSummary: json['program_summary'] as String?,
        parentEventId: json['parent_event_id'] as int?,
        placeKind: json['place_kind'] as String?,
        facilityName: json['facility_name'] as String?,
        venueName: json['venue_name'] as String?,
        address: json['address'] as String?,
        city: json['city'] as String?,
        location: json['location'] as String?,
        departureTime: json['departure_time'] as String?,
        dressCode: json['dress_code'] as String?,
      );
}

class ScheduleProgramItem {
  final int id;
  final String? composer;
  final String title;
  final int? durationMin;

  const ScheduleProgramItem({
    required this.id,
    required this.composer,
    required this.title,
    required this.durationMin,
  });

  factory ScheduleProgramItem.fromJson(Map<String, dynamic> json) => ScheduleProgramItem(
        id: json['id'] as int,
        composer: json['composer'] as String?,
        title: json['title'] as String,
        durationMin: json['duration_min'] as int?,
      );

  String get label => composer == null || composer!.isEmpty ? title : '$composer — $title';
}

class ScheduleDetail {
  final ScheduleItem event;
  final String? description;
  final String? series;
  final List<ScheduleProgramItem> program;

  const ScheduleDetail({
    required this.event,
    required this.description,
    required this.series,
    required this.program,
  });

  factory ScheduleDetail.fromJson(Map<String, dynamic> json) {
    final program = [
      for (final row in (json['program'] as List? ?? const []))
        ScheduleProgramItem.fromJson(Map<String, dynamic>.from(row as Map)),
    ];
    return ScheduleDetail(
      event: ScheduleItem.fromJson(json),
      description: json['description'] as String?,
      series: json['series'] as String?,
      program: program,
    );
  }
}

abstract class ScheduleApi {
  Future<List<ScheduleItem>> list({required DateTime from, required DateTime to});
  Future<ScheduleDetail> detail(int eventId);
}

class HttpScheduleApi implements ScheduleApi {
  const HttpScheduleApi();

  String _ymd(DateTime value) =>
      '${value.year.toString().padLeft(4, '0')}-${value.month.toString().padLeft(2, '0')}-${value.day.toString().padLeft(2, '0')}';

  @override
  Future<List<ScheduleItem>> list({required DateTime from, required DateTime to}) async {
    final json = Map<String, dynamic>.from(
      await ApiClient.get('/users/schedule?from=${_ymd(from)}&to=${_ymd(to)}') as Map,
    );
    return [for (final row in json['items'] as List) ScheduleItem.fromJson(Map<String, dynamic>.from(row as Map))];
  }

  @override
  Future<ScheduleDetail> detail(int eventId) async =>
      ScheduleDetail.fromJson(Map<String, dynamic>.from(await ApiClient.get('/users/schedule/$eventId') as Map));
}
