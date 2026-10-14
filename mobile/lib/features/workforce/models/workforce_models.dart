class InstrumentModel {
  final int? id;
  final String name;
  final String proficiency;
  final bool isPrimary;

  const InstrumentModel({
    this.id,
    required this.name,
    this.proficiency = 'professional',
    this.isPrimary = false,
  });

  factory InstrumentModel.fromJson(Map<String, dynamic> json) =>
      InstrumentModel(
        id: json['id'] as int?,
        name: json['name']?.toString() ?? '',
        proficiency: json['proficiency']?.toString() ?? 'professional',
        isPrimary: json['is_primary'] == true,
      );

  Map<String, dynamic> toJson() => {
    'name': name,
    'proficiency': proficiency,
    'is_primary': isPrimary,
  };
}

class PerformerProfileModel {
  final int? id;
  final String? stageName;
  final String? firstName;
  final String? lastName;
  final String performerType;
  final String? bio;
  final String? city;
  final String country;
  final int? travelRadiusKm;
  final double? minRate;
  final String currency;
  final String? phone;
  final String visibility;
  final List<InstrumentModel> instruments;

  const PerformerProfileModel({
    this.id,
    this.stageName,
    this.firstName,
    this.lastName,
    this.performerType = 'musician',
    this.bio,
    this.city,
    this.country = 'Polska',
    this.travelRadiusKm,
    this.minRate,
    this.currency = 'PLN',
    this.phone,
    this.visibility = 'public',
    this.instruments = const [],
  });

  factory PerformerProfileModel.fromJson(
    Map<String, dynamic> json,
  ) => PerformerProfileModel(
    id: json['id'] as int?,
    stageName: json['stage_name']?.toString(),
    firstName: json['first_name']?.toString(),
    lastName: json['last_name']?.toString(),
    performerType: json['performer_type']?.toString() ?? 'musician',
    bio: json['bio']?.toString(),
    city: json['city']?.toString(),
    country: json['country']?.toString() ?? 'Polska',
    travelRadiusKm: json['travel_radius_km'] as int?,
    minRate: (json['min_rate'] as num?)?.toDouble(),
    currency: json['currency']?.toString() ?? 'PLN',
    phone: json['phone']?.toString(),
    visibility: json['visibility']?.toString() ?? 'public',
    instruments: (json['instruments'] as List? ?? const [])
        .map(
          (item) =>
              InstrumentModel.fromJson(Map<String, dynamic>.from(item as Map)),
        )
        .toList(),
  );

  Map<String, dynamic> toJson() => {
    'stage_name': stageName,
    'first_name': firstName,
    'last_name': lastName,
    'performer_type': performerType,
    'bio': bio,
    'city': city,
    'country': country,
    'travel_radius_km': travelRadiusKm,
    'min_rate': minRate,
    'currency': currency,
    'phone': phone,
    'visibility': visibility,
    'instruments': instruments.map((item) => item.toJson()).toList(),
  };
}

class AvailabilityModel {
  final int id;
  final DateTime startsAt;
  final DateTime endsAt;
  final String status;
  final String? note;

  const AvailabilityModel({
    required this.id,
    required this.startsAt,
    required this.endsAt,
    required this.status,
    this.note,
  });

  factory AvailabilityModel.fromJson(Map<String, dynamic> json) =>
      AvailabilityModel(
        id: json['id'] as int,
        startsAt: DateTime.parse(json['starts_at'].toString()).toLocal(),
        endsAt: DateTime.parse(json['ends_at'].toString()).toLocal(),
        status: json['status']?.toString() ?? 'available',
        note: json['note']?.toString(),
      );
}

class EngagementModel {
  final int id;
  final int eventId;
  final String eventTitle;
  final String? eventDate;
  final String? eventStartTime;
  final String? eventLocation;
  final String? organizationName;
  final String positionTitle;
  final String? instrument;
  final String status;
  final double? fee;
  final String currency;
  final String? message;
  final DateTime? responseDeadline;
  final int? contractId;
  final String? contractStatus;

  const EngagementModel({
    required this.id,
    required this.eventId,
    required this.eventTitle,
    this.eventDate,
    this.eventStartTime,
    this.eventLocation,
    this.organizationName,
    required this.positionTitle,
    this.instrument,
    required this.status,
    this.fee,
    required this.currency,
    this.message,
    this.responseDeadline,
    this.contractId,
    this.contractStatus,
  });

