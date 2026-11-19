export type EventRole = 'education' | 'concert';
/** Rola wydarzenia w kalendarzu; próby i wydarzenia wewnętrzne mają `rehearsal`, więc obsada i rozliczenia ich nie widzą. */
export type CalendarRole = EventRole | 'rehearsal';

export type EventType =
  | 'section_rehearsal'
  | 'tutti_rehearsal'
  | 'dress_rehearsal'
  | 'concert'
  | 'performance'
  | 'recording'
  | 'education'
  | 'chamber_concert'
  | 'festival'
  | 'gala'
  | 'masterclass'
  | 'audition'
  | 'meeting'
  | 'soundcheck'
  | 'travel';
export type PlaceKind = 'on_site' | 'away';
export type SeasonStatus = 'draft' | 'published';
export type EventStatus = 'scheduled' | 'cancelled';

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  section_rehearsal: 'Próba sekcyjna',
  tutti_rehearsal: 'Próba tutti',
  dress_rehearsal: 'Próba generalna',
  concert: 'Koncert',
  performance: 'Spektakl',
  recording: 'Nagranie',
  education: 'Edukacja',
  chamber_concert: 'Koncert kameralny',
  festival: 'Festiwal',
  gala: 'Gala',
  masterclass: 'Warsztaty',
  audition: 'Przesłuchanie',
  meeting: 'Zebranie zespołu',
  soundcheck: 'Próba akustyczna',
  travel: 'Przejazd',
};

export const EVENT_TYPE_COLORS: Record<EventType, string> = {
  section_rehearsal: '#0d9488',
  tutti_rehearsal: '#0891b2',
  dress_rehearsal: '#d97706',
  concert: '#6366f1',
  performance: '#c026d3',
  recording: '#64748b',
  education: '#2563eb',
  chamber_concert: '#7c3aed',
  festival: '#16a34a',
  gala: '#ca8a04',
  masterclass: '#0284c7',
  audition: '#4d7c0f',
  meeting: '#1e293b',
  soundcheck: '#9a3412',
  travel: '#78716c',
};

/** Braki zwracane przez publikację sezonu (`missing`). */
export const SEASON_FIELD_LABELS: Record<string, string> = {
  event_type: 'typ',
  end_time: 'godzina zakończenia',
  place_kind: 'miejsce',
  facility_code: 'sala',
  venue_name: 'nazwa miejsca',
  address: 'adres',
  city: 'miasto',
  departure_time: 'godzina wyjazdu',
};

export const AWAY_CONCERT_COLOR = '#e11d48';

type ColoredEvent = Pick<CalendarEvent, 'event_type' | 'role'> & { place_kind?: PlaceKind | null };

export function eventColor(event: ColoredEvent): string {
  if (event.role === 'concert' && event.place_kind === 'away' && (!event.event_type || event.event_type === 'concert')) return AWAY_CONCERT_COLOR;
  if (event.event_type) return EVENT_TYPE_COLORS[event.event_type];
  return event.role === 'education' ? EVENT_TYPE_COLORS.education : EVENT_TYPE_COLORS.concert;
}

export function eventTint(event: ColoredEvent, alpha = 0.1): string {
  const hex = eventColor(event).slice(1);
  const [r, g, b] = [0, 2, 4].map(offset => parseInt(hex.slice(offset, offset + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const isCancelled = (event: Pick<CalendarEvent, 'status'>) => event.status === 'cancelled';

/** Wydarzenie opublikowanego sezonu zmienione po publikacji. */
export const isChanged = (event: Pick<CalendarEvent, 'revision' | 'status'>) => !isCancelled(event) && (event.revision ?? 0) > 0;

export function eventPlace(event: Partial<Pick<CalendarEvent, 'venue_name' | 'location' | 'facility_name' | 'facility_code'>>): string {
  return event.venue_name || event.location || event.facility_name || event.facility_code || '';
}

export function eventTypeLabel(event: Pick<CalendarEvent, 'event_type' | 'role'>): string {
  if (event.event_type) return EVENT_TYPE_LABELS[event.event_type];
  return event.role === 'education' ? 'Edukacja' : event.role === 'rehearsal' ? 'Próba' : 'Koncert';
}

export interface Season {
  id: number;
  organization_id: number;
  name: string;
  starts_on: string;
  ends_on: string;
  status: SeasonStatus;
  published_at?: string | null;
  published_by_staff_id?: number | null;
  event_count: number;
}

export interface SeasonInput {
  organization_id?: number;
  name: string;
  starts_on: string;
  ends_on: string;
}

export interface SeasonGap {
  id: number;
  title: string;
  event_date: string;
  missing: string[];
}

/** Moje role w instytucji (`GET /admin/institution/organizations/{id}/me`). */
export interface InstitutionMe {
  organization_id: number;
  staff_id: number | null;
  roles: string[];
  is_org_admin: boolean;
}

export interface Facility {
  id: number;
  code: string;
  name: string;
  city?: string | null;
  address?: string | null;
  organization_id?: number | null;
}

export interface EventTemplate {
  id: number;
  name: string;
  role: EventRole;
  title: string;
  description?: string | null;
  program?: string | null;
  link?: string | null;
  default_start_time?: string | null;
  default_departure_time?: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface EventTemplateInput {
  name: string;
  role: EventRole;
  title: string;
  description: string | null;
  program: string | null;
  link: string | null;
  default_start_time: string | null;
  default_departure_time: string | null;
  active: boolean;
}

export interface CalendarEvent {
  id: number;
  title: string;
  description?: string | null;
  event_date: string;
  start_time: string;
  departure_time?: string | null;
  location?: string | null;
  link?: string | null;
  facility_code?: string | null;
  facility_name?: string;
  role: CalendarRole;
  program?: string | null;
  topic_template_id?: number | null;
  event_template_id?: number | null;
  organization_id?: number | null;
  season_id?: number | null;
  event_type?: EventType | null;
  series?: string | null;
  status?: EventStatus;
  place_kind?: PlaceKind | null;
  venue_name?: string | null;
  address?: string | null;
  postal_code?: string | null;
  city?: string | null;
  end_time?: string | null;
  dress_code?: string | null;
  revision?: number;
}

export interface CalendarEventInput {
  title: string;
  description: string | null;
  event_date: string;
  start_time: string;
  departure_time: string | null;
  location: string | null;
  link: string | null;
  facility_code: string | null;
  role: CalendarRole | null;
  program?: string | null;
  topic_template_id: number | null;
  event_template_id: number | null;
  season_id?: number | null;
  event_type?: EventType | null;
  series?: string | null;
  place_kind?: PlaceKind | null;
  venue_name?: string | null;
  address?: string | null;
  postal_code?: string | null;
  city?: string | null;
  end_time?: string | null;
  dress_code?: string | null;
}

export interface BulkEventRowInput {
  facility_code: string;
  event_date: string;
  start_time: string;
  departure_time: string | null;
}

export interface BulkEventsInput {
  event_template_id: number;
  rows: BulkEventRowInput[];
}

export function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}
