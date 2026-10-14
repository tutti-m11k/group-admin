'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api } from '@/utils/api';
import { useToast } from '@/context/ToastContext';
import { formatDate, formatMoney, formatTime, todayIso } from '@/utils/format';

type Organization = { id: number; name: string };
type EventRow = { id: number; title: string; event_date: string; start_time: string; location?: string | null; role: string; organization_id?: number | null };
type Engagement = { id: number; performer_id: number; performer_name?: string | null; position_title?: string | null; instrument?: string | null; status: string };

// Stawki diet: krajowa wg rozporządzenia (45 PLN), zagraniczne zgodne z kalkulatorem API.
const RATE_PRESETS = [
  { id: 'PL', label: 'Polska — 45 PLN', rate: 45, currency: 'PLN' },
  { id: 'DE', label: 'Niemcy — 49 EUR', rate: 49, currency: 'EUR' },
  { id: 'AT', label: 'Austria — 52 EUR', rate: 52, currency: 'EUR' },
  { id: 'CZ', label: 'Czechy — 41 EUR', rate: 41, currency: 'EUR' },
];

const DAY_MS = 24 * 60 * 60 * 1000;

function daysBetween(from: string, to: string) {
  return Math.round((new Date(`${to}T12:00:00`).getTime() - new Date(`${from}T12:00:00`).getTime()) / DAY_MS);
}