  /// Data i godzina rozpoczęcia wydarzenia (czas lokalny).
  DateTime? get startsAt {
    final date = eventDate == null ? null : DateTime.tryParse(eventDate!);
    if (date == null) return null;
    final parts = (eventStartTime ?? '00:00').split(':');
    return DateTime(date.year, date.month, date.day, int.tryParse(parts[0]) ?? 0, int.tryParse(parts.length > 1 ? parts[1] : '0') ?? 0);
  }

  bool get isUpcoming {
    final start = startsAt;
    if (start == null) return true;
    final now = DateTime.now();
    return !start.isBefore(DateTime(now.year, now.month, now.day));
  }

  bool get needsContractAcceptance => contractStatus == 'sent';

  factory EngagementModel.fromJson(Map<String, dynamic> json) =>
      EngagementModel(
        id: json['id'] as int,
        eventId: json['event_id'] as int? ?? 0,
        eventTitle: json['event_title']?.toString() ?? 'Wydarzenie',
        eventDate: json['event_date']?.toString(),
        eventStartTime: json['event_start_time']?.toString(),
        eventLocation: json['event_location']?.toString(),
        organizationName: json['organization_name']?.toString(),
        positionTitle: json['position_title']?.toString() ?? 'Angaż',
        instrument: json['instrument']?.toString(),
        status: json['status']?.toString() ?? 'sent',
        fee: (json['fee'] as num?)?.toDouble(),
        currency: json['currency']?.toString() ?? 'PLN',
        message: json['message']?.toString(),
        responseDeadline: json['response_deadline'] == null
            ? null
            : DateTime.parse(json['response_deadline'].toString()).toLocal(),
        contractId: json['contract_id'] as int?,
        contractStatus: json['contract_status']?.toString(),
      );
}

class DayPlanItemModel {
  final int id;
  final String title;
  final DateTime startsAt;
  final DateTime? endsAt;
  final String? location;
  final String? notes;

  const DayPlanItemModel({
    required this.id,
    required this.title,
    required this.startsAt,
    this.endsAt,
    this.location,
    this.notes,
  });

  factory DayPlanItemModel.fromJson(Map<String, dynamic> json) =>
      DayPlanItemModel(
        id: json['id'] as int,
        title: json['title']?.toString() ?? '',
        startsAt: DateTime.parse(json['starts_at'].toString()).toLocal(),
        endsAt: json['ends_at'] == null
            ? null
            : DateTime.parse(json['ends_at'].toString()).toLocal(),
        location: json['location']?.toString(),
        notes: json['notes']?.toString(),
      );
}

class WorkforceNotificationModel {
  final int id;
  final String kind;
  final String title;
  final String body;
  final String? link;
  final DateTime? readAt;
  final DateTime createdAt;

  const WorkforceNotificationModel({
    required this.id,
    required this.kind,
    required this.title,
    required this.body,
    this.link,
    this.readAt,
    required this.createdAt,
  });

  factory WorkforceNotificationModel.fromJson(Map<String, dynamic> json) =>
      WorkforceNotificationModel(
        id: json['id'] as int,
        kind: json['kind']?.toString() ?? 'general',
        title: json['title']?.toString() ?? '',
        body: json['body']?.toString() ?? '',
        link: json['link']?.toString(),
        readAt: json['read_at'] == null
            ? null
            : DateTime.parse(json['read_at'].toString()).toLocal(),
        createdAt: DateTime.parse(json['created_at'].toString()).toLocal(),
      );
}

class ContractModel {
  final int id;
  final String status;
  final int version;
  final String content;
  final String termsHash;
  final DateTime? acceptedAt;

  const ContractModel({
    required this.id,
    required this.status,
    required this.version,
    required this.content,
    required this.termsHash,
    this.acceptedAt,
  });

  factory ContractModel.fromJson(Map<String, dynamic> json) => ContractModel(
    id: json['id'] as int,
    status: json['status']?.toString() ?? 'draft',
    version: json['version'] as int? ?? 1,
    content: json['content']?.toString() ?? '',
    termsHash: json['terms_hash']?.toString() ?? '',
    acceptedAt: json['accepted_at'] == null
        ? null
        : DateTime.parse(json['accepted_at'].toString()).toLocal(),
  );
}
