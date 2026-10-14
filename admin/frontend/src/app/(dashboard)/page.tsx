'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api } from '@/utils/api';
import OnboardingChecklist from './OnboardingChecklist';
import { formatDate, formatDateTime, formatMoney, formatTime, hoursUntil, plural, relativeDeadline, todayIso } from '@/utils/format';

type EventRow = { id: number; title: string; event_date: string; start_time: string; location?: string | null; role: string; organization_id?: number | null };
type Position = { id: number; title: string; quantity: number; accepted_count: number };
type Engagement = { id: number; status: string; performer_name?: string | null; position_title?: string | null; response_deadline?: string | null; event_id?: number | null; event_title?: string | null };
type Hotel = { id: number; event_id: number; hotel_name: string; city: string; confirmation_nr?: string | null; rooms_booked: number; room_rate_eur: number; free_cancellation_deadline?: string | null; status: string };
type Workspace = { event: EventRow; positions: Position[]; engagements: Engagement[]; hotels: Hotel[] };

const UPCOMING_LIMIT = 12;

const kpiCard: React.CSSProperties = { padding: '1.25rem 1.35rem', borderRadius: '12px' };
const kpiLabel: React.CSSProperties = { fontSize: '0.75rem', fontWeight: 700, opacity: 0.6, textTransform: 'uppercase', letterSpacing: '0.5px' };
const kpiValue: React.CSSProperties = { fontSize: '1.9rem', fontWeight: 800, lineHeight: 1.15, margin: '0.35rem 0 0.25rem' };
const kpiHint: React.CSSProperties = { fontSize: '0.8rem', opacity: 0.65, margin: 0 };
const sectionCard: React.CSSProperties = { padding: '1.5rem', borderRadius: '14px' };
const rowCard: React.CSSProperties = { padding: '1rem 1.1rem', borderRadius: '10px', border: '1px solid var(--card-border)', background: 'var(--card-bg)' };

function staffing(positions: Position[]) {
  const needed = positions.reduce((sum, row) => sum + row.quantity, 0);
  const filled = positions.reduce((sum, row) => sum + Math.min(row.accepted_count, row.quantity), 0);
  return { needed, filled, open: needed - filled };
}

