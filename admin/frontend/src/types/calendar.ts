export type EventRole = 'education' | 'concert';

export interface Facility {
  id: number;
  code: string;
  name: string;
  city?: string | null;
  address?: string | null;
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
  role: EventRole;
  program?: string | null;
  topic_template_id?: number | null;
  event_template_id?: number | null;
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
  role: EventRole;
  program: string | null;
  topic_template_id: number | null;
  event_template_id: number | null;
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
