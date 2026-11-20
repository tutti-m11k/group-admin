export interface ProgramItem {
  id?: number;
  position?: number;
  composer: string | null;
  title: string;
  duration_min: number | null;
  notes: string | null;
}

export interface EventProgram {
  event_id: number;
  items: ProgramItem[];
  total_duration_min: number;
  can_edit: boolean;
}

export interface SectionRequirement {
  section_id: number;
  section_name: string;
  sort_order: number;
  staff_count: number;
  required_count: number;
  notes: string | null;
}

export interface EventRequirements {
  event_id: number;
  organization_id: number;
  items: SectionRequirement[];
  total_required: number;
  can_edit: boolean;
}

export type SheetStatus = 'missing' | 'ready';

export interface SheetMaterial {
  id: number;
  title: string;
  page_count: number | null;
  has_file: boolean;
}

export interface SheetCell {
  program_item_id: number;
  section_id: number;
  parts_count: number;
  notes: string | null;
  status: SheetStatus;
  materials: SheetMaterial[];
}

export interface EventSheetRequirements {
  event_id: number;
  program_items: { id: number; position: number; composer: string | null; title: string }[];
  sections: { id: number; name: string }[];
  cells: SheetCell[];
  missing_count: number;
  can_edit: boolean;
}

export type SheetCellInput = Pick<SheetCell, 'program_item_id' | 'section_id' | 'parts_count' | 'notes' | 'status'>;

export type ProgramItemInput = Omit<ProgramItem, 'position'>;
export type SectionRequirementInput = Pick<SectionRequirement, 'section_id' | 'required_count' | 'notes'>;
