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

export type ProgramItemInput = Omit<ProgramItem, 'id' | 'position'>;
export type SectionRequirementInput = Pick<SectionRequirement, 'section_id' | 'required_count' | 'notes'>;
