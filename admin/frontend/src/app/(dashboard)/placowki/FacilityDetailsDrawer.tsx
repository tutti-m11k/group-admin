'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/utils/api';
import type { CalendarEvent } from '@/types/calendar';

interface FacilityDetailsDrawerProps {
  isOpen: boolean;
  facility: FacilityDetails | null;
  onClose: () => void;
  onEdit: () => void;
  onNotes: () => void;
  onAddEvent: () => void;
  onMail: () => void;
  onDelete: () => void;
}

interface FacilityNote {
  id: number;
  author_name: string;
  content: string;
  created_at: string;
}

export interface FacilityDetails {
  id: number;
  code: string;
  name: string;
  city?: string | null;
  region?: string | null;
  email?: string | null;
  address?: string | null;
  coordinator_name?: string | null;
  coordinator_phone?: string | null;
  stage_dimensions?: string | null;
  loading_dock_info?: string | null;
  curfew?: string | null;
  house_tech_contact?: string | null;
  dressing_rooms?: string | null;
  piano_info?: string | null;
  unit_price?: number | null;
  total_price?: number | null;
  funnel_status?: string | null;
  notes_list?: FacilityNote[];
}

interface BillingSummary {
  status: string;
  total_price: number | null;
  paid_sum: number;
  remaining: number | null;
  next_due_date: string | null;
}

const BILLING_LABELS: Record<string, string> = {
  setup: 'Do konfiguracji',
  green: 'W terminie',
  yellow: 'Zaległość do 14 dni',
  red: 'Zaległość krytyczna',
  paid: 'Opłacone',
};

const formatMoney = (value: number | null | undefined) =>
  value == null
    ? '—'
    : value.toLocaleString('pl-PL', { style: 'currency', currency: 'PLN', maximumFractionDigits: 0 });

const formatDate = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

