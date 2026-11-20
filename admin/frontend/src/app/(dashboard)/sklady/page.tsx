'use client';

import { useEffect, useState } from 'react';

import LineupEditor, { LineupStatusBadge } from '@/components/lineups/LineupEditor';
import CustomSelect from '@/components/ui/CustomSelect';
import { useToast } from '@/context/ToastContext';
import type { Season } from '@/types/calendar';
import { getErrorMessage } from '@/types/calendar';
import type { LineupStatus, SeasonLineupOverview } from '@/types/lineups';
import { LINEUP_STATUS_COLORS, LINEUP_STATUS_LABELS } from '@/types/lineups';
import { api } from '@/utils/api';

const STATUSES: LineupStatus[] = ['draft', 'submitted', 'approved', 'published'];

function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function defaultSeasonId(seasons: Season[]): number | null {
  const today = todayIso();
  const current = seasons.find(season => season.starts_on <= today && today <= season.ends_on);
  return (current ?? seasons[0])?.id ?? null;
}

function shortDate(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function LineupsPage() {
  const { showToast } = useToast();
  const [seasons, setSeasons] = useState<Season[] | null>(null);
  const [selectedSeasonId, setSelectedSeasonId] = useState<number | null>(null);
  const [overview, setOverview] = useState<SeasonLineupOverview | null>(null);
  const [overviewError, setOverviewError] = useState<{ seasonId: number; message: string } | null>(null);
  const [version, setVersion] = useState(0);
  const [selected, setSelected] = useState<{ eventId: number; sectionId: number | null } | null>(null);
  const [statusFilter, setStatusFilter] = useState<LineupStatus | ''>('');

  useEffect(() => {
    let cancelled = false;
    api.seasons.list()
      .then(rows => { if (!cancelled) setSeasons(rows); })
      .catch(error => {
        if (cancelled) return;
        setSeasons([]);
        showToast(getErrorMessage(error, 'Nie udało się wczytać sezonów'), 'error');
      });
    return () => { cancelled = true; };
  }, [showToast]);

  const activeSeasonId = selectedSeasonId ?? (seasons ? defaultSeasonId(seasons) : null);

  useEffect(() => {
    if (!activeSeasonId) return;
    let cancelled = false;
    api.lineups.seasonOverview(activeSeasonId)
      .then(result => { if (!cancelled) { setOverview(result); setOverviewError(null); } })
      .catch(error => { if (!cancelled) setOverviewError({ seasonId: activeSeasonId, message: getErrorMessage(error, 'Nie udało się wczytać składów') }); });
    return () => { cancelled = true; };
  }, [activeSeasonId, version]);

  const current = overview?.season.id === activeSeasonId ? overview : null;
  const error = overviewError?.seasonId === activeSeasonId ? overviewError.message : null;
  const events = current
    ? current.events.filter(event => !statusFilter || Object.values(event.cells).some(cell => cell.status === statusFilter))
    : [];
  const counts = current
    ? STATUSES.map(status => ({ status, count: current.events.reduce((sum, event) => sum + Object.values(event.cells).filter(cell => cell.status === status).length, 0) }))
    : [];

  return (
    <main className="container">
      <header className="page-header" style={{ marginBottom: '1.25rem' }}>
        <div>
          <h1 style={{ fontWeight: 800 }}>Składy <span style={{ color: 'var(--primary-color)' }}>sekcji</span></h1>
          <p style={{ marginTop: '0.35rem', opacity: 0.58, fontSize: '0.9rem' }}>
            Kierownicy sekcji zgłaszają składy, inspektor je zatwierdza i publikuje muzykom.
          </p>
        </div>
      </header>

      {seasons && seasons.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', marginBottom: '1rem' }}>
          <div style={{ minWidth: '260px' }}>
            <CustomSelect
              options={seasons.map(season => ({ id: season.id, label: `${season.name}${season.status === 'draft' ? ' (szkic)' : ''}` }))}
              value={activeSeasonId ?? ''}
              onChange={value => { setSelectedSeasonId(Number(value)); setSelected(null); }}
              allowEmpty={false}
            />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            <button type="button" className="btn" aria-pressed={statusFilter === ''} onClick={() => setStatusFilter('')} style={{ fontSize: '0.8rem', background: statusFilter === '' ? 'rgba(37,99,235,0.1)' : 'rgba(0,0,0,0.04)' }}>
              Wszystkie
            </button>
            {counts.map(({ status, count }) => (
              <button
                key={status}
                type="button"
                className="btn"
                aria-pressed={statusFilter === status}
                onClick={() => setStatusFilter(previous => (previous === status ? '' : status))}
                style={{ fontSize: '0.8rem', background: statusFilter === status ? LINEUP_STATUS_COLORS[status].background : 'rgba(0,0,0,0.04)', color: statusFilter === status ? LINEUP_STATUS_COLORS[status].color : undefined }}
              >
                {LINEUP_STATUS_LABELS[status]} · {count}
              </button>
            ))}
          </div>
        </div>
      )}

      {seasons === null && <p style={{ opacity: 0.6 }}>Wczytywanie…</p>}
      {seasons?.length === 0 && <div className="glass" style={{ padding: '1.25rem' }}><p style={{ opacity: 0.65 }}>Nie ma jeszcze sezonów. Utwórz sezon w kalendarzu.</p></div>}
      {error && <div className="glass" style={{ padding: '1.25rem' }}><p style={{ color: 'var(--error)' }}>{error}</p></div>}
      {activeSeasonId && !current && !error && <p style={{ opacity: 0.6 }}>Wczytywanie składów…</p>}

      {current && (
        current.events.length === 0 ? (
          <div className="glass" style={{ padding: '1.25rem' }}>
            <p style={{ opacity: 0.65 }}>W tym sezonie żadne wydarzenie nie ma jeszcze wymagań składu. Ustal je w kalendarzu, w zakładce „Wymagania składu”.</p>
          </div>
        ) : (
          <div className="glass" style={{ padding: 0, overflowX: 'auto', marginBottom: '1.25rem' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: '0.7rem 0.9rem', position: 'sticky', left: 0, background: 'var(--card-bg, white)', minWidth: '220px' }}>Wydarzenie</th>
                  {current.sections.map(section => (
                    <th key={section.id} style={{ padding: '0.7rem 0.5rem', fontWeight: 600, whiteSpace: 'nowrap', textAlign: 'center' }}>{section.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {events.map(event => (
                  <tr key={event.id} style={{ borderTop: '1px solid rgba(0,0,0,0.06)', background: selected?.eventId === event.id ? 'rgba(37,99,235,0.04)' : undefined }}>
                    <td style={{ padding: '0.55rem 0.9rem', position: 'sticky', left: 0, background: 'var(--card-bg, white)' }}>
                      <button type="button" onClick={() => setSelected({ eventId: event.id, sectionId: null })} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', color: 'inherit' }}>
                        <div style={{ fontWeight: 700 }}>{event.title}</div>
                        <div style={{ fontSize: '0.76rem', opacity: 0.6 }}>{shortDate(event.event_date)}{event.start_time ? `, ${event.start_time}` : ''}</div>
                      </button>
                    </td>
                    {current.sections.map(section => {
                      const cell = event.cells[String(section.id)];
                      if (!cell) return <td key={section.id} style={{ textAlign: 'center', opacity: 0.25 }}>—</td>;
                      const colors = LINEUP_STATUS_COLORS[cell.status];
                      const active = selected?.eventId === event.id && selected.sectionId === section.id;
                      return (
                        <td key={section.id} style={{ textAlign: 'center', padding: '0.35rem' }}>
                          <button
                            type="button"
                            title={`${section.name}: ${LINEUP_STATUS_LABELS[cell.status]}, ${cell.filled} z ${cell.required}`}
                            aria-label={`${event.title}, ${section.name}: ${LINEUP_STATUS_LABELS[cell.status]}, ${cell.filled} z ${cell.required}`}
                            onClick={() => setSelected({ eventId: event.id, sectionId: section.id })}
                            style={{
                              ...colors, border: active ? `2px solid ${colors.color}` : '2px solid transparent', borderRadius: '8px', padding: '0.25rem 0.55rem',
                              fontWeight: 700, cursor: 'pointer', minWidth: '52px', fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {cell.filled}/{cell.required}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {events.length === 0 && (
                  <tr><td colSpan={current.sections.length + 1} style={{ padding: '1rem', opacity: 0.6 }}>Brak wydarzeń ze składem w tym statusie.</td></tr>
                )}
              </tbody>
            </table>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', padding: '0.7rem 0.9rem', borderTop: '1px solid rgba(0,0,0,0.06)' }}>
              {STATUSES.map(status => <LineupStatusBadge key={status} status={status} />)}
              <span style={{ fontSize: '0.76rem', opacity: 0.55 }}>Liczby: osoby w składzie / wymagane</span>
            </div>
          </div>
        )
      )}

      {selected && (
        <LineupEditor
          key={selected.eventId}
          eventId={selected.eventId}
          sectionId={selected.sectionId}
          onSelectSection={sectionId => setSelected({ eventId: selected.eventId, sectionId })}
          onChanged={() => setVersion(value => value + 1)}
          onClose={() => setSelected(null)}
        />
      )}
    </main>
  );
}
