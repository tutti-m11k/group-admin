export type LineupStatus = 'draft' | 'submitted' | 'approved' | 'published';

export const LINEUP_STATUS_LABELS: Record<LineupStatus, string> = {
  draft: 'W przygotowaniu',
  submitted: 'Zgłoszony',
  approved: 'Zatwierdzony',
  published: 'Opublikowany',
};

export const LINEUP_STATUS_COLORS: Record<LineupStatus, { color: string; background: string }> = {
  draft: { color: '#5b6472', background: 'rgba(91,100,114,0.12)' },
  submitted: { color: '#9a5b00', background: 'rgba(245,158,11,0.16)' },
  approved: { color: '#1d4ed8', background: 'rgba(37,99,235,0.12)' },
  published: { color: '#047857', background: 'rgba(16,185,129,0.14)' },
};

export interface LineupPerson {
  staff_id: number;
  full_name: string;
  position_in_section: string | null;
  main_instrument: string | null;
  absent: boolean;
}

export interface LineupSectionDetail {
  section_id: number;
  section_name: string;
  sort_order: number;
  required_count: number;
  status: LineupStatus;
  note: string | null;
  submitted_at: string | null;
  approved_at: string | null;
  published_at: string | null;
  members: LineupPerson[];
  candidates: LineupPerson[];
  absent_count: number;
  can_edit: boolean;
  can_submit: boolean;
  can_review: boolean;
}

export interface LineupEvent {
  id: number;
  title: string;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  event_type: string;
  status: string;
  season_id: number | null;
  season_status: string | null;
}

export interface EventLineups {
  event: LineupEvent;
  sections: LineupSectionDetail[];
}

export interface LineupCell {
  status: LineupStatus;
  required: number;
  filled: number;
}

export interface SeasonLineupOverview {
  season: { id: number; name: string; status: string };
  sections: { id: number; name: string }[];
  events: {
    id: number;
    title: string;
    event_date: string;
    start_time: string | null;
    event_type: string;
    status: string;
    cells: Record<string, LineupCell>;
  }[];
}