export default function OperationsDashboardPage() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [performersCount, setPerformersCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [eventRows, performers] = await Promise.all([
          api.calendar.list().catch(() => []),
          api.workforce.performers.search().catch(() => []),
        ]);
        setPerformersCount(Array.isArray(performers) ? performers.length : 0);
        const today = todayIso();
        const upcoming: EventRow[] = (eventRows as EventRow[])
          .filter(row => row.role === 'concert' && row.event_date >= today)
          .sort((a, b) => `${a.event_date}${a.start_time}`.localeCompare(`${b.event_date}${b.start_time}`))
          .slice(0, UPCOMING_LIMIT);
        const rows = await Promise.all(upcoming.map(async event => {
          const [positions, engagements, hotels] = await Promise.all([
            api.workforce.positions.list(event.id).catch(() => []),
            api.workforce.engagements.listForEvent(event.id).catch(() => []),
            api.workforce.hotels.list(event.id).catch(() => []),
          ]);
          return { event, positions, engagements, hotels };
        }));
        setWorkspaces(rows);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const totals = useMemo(() => {
    const open = workspaces.reduce((sum, ws) => sum + staffing(ws.positions).open, 0);
    const pending = workspaces.flatMap(ws => ws.engagements.filter(row => row.status === 'sent'));
    const urgentPending = pending.filter(row => {
      const hours = hoursUntil(row.response_deadline);
      return hours !== null && hours >= 0 && hours <= 48;
    });
    const hotels = workspaces
      .flatMap(ws => ws.hotels.map(hotel => ({ hotel, event: ws.event })))
      .filter(({ hotel }) => (hoursUntil(hotel.free_cancellation_deadline) ?? -1) >= 0)
      .sort((a, b) => (a.hotel.free_cancellation_deadline || '').localeCompare(b.hotel.free_cancellation_deadline || ''));
    const hotelsSoon = hotels.filter(({ hotel }) => (hoursUntil(hotel.free_cancellation_deadline) ?? 999) <= 72);
    const declined = workspaces.flatMap(ws => ws.engagements.filter(row => row.status === 'declined').map(row => ({ row, event: ws.event })));
    return { open, pending, urgentPending, hotels, hotelsSoon, declined };
  }, [workspaces]);

  if (loading) {
    return (
      <div className="container" style={{ padding: '5rem 1.5rem', textAlign: 'center' }}>
        <div className="spinner" style={{ margin: '0 auto 1.5rem' }}></div>
        <p style={{ opacity: 0.7 }}>Ładowanie pulpitu operacyjnego…</p>
      </div>
    );
  }

  const nextConcert = workspaces[0]?.event;

  return (
    <main className="container" style={{ paddingBottom: '4rem', maxWidth: '1280px' }}>
      <header style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1.25rem' }}>
        <div>
          <h1 style={{ fontSize: '1.85rem', fontWeight: 800, margin: 0, letterSpacing: '-0.5px' }}>
            Pulpit <span style={{ color: 'var(--primary-color)' }}>operacyjny</span>
          </h1>
          <p style={{ opacity: 0.65, fontSize: '0.95rem', margin: '0.3rem 0 0' }}>
            Najbliższe koncerty, wolne miejsca w składzie, odpowiedzi wykonawców i terminy rezerwacji hotelowych.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link href="/obsada" className="btn btn-primary">Obsada i angaże</Link>
          <Link href="/kalendarz" className="btn btn-accent">Kalendarz</Link>
        </div>
      </header>

      <OnboardingChecklist />

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div className="glass" style={{ ...kpiCard, borderLeft: '4px solid var(--primary-color)' }}>
          <span style={kpiLabel}>Nadchodzące koncerty</span>
          <div style={kpiValue}>{workspaces.length}</div>
          <p style={kpiHint}>{nextConcert ? `Najbliższy: ${formatDate(nextConcert.event_date)}` : 'Brak zaplanowanych koncertów'} · {performersCount} wykonawców w bazie</p>
        </div>
        <div className="glass" style={{ ...kpiCard, borderLeft: `4px solid ${totals.open ? 'var(--warning)' : 'var(--success)'}` }}>
          <span style={kpiLabel}>Wolne miejsca w składach</span>
          <div style={kpiValue}>{totals.open}</div>
          <p style={kpiHint}>Pozycje bez potwierdzonego wykonawcy</p>
        </div>
        <div className="glass" style={{ ...kpiCard, borderLeft: `4px solid ${totals.urgentPending.length ? 'var(--error)' : 'var(--primary-color)'}` }}>
          <span style={kpiLabel}>Oczekujące odpowiedzi</span>
          <div style={kpiValue}>{totals.pending.length}</div>
          <p style={kpiHint}>{totals.urgentPending.length ? `${totals.urgentPending.length} z terminem w ciągu 48 h` : 'Brak pilnych terminów'}</p>
        </div>
        <div className="glass" style={{ ...kpiCard, borderLeft: `4px solid ${totals.hotelsSoon.length ? 'var(--error)' : 'var(--success)'}` }}>
          <span style={kpiLabel}>Hotele do decyzji</span>
          <div style={kpiValue}>{totals.hotelsSoon.length}</div>
          <p style={kpiHint}>Bezpłatna rezygnacja w ciągu 72 h</p>
        </div>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(520px, 100%), 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
        <section className="glass" style={sectionCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.1rem', gap: '1rem' }}>
            <div>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>Najbliższe koncerty</h2>
              <p style={{ fontSize: '0.82rem', opacity: 0.6, margin: '0.2rem 0 0' }}>Stan kompletowania składu</p>
            </div>
            <Link href="/obsada" className="btn btn-accent" style={{ fontSize: '0.72rem' }}>Wszystkie</Link>
          </div>
          {workspaces.length === 0 ? (
            <p style={{ padding: '2rem', textAlign: 'center', opacity: 0.55 }}>Brak zaplanowanych koncertów. Dodaj termin w kalendarzu.</p>
          ) : (
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {workspaces.slice(0, 6).map(({ event, positions, engagements }) => {
                const { needed, filled, open } = staffing(positions);
                const pct = needed ? Math.round((filled / needed) * 100) : 0;
                const pending = engagements.filter(row => row.status === 'sent').length;
                return (
                  <Link key={event.id} href={`/obsada?eventId=${event.id}`} className="table-row-hover" style={{ ...rowCard, textDecoration: 'none', color: 'inherit', display: 'block' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'baseline' }}>
                      <strong style={{ fontSize: '0.98rem' }}>{event.title}</strong>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatDate(event.event_date, true)} · {formatTime(event.start_time)}</span>
                    </div>
                    <div style={{ fontSize: '0.8rem', opacity: 0.6, margin: '0.2rem 0 0.6rem' }}>{event.location || 'Miejsce do ustalenia'}</div>
                    <div style={{ height: 6, borderRadius: 99, background: 'rgba(15,23,42,0.08)', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: open ? 'var(--primary-color)' : 'var(--success)' }} />
                    </div>
                    <div style={{ display: 'flex', gap: '1rem', fontSize: '0.78rem', marginTop: '0.45rem', opacity: 0.8, flexWrap: 'wrap' }}>
                      <span><strong>{filled}/{needed}</strong> potwierdzonych</span>
                      {open > 0 && <span style={{ color: 'var(--warning)', fontWeight: 700 }}>{open} {plural(open, 'wolne miejsce', 'wolne miejsca', 'wolnych miejsc')}</span>}
                      {pending > 0 && <span>{pending} {plural(pending, 'czeka', 'czekają', 'czeka')} na odpowiedź</span>}
                      {needed === 0 && <span>Brak zdefiniowanych pozycji</span>}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="glass" style={sectionCard}>
          <div style={{ marginBottom: '1.1rem' }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>Terminy bezpłatnej rezygnacji z hoteli</h2>
            <p style={{ fontSize: '0.82rem', opacity: 0.6, margin: '0.2rem 0 0' }}>Zwolnienie pokoju przed terminem nie trafia na fakturę</p>
          </div>
          {totals.hotels.length === 0 ? (
            <p style={{ padding: '2rem', textAlign: 'center', opacity: 0.55 }}>Brak aktywnych rezerwacji z terminem rezygnacji.</p>
          ) : (
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {totals.hotels.map(({ hotel, event }) => {
                const hours = hoursUntil(hotel.free_cancellation_deadline) ?? 0;
                const tone = hours <= 24 ? 'var(--error)' : hours <= 72 ? 'var(--warning)' : 'var(--success)';
                return (
                  <div key={hotel.id} style={{ ...rowCard, borderLeft: `4px solid ${tone}`, display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <div style={{ flex: '1 1 260px' }}>
                      <strong>{hotel.hotel_name}</strong>
                      <div style={{ fontSize: '0.8rem', opacity: 0.65 }}>{event.title} · rezerwacja {hotel.confirmation_nr || '—'} · {hotel.rooms_booked} pok.</div>
                      <div style={{ fontSize: '0.8rem', marginTop: '0.3rem', color: tone, fontWeight: 700 }}>
                        Do {formatDateTime(hotel.free_cancellation_deadline)} ({relativeDeadline(hotel.free_cancellation_deadline)})
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 800 }}>{formatMoney(hotel.room_rate_eur, 'EUR')}</div>
                      <div style={{ fontSize: '0.72rem', opacity: 0.55 }}>za pokój / noc</div>
                      <Link href={`/obsada?eventId=${event.id}`} style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary-color)' }}>Otwórz skład</Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <section className="glass" style={sectionCard}>
        <h2 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0 0 1rem' }}>Wymaga uwagi</h2>
        {totals.urgentPending.length === 0 && totals.declined.length === 0 ? (
          <p style={{ opacity: 0.55 }}>Wszystko pod kontrolą — brak pilnych terminów i odmów.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.75rem' }}>
            {totals.urgentPending.map(row => (
              <Link key={`p-${row.id}`} href={`/obsada?eventId=${row.event_id}`} style={{ ...rowCard, textDecoration: 'none', color: 'inherit', borderLeft: '4px solid var(--error)' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--error)', textTransform: 'uppercase' }}>Termin odpowiedzi {relativeDeadline(row.response_deadline)}</div>
                <strong style={{ display: 'block', marginTop: '0.2rem' }}>{row.performer_name}</strong>
                <span style={{ fontSize: '0.8rem', opacity: 0.65 }}>{row.event_title} · {row.position_title}</span>
              </Link>
            ))}
            {totals.declined.map(({ row, event }) => (
              <Link key={`d-${row.id}`} href={`/obsada?eventId=${event.id}`} style={{ ...rowCard, textDecoration: 'none', color: 'inherit', borderLeft: '4px solid var(--warning)' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--warning)', textTransform: 'uppercase' }}>Odmowa — potrzebne zastępstwo</div>
                <strong style={{ display: 'block', marginTop: '0.2rem' }}>{row.performer_name}</strong>
                <span style={{ fontSize: '0.8rem', opacity: 0.65 }}>{event.title} · {row.position_title}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
