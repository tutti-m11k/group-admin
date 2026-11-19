'use client';

import { useState } from 'react';

import DatePicker from '@/components/ui/DatePicker';
import { api } from '@/utils/api';
import type { Season, SeasonGap } from '@/types/calendar';
import { getErrorMessage } from '@/types/calendar';

interface SeasonModalProps {
  season: Season | null;
  organizationId: number | null;
  onClose: () => void;
  onSaved: (season: Season) => void;
}

type OutsideEvent = Pick<SeasonGap, 'id' | 'title' | 'event_date'>;

const formatDate = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });

export default function SeasonModal({ season, organizationId, onClose, onSaved }: SeasonModalProps) {
  const [name, setName] = useState(season?.name ?? '');
  const [startsOn, setStartsOn] = useState(season?.starts_on ?? '');
  const [endsOn, setEndsOn] = useState(season?.ends_on ?? '');
  const [error, setError] = useState<string | null>(null);
  const [outside, setOutside] = useState<OutsideEvent[]>([]);
  const [saving, setSaving] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setOutside([]);
    if (!name.trim() || !startsOn || !endsOn) {
      setError('Podaj nazwę oraz daty początku i końca sezonu.');
      return;
    }
    if (endsOn < startsOn) {
      setError('Koniec sezonu nie może być przed jego początkiem.');
      return;
    }
    setSaving(true);
    try {
      const data = { name: name.trim(), starts_on: startsOn, ends_on: endsOn };
      const saved = season
        ? await api.seasons.update(season.id, data)
        : await api.seasons.add({ ...data, organization_id: organizationId ?? undefined });
      onSaved(saved);
    } catch (caught: unknown) {
      setError(getErrorMessage(caught, 'Nie udało się zapisać sezonu'));
      const detail = (caught as { detail?: { events?: OutsideEvent[] } }).detail;
      setOutside(detail?.events ?? []);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="season-modal-title">
      <div className="glass shadow-premium" style={{ width: '100%', maxWidth: '520px', padding: '1.25rem', background: 'rgba(255,255,255,0.97)' }}>
        <h2 id="season-modal-title" style={{ fontSize: '1.3rem', fontWeight: 800, marginBottom: '0.3rem' }}>{season ? 'Edytuj sezon' : 'Nowy sezon'}</h2>
        <p style={{ opacity: 0.58, fontSize: '0.86rem', marginBottom: '1rem' }}>
          Sezon obejmuje wszystkie próby i koncerty instytucji w tym okresie. Sezony nie mogą na siebie zachodzić.
        </p>
        <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
          <div className="field">
            <label>Nazwa</label>
            <input value={name} onChange={event => setName(event.target.value)} placeholder="np. Sezon artystyczny 2026/2027" maxLength={120} />
          </div>
          <div className="grid-stack" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="field">
              <label>Początek</label>
              <DatePicker value={startsOn} onChange={setStartsOn} required />
            </div>
            <div className="field">
              <label>Koniec</label>
              <DatePicker value={endsOn} onChange={setEndsOn} minDate={startsOn || undefined} required />
            </div>
          </div>

          {error && (
            <div role="alert" style={{ background: 'rgba(255,23,68,0.07)', color: 'var(--error)', padding: '0.8rem 1rem', borderRadius: '12px', fontSize: '0.86rem' }}>
              <strong style={{ display: 'block' }}>{error}</strong>
              {outside.length > 0 && (
                <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.1rem' }}>
                  {outside.map(row => <li key={row.id}>{formatDate(row.event_date)} — {row.title}</li>)}
                </ul>
              )}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.3rem' }}>
            <button type="button" className="btn" onClick={onClose} disabled={saving} style={{ flex: 1, justifyContent: 'center', background: 'rgba(0,0,0,0.05)' }}>Anuluj</button>
            <button type="submit" className="btn btn-primary" disabled={saving} style={{ flex: 1.5, justifyContent: 'center' }}>
              {saving ? 'Zapisywanie…' : season ? 'Zapisz zmiany' : 'Utwórz sezon'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