function addDays(iso: string, days: number) {
  return new Date(new Date(`${iso}T12:00:00`).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

// Domyślnie zaznaczamy pierwszą „trasę”: koncerty w odstępie max 2 dni.
function firstTour(events: EventRow[]) {
  for (let i = 0; i < events.length; i++) {
    const group = [events[i]];
    while (i + 1 < events.length && daysBetween(events[i].event_date, events[i + 1].event_date) <= 2) group.push(events[++i]);
    if (group.length > 1) return group.map(row => row.id);
  }
  return events.slice(0, 1).map(row => row.id);
}

export default function PerDiemPage() {
  const { showToast } = useToast();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState<number | null>(null);
  const [events, setEvents] = useState<EventRow[]>([]);
  // null = domyślny wybór (pierwsza trasa organizacji), lista = wybór użytkownika
  const [customSelection, setCustomSelection] = useState<number[] | null>(null);
  const [engagements, setEngagements] = useState<Record<number, Engagement[]>>({});
  const [presetId, setPresetId] = useState('PL');
  const [travelDays, setTravelDays] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.workforce.organizations.list(), api.calendar.list()])
      .then(([orgRows, eventRows]) => {
        setOrganizations(orgRows);
        setOrganizationId(orgRows[0]?.id || null);
        setEvents((eventRows as EventRow[]).filter(row => row.role === 'concert' && row.event_date >= todayIso())
          .sort((a, b) => a.event_date.localeCompare(b.event_date)));
      })
      .catch(error => showToast(error instanceof Error ? error.message : 'Nie udało się wczytać koncertów.', 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const orgEvents = useMemo(() => events.filter(row => row.organization_id === organizationId), [events, organizationId]);

  const selectedIds = useMemo(() => customSelection ?? firstTour(orgEvents), [customSelection, orgEvents]);

  useEffect(() => {
    const missing = selectedIds.filter(id => !engagements[id]);
    if (missing.length === 0) return;
    Promise.all(missing.map(id => api.workforce.engagements.listForEvent(id).then((rows: Engagement[]) => [id, rows] as const)))
      .then(pairs => setEngagements(previous => ({ ...previous, ...Object.fromEntries(pairs) })))
      .catch(error => showToast(error instanceof Error ? error.message : 'Nie udało się wczytać składu.', 'error'));
  }, [selectedIds, engagements, showToast]);

  const preset = RATE_PRESETS.find(row => row.id === presetId) || RATE_PRESETS[0];
  const selectedEvents = useMemo(() => orgEvents.filter(row => selectedIds.includes(row.id)), [orgEvents, selectedIds]);

  const schedule = useMemo(() => {
    if (selectedEvents.length === 0) return [];
    const first = selectedEvents[0].event_date;
    const span = daysBetween(first, selectedEvents[selectedEvents.length - 1].event_date);
    return Array.from({ length: span + 1 }, (_, index) => {
      const date = addDays(first, index);
      const concert = selectedEvents.find(row => row.event_date === date);
      return { date, concert };
    });
  }, [selectedEvents]);

  const rows = useMemo(() => {
    const byPerformer = new Map<number, { name: string; positions: Set<string>; dates: string[]; withdrawn: boolean }>();
    for (const event of selectedEvents) {
      for (const row of engagements[event.id] || []) {
        if (row.status !== 'accepted' && row.status !== 'cancelled') continue;
        const entry = byPerformer.get(row.performer_id) || { name: row.performer_name || `Wykonawca #${row.performer_id}`, positions: new Set<string>(), dates: [], withdrawn: false };
        entry.positions.add(row.position_title || row.instrument || '');
        if (row.status === 'accepted') entry.dates.push(event.event_date);
        byPerformer.set(row.performer_id, entry);
      }
    }
    return Array.from(byPerformer.entries()).map(([id, entry]) => {
      const dates = entry.dates.sort();
      // Diety należą się za koncerty, dni wolne pomiędzy nimi oraz przejazdy.
      const days = dates.length ? daysBetween(dates[0], dates[dates.length - 1]) + 1 + travelDays : 0;
      return { id, name: entry.name, positions: Array.from(entry.positions).filter(Boolean).join(', '), concerts: dates.length, days, total: days * preset.rate };
    }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  }, [selectedEvents, engagements, travelDays, preset.rate]);

  const filteredRows = rows.filter(row => !search || `${row.name} ${row.positions}`.toLowerCase().includes(search.toLowerCase()));
  const activeRows = rows.filter(row => row.days > 0);
  const totalBudget = activeRows.reduce((sum, row) => sum + row.total, 0);
  const tourDays = schedule.length ? schedule.length + travelDays : 0;

  const toggleEvent = (id: number) => setCustomSelection(selectedIds.includes(id) ? selectedIds.filter(value => value !== id) : [...selectedIds, id]);

  return (
    <main className="container" style={{ paddingBottom: '4rem', maxWidth: '1240px' }}>
      <header style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.85rem', fontWeight: 800, margin: 0, letterSpacing: '-0.5px' }}>
            Diety <span style={{ color: 'var(--primary-color)' }}>i koszty trasy</span>
          </h1>
          <p style={{ opacity: .65, fontSize: '.95rem', margin: '.3rem 0 0' }}>
            Dni diety liczone z kalendarza koncertów i potwierdzonych angaży — koncerty, dni wolne w trasie i przejazdy.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '.75rem' }}>
          <button type="button" onClick={() => window.print()} className="btn btn-accent">Drukuj zestawienie</button>
          <Link href="/obsada" className="btn btn-primary">Obsada</Link>
        </div>
      </header>

      <section className="glass" style={{ padding: '1.35rem', borderRadius: '14px', marginBottom: '1.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', alignItems: 'end' }}>
        <label>
          <span style={labelStyle}>Organizacja</span>
          <select style={fieldStyle} value={organizationId || ''} onChange={e => { setOrganizationId(Number(e.target.value) || null); setCustomSelection(null); }}>
            {organizations.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </label>
        <label>
          <span style={labelStyle}>Stawka diety</span>
          <select style={fieldStyle} value={presetId} onChange={e => setPresetId(e.target.value)}>
            {RATE_PRESETS.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
          </select>
        </label>
        <label>
          <span style={labelStyle}>Dni przejazdu (dojazd + powrót)</span>
          <input type="number" min={0} max={10} style={fieldStyle} value={travelDays} onChange={e => setTravelDays(Math.max(0, Number(e.target.value) || 0))} />
        </label>
      </section>

      <section className="glass" style={{ padding: '1.35rem', borderRadius: '14px', marginBottom: '1.5rem' }}>
        <h2 style={sectionTitle}>Koncerty w zestawieniu</h2>
        {loading ? <p style={{ opacity: .6 }}>Ładowanie…</p> : orgEvents.length === 0 ? (
          <p style={{ opacity: .6 }}>Brak nadchodzących koncertów tej organizacji.</p>
        ) : (
          <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap' }}>
            {orgEvents.map(row => {
              const active = selectedIds.includes(row.id);
              return (
                <button key={row.id} type="button" onClick={() => toggleEvent(row.id)} className="btn"
                  style={{ textTransform: 'none', letterSpacing: 0, fontSize: '.82rem', fontWeight: 600, border: `1px solid ${active ? 'var(--primary-color)' : 'var(--card-border)'}`, background: active ? 'rgba(37, 99, 235, 0.08)' : 'var(--card-bg)', color: active ? 'var(--primary-color)' : 'inherit' }}>
                  {active ? '✓ ' : ''}{formatDate(row.event_date)} · {row.title}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
        <div className="glass" style={{ ...kpiCard, borderLeft: '4px solid var(--primary-color)' }}>
          <span style={kpiLabel}>Budżet diet</span>
          <div style={kpiValue}>{formatMoney(totalBudget, preset.currency)}</div>
          <p style={kpiHint}>{activeRows.length} osób w składzie</p>
        </div>
        <div className="glass" style={{ ...kpiCard, borderLeft: '4px solid var(--success)' }}>
          <span style={kpiLabel}>Dni w trasie</span>
          <div style={kpiValue}>{tourDays}</div>
          <p style={kpiHint}>{selectedEvents.length} koncertów · {schedule.filter(day => !day.concert).length} dni wolnych · {travelDays} przejazdów</p>
        </div>
        <div className="glass" style={{ ...kpiCard, borderLeft: '4px solid var(--warning)' }}>
          <span style={kpiLabel}>Koszt jednego dnia</span>
          <div style={kpiValue}>{formatMoney(activeRows.length * preset.rate, preset.currency)}</div>
          <p style={kpiHint}>Tyle kosztuje każdy dodatkowy dzień w kalendarzu</p>
        </div>
      </section>

      {schedule.length > 0 && (
        <section className="glass" style={{ padding: '1.35rem', borderRadius: '14px', marginBottom: '1.5rem' }}>
          <h2 style={sectionTitle}>Harmonogram dni dietowych</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '.75rem' }}>
            {schedule.map((day, index) => (
              <div key={day.date} style={{ padding: '.9rem 1rem', borderRadius: '10px', border: `1px solid ${day.concert ? 'rgba(37, 99, 235, 0.3)' : 'var(--card-border)'}`, background: day.concert ? 'rgba(37, 99, 235, 0.04)' : 'var(--card-bg)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.75rem', fontWeight: 800, textTransform: 'uppercase', opacity: .75 }}>
                  <span>Dzień {index + 1}</span>
                  <span style={{ color: day.concert ? 'var(--primary-color)' : 'var(--warning)' }}>{day.concert ? 'Koncert' : 'Dzień wolny'}</span>
                </div>
                <div style={{ fontWeight: 700, marginTop: '.35rem' }}>{formatDate(day.date, true)}</div>
                <div style={{ fontSize: '.8rem', opacity: .65, marginTop: '.15rem' }}>{day.concert ? `${formatTime(day.concert.start_time)} · ${day.concert.location || day.concert.title}` : 'Pobyt w trasie'}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="glass" style={{ padding: '1.35rem', borderRadius: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
          <div>
            <h2 style={{ ...sectionTitle, margin: 0 }}>Należności per wykonawca</h2>
            <p style={{ fontSize: '.82rem', opacity: .6, margin: '.2rem 0 0' }}>Osoby zdjęte ze składu pozostają na liście z kwotą 0.</p>
          </div>
          <input type="search" placeholder="Filtruj osobę lub pozycję…" value={search} onChange={e => setSearch(e.target.value)} style={{ ...fieldStyle, width: 260 }} />
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '.88rem' }}>
            <thead>
              <tr style={{ background: 'rgba(0,0,0,0.03)' }}>
                <th style={th}>Wykonawca</th>
                <th style={th}>Pozycja</th>
                <th style={{ ...th, textAlign: 'center' }}>Koncerty</th>
                <th style={{ ...th, textAlign: 'center' }}>Dni diety</th>
                <th style={{ ...th, textAlign: 'right' }}>Do wypłaty</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr><td colSpan={5} style={{ padding: '2.5rem', textAlign: 'center', opacity: .55 }}>Brak potwierdzonych angaży w wybranych koncertach.</td></tr>
              ) : filteredRows.map(row => (
                <tr key={row.id} style={{ borderTop: '1px solid var(--card-border)', opacity: row.days ? 1 : .55 }}>
                  <td style={{ ...td, fontWeight: 700 }}>{row.name}</td>
                  <td style={td}>{row.positions}</td>
                  <td style={{ ...td, textAlign: 'center' }}>{row.concerts}</td>
                  <td style={{ ...td, textAlign: 'center', fontWeight: 700 }}>{row.days}</td>
                  <td style={{ ...td, textAlign: 'right', fontWeight: 800, color: row.days ? 'var(--success)' : 'var(--error)' }}>
                    {row.days ? formatMoney(row.total, preset.currency) : 'zdjęty ze składu'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

const labelStyle: React.CSSProperties = { display: 'block', fontSize: '.8rem', fontWeight: 700, marginBottom: '.4rem', opacity: .7 };
const fieldStyle: React.CSSProperties = { width: '100%', padding: '.7rem .85rem', borderRadius: '10px', border: '1px solid var(--card-border)', background: 'var(--card-bg)', color: 'inherit' };
const sectionTitle: React.CSSProperties = { fontSize: '1.1rem', fontWeight: 800, marginBottom: '1rem' };
const kpiCard: React.CSSProperties = { padding: '1.25rem 1.35rem', borderRadius: '12px' };
const kpiLabel: React.CSSProperties = { fontSize: '.75rem', fontWeight: 700, opacity: .6, textTransform: 'uppercase', letterSpacing: '.5px' };
const kpiValue: React.CSSProperties = { fontSize: '1.8rem', fontWeight: 800, margin: '.3rem 0 .2rem' };
const kpiHint: React.CSSProperties = { fontSize: '.8rem', opacity: .65, margin: 0 };
const th: React.CSSProperties = { padding: '.85rem', textAlign: 'left', fontWeight: 700, fontSize: '.78rem', textTransform: 'uppercase', opacity: .65 };
const td: React.CSSProperties = { padding: '.85rem' };
