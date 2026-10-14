/// Nuty udostępnione wykonawcy — `MaterialOut` wykonawcy z kontraktu E
/// (docs/plans/2026-10-roadmap.md).
class SheetMaterial {
  final int id;
  final int eventId;
  final String title;
  final String materialType;
  final String? targetSection;
  final int? pageCount;
  final DateTime? updatedAt;
  final String? fileEtag;

  const SheetMaterial({
    required this.id,
    required this.eventId,
    required this.title,
    required this.materialType,
    this.targetSection,
    this.pageCount,
    this.updatedAt,
    this.fileEtag,
  });

  factory SheetMaterial.fromJson(Map<String, dynamic> json) => SheetMaterial(
    id: json['id'] as int,
    eventId: json['event_id'] as int,
    title: json['title']?.toString() ?? 'Nuty',
    materialType: json['material_type']?.toString() ?? 'sheet_music',
    targetSection: json['target_section']?.toString(),
    pageCount: json['page_count'] as int?,
    updatedAt: json['updated_at'] == null ? null : DateTime.parse(json['updated_at'].toString()).toLocal(),
    fileEtag: json['file_etag']?.toString(),
  );
}
