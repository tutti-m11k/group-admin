'use client';

import { useState } from 'react';

import CustomSelect from '@/components/ui/CustomSelect';
import { useToast } from '@/context/ToastContext';
import { api } from '@/utils/api';
import type { EventType, Season, SeasonGap } from '@/types/calendar';
import { AWAY_CONCERT_COLOR, EVENT_TYPE_COLORS, EVENT_TYPE_LABELS, SEASON_FIELD_LABELS, getErrorMessage } from '@/types/calendar';

export const ALL_EVENTS = 0;

interface SeasonBarProps {
  seasons: Season[];
  selectedSeasonId: number;
  onSelect: (seasonId: number) => void;
  canManage: boolean;
  canPublish: boolean;
  onCreate: () => void;
  onEdit: (season: Season) => void;
  onPublished: () => void;
  onOpenEvent: (eventId: number) => void;
}

const formatDate = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' });

export default function SeasonBar({ seasons, selectedSeasonId, onSelect, canManage, canPublish, onCreate, onEdit, onPublished, onOpenEvent }: SeasonBarProps) {
  const { showToast } = useToast();
  const [confirming, setConfirming] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [gaps, setGaps] = useState<SeasonGap[]>([]);
  const season = seasons.find(row => row.id === selectedSeasonId) ?? null;

  const publish = async () => {
    if (!season) return;
    setPublishing(true);
    try {
      await api.seasons.publish(season.id);
      setConfirming(false);
      setGaps([]);
      showToast(`Sezon „${season.name}” jest opublikowany. Pracownicy dostali powiadomienie.`, 'success');
      onPublished();
    } catch (error: unknown) {
      setConfirming(false);
      const detail = (error as { detail?: { events?: SeasonGap[] } }).detail;
      if (detail?.events?.length) {
        setGaps(detail.events);
      } else {
        showToast(getErrorMessage(error, 'Nie udało się opublikować sezonu'), 'error');
      }
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="glass" style={{ marginBottom: '1rem', padding: '0.9rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div style={{ minWidth: '240px', flex: '0 1 320px' }}>
          <CustomSelect
            options={[
              ...seasons.map(row => ({ id: row.id, label: `${row.name}${row.status === 'published' ? '' : ' (szkic)'}` })),
              { id: ALL_EVENTS, label: 'Wszystkie terminy' },
            ]}
            value={selectedSeasonId}
            onChange={value => { setGaps([]); onSelect(Number(value)); }}
            placeholder="Wybierz sezon"
            allowEmpty={false}
          />
        </div>

        {season && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', fontSize: '0.86rem' }}>
            <span style={{
              padding: '0.2rem 0.6rem', borderRadius: '999px', fontWeight: 700, fontSize: '0.75rem',
              background: season.status === 'published' ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.14)',
              color: season.status === 'published' ? '#047857' : '#92400e',
            }}>
              {season.status === 'published' ? 'Opublikowany' : 'Szkic'}
            </span>
            <span style={{ opacity: 0.7 }}>{formatDate(season.starts_on)} – {formatDate(season.ends_on)} · wydarzeń: {season.event_count}</span>
          </div>
        )}

        <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {canManage && season && (
            <button type="button" className="btn" onClick={() => onEdit(season)} style={{ background: 'rgba(0,0,0,0.05)' }}>Edytuj sezon</button>
          )}
          {canManage && (
            <button type="button" className="btn" onClick={onCreate} style={{ background: 'rgba(37,99,235,0.1)', color: 'var(--primary-hover)' }}>+ Nowy sezon</button>
          )}
          {canPublish && season?.status === 'draft' && (
            <button type="button" className="btn btn-primary" onClick={() => setConfirming(true)}>Publikuj sezon</button>
          )}
        </div>
      </div>

      {gaps.length > 0 && season && (
        <div role="alert" style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: '12px', padding: '0.8rem 1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'baseline' }}>
            <strong style={{ color: '#92400e' }}>Nie można opublikować sezonu — uzupełnij wydarzenia ({gaps.length}):</strong>
            <button type="button" onClick={() => setGaps([])} aria-label="Zamknij listę braków" style={{ border: 0, background: 'none', fontSize: '1.1rem', opacity: 0.5, cursor: 'pointer' }}>×</button>
          </div>
          <ul style={{ listStyle: 'none', margin: '0.5rem 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
            {gaps.map(row => (
              <li key={row.id} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', fontSize: '0.86rem' }}>
                <span style={{ minWidth: '90px', opacity: 0.7 }}>{formatDate(row.event_date)}</span>
                <span style={{ fontWeight: 600 }}>{row.title}</span>
                <span style={{ opacity: 0.7 }}>brak: {row.missing.map(key => SEASON_FIELD_LABELS[key] ?? key).join(', ')}</span>
                <button type="button" className="btn" onClick={() => onOpenEvent(row.id)} style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem', background: 'white' }}>Uzupełnij</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div style={{ display: 'flex', gap: '0.9rem', flexWrap: 'wrap', fontSize: '0.75rem', opacity: 0.75 }}>
        {(Object.keys(EVENT_TYPE_LABELS) as EventType[]).map(type => (
          <span key={type} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: EVENT_TYPE_COLORS[type] }} />
            {EVENT_TYPE_LABELS[type]}
          </span>
        ))}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: AWAY_CONCERT_COLOR }} />
          Koncert wyjazdowy
        </span>
      </div>

      {confirming && season && (
        <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem' }}>
          <div className="glass" role="dialog" aria-modal="true" style={{ width: '100%', maxWidth: '440px', padding: '1.5rem', textAlign: 'center', background: 'rgba(255,255,255,0.97)' }}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '0.75rem', fontWeight: 800 }}>Opublikować „{season.name}”?</h3>
            <p style={{ opacity: 0.7, marginBottom: '1.5rem', fontSize: '0.9rem', lineHeight: 1.45 }}>
              Wszyscy pracownicy instytucji dostaną powiadomienie o grafiku. Po publikacji nadal można dodawać wydarzenia, ale nie można ich usuwać.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button type="button" onClick={() => setConfirming(false)} className="btn" disabled={publishing} style={{ flex: 1, justifyContent: 'center', background: 'rgba(0,0,0,0.05)' }}>Anuluj</button>
              <button type="button" onClick={publish} className="btn btn-primary" disabled={publishing} style={{ flex: 1, justifyContent: 'center' }}>
                {publishing ? 'Publikowanie…' : 'Publikuj'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