export default function FacilityDetailsDrawer({
  isOpen,
  facility,
  onClose,
  onEdit,
  onNotes,
  onAddEvent,
  onMail,
  onDelete,
}: FacilityDetailsDrawerProps) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [billing, setBilling] = useState<BillingSummary | null>(null);
  const [loadedFacilityCode, setLoadedFacilityCode] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !facility) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEscape);
    document.body.style.overflow = 'hidden';

    Promise.all([
      api.calendar.list().catch(() => []),
      api.billing.listFacilities().catch(() => []),
    ])
      .then(([calendarRows, billingRows]) => {
        const facilityEvents = (calendarRows as CalendarEvent[])
          .filter(event => event.facility_code === facility.code)
          .sort((a, b) => `${a.event_date}T${a.start_time}`.localeCompare(`${b.event_date}T${b.start_time}`));
        setEvents(facilityEvents);
        setBilling((billingRows as Array<BillingSummary & { id: number }>).find(row => row.id === facility.id) || null);
        setLoadedFacilityCode(facility.code);
      });

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [facility, isOpen, onClose]);

  const upcomingEvents = useMemo(() => {
    const today = new Date();
    const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    return events.filter(event => event.event_date >= localToday).slice(0, 5);
  }, [events]);

  if (!isOpen || !facility) return null;

  const notes = Array.isArray(facility.notes_list) ? facility.notes_list.slice(0, 3) : [];
  const loading = loadedFacilityCode !== facility.code;

  return (
    <div className="facility-drawer-overlay" role="presentation" onMouseDown={event => event.target === event.currentTarget && onClose()}>
      <aside className="facility-drawer glass" role="dialog" aria-modal="true" aria-labelledby="facility-drawer-title">
        <header className="facility-drawer__header">
          <div style={{ minWidth: 0 }}>
            <div className="facility-drawer__eyebrow">Rider Techniczny & Karta Sali · {facility.code}</div>
            <h2 id="facility-drawer-title" className="facility-drawer__title">{facility.name}</h2>
            <p className="facility-drawer__subtitle">{[facility.city, facility.region].filter(Boolean).join(' · ') || 'Brak lokalizacji'}</p>
          </div>
          <button type="button" className="facility-drawer__close" onClick={onClose} aria-label="Zamknij panel">×</button>
        </header>

        <div className="facility-drawer__actions">
          <button type="button" className="btn btn-primary" onClick={onAddEvent}>+ Dodaj koncert</button>
          <button type="button" className="btn glass" onClick={onMail}>✉ Wyślij e-mail</button>
          <button type="button" className="btn glass" onClick={onNotes}>💬 Notatki</button>
          <button type="button" className="btn glass" onClick={onEdit}>Edytuj dane techniczne</button>
        </div>

        <div className="facility-drawer__body">
          <section className="facility-summary-grid">
            <article className="facility-summary-card">
              <span>Wymiary sceny</span>
              <strong>{facility.stage_dimensions || '14m x 10m'}</strong>
            </article>
            <article className="facility-summary-card">
              <span>Curfew (cisza)</span>
              <strong>{facility.curfew || '23:00'}</strong>
            </article>
            <article className="facility-summary-card">
              <span>Rampa / TIR</span>
              <strong className="facility-summary-card__small">{facility.loading_dock_info || 'Rampa z tyłu sceny'}</strong>
            </article>
            <article className="facility-summary-card">
              <span>Garderoby orkiestry</span>
              <strong>{facility.dressing_rooms || '4 pokoje'}</strong>
            </article>
          </section>

          <section className="facility-drawer__section">
            <div className="facility-drawer__section-heading">
              <h3>Obsługa techniczna i kontakt na miejscu</h3>
            </div>
            <dl className="facility-details-list">
              <div><dt>Adres obiektu</dt><dd>{facility.address || '—'}</dd></div>
              <div><dt>Koordynator obiektu</dt><dd>{facility.coordinator_name || '—'}</dd></div>
              <div><dt>Telefon dyżurnego</dt><dd>{facility.coordinator_phone || '—'}</dd></div>
              <div><dt>E-mail obiektu</dt><dd>{facility.email || '—'}</dd></div>
              <div><dt>Akustyk / Światło</dt><dd>{facility.house_tech_contact || 'Kontakt przez dyżurnego'}</dd></div>
              <div><dt>Fortepian / Klawisz</dt><dd>{facility.piano_info || 'Steinway D-274 (strój 442Hz)'}</dd></div>
            </dl>
          </section>

          <section className="facility-drawer__section">
            <div className="facility-drawer__section-heading">
              <h3>Rozliczenia</h3>
              <Link href="/rozliczenia">Otwórz rozliczenia →</Link>
            </div>
            {loading ? (
              <p className="facility-drawer__muted">Ładowanie danych…</p>
            ) : billing ? (
              <div className="facility-billing-summary">
                <div><span>Status</span><strong>{BILLING_LABELS[billing.status] || billing.status}</strong></div>
                <div><span>Umowa</span><strong>{formatMoney(billing.total_price)}</strong></div>
                <div><span>Opłacono</span><strong>{formatMoney(billing.paid_sum)}</strong></div>
                <div><span>Pozostało</span><strong>{formatMoney(billing.remaining)}</strong></div>
              </div>
            ) : (
              <p className="facility-drawer__muted">Dane rozliczeń są niedostępne dla tej roli.</p>
            )}
          </section>

          <section className="facility-drawer__section">
            <div className="facility-drawer__section-heading">
              <h3>Najbliższe wydarzenia</h3>
              <Link href="/kalendarz">Pełny kalendarz →</Link>
            </div>
            {loading ? (
              <p className="facility-drawer__muted">Ładowanie kalendarza…</p>
            ) : upcomingEvents.length > 0 ? (
              <div className="facility-timeline">
                {upcomingEvents.map(event => (
                  <div key={event.id} className="facility-timeline__item">
                    <time>{formatDate(event.event_date)} · {event.start_time.slice(0, 5)}</time>
                    <strong>{event.title}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <p className="facility-drawer__muted">Brak zaplanowanych wydarzeń.</p>
            )}
          </section>

          <section className="facility-drawer__section">
            <div className="facility-drawer__section-heading">
              <h3>Ostatnie notatki</h3>
              <button type="button" onClick={onNotes}>Zobacz wszystkie →</button>
            </div>
            {notes.length > 0 ? notes.map(note => (
              <article key={note.id} className="facility-note-preview">
                <p>{note.content}</p>
                <span>{note.author_name} · {formatDate(note.created_at)}</span>
              </article>
            )) : <p className="facility-drawer__muted">Brak notatek dla tej sali.</p>}
          </section>
        </div>

        <footer className="facility-drawer__footer">
          <button type="button" className="btn" onClick={onDelete} style={{ color: 'var(--error)', background: 'rgba(255,23,68,0.08)' }}>
            Usuń obiekt z bazy
          </button>
        </footer>
      </aside>
    </div>
  );
}
