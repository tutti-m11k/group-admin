'use client';

import { useEffect, useState } from 'react';

import { useToast } from '@/context/ToastContext';
import type { EventProgram, ProgramItemInput } from '@/types/programs';
import { api } from '@/utils/api';

interface Row {
  key: number;
  id?: number;
  composer: string;
  title: string;
  duration: string;
  notes: string;
}

let nextKey = 1;
const emptyRow = (): Row => ({ key: nextKey++, composer: '', title: '', duration: '', notes: '' });

function rowsFrom(program: EventProgram): Row[] {
  return program.items.map(item => ({
    key: nextKey++,
    id: item.id,
    composer: item.composer ?? '',
    title: item.title,
    duration: item.duration_min ? String(item.duration_min) : '',
    notes: item.notes ?? '',
  }));
}

const formatDuration = (minutes: number) =>
  minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;

const smallButton: React.CSSProperties = { minWidth: '30px', width: '30px', height: '30px', minHeight: '30px', padding: 0, justifyContent: 'center', background: 'rgba(0,0,0,0.05)' };

export default function EventProgramTab({ eventId, legacyProgram }: { eventId: number; legacyProgram?: string | null }) {
  const { showToast } = useToast();
  const [program, setProgram] = useState<EventProgram | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.programs.get(eventId)
      .then(data => {
        if (cancelled) return;
        setProgram(data);
        setRows(rowsFrom(data));
      })
      .catch(err => !cancelled && setError(err.message));
    return () => { cancelled = true; };
  }, [eventId]);

  if (error) return <p style={{ color: 'var(--error)', fontSize: '0.9rem' }}>{error}</p>;
  if (!program) return <p style={{ opacity: 0.6, fontSize: '0.9rem' }}>Wczytywanie programu…</p>;

  const editRows = (next: Row[]) => {
    setRows(next);
    setDirty(true);
  };
  const updateRow = (key: number, patch: Partial<Row>) => editRows(rows.map(row => (row.key === key ? { ...row, ...patch } : row)));
  const move = (index: number, delta: number) => {
    const next = [...rows];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    editRows(next);
  };

  const total = rows.reduce((sum, row) => sum + (Number(row.duration) || 0), 0);

  const save = async () => {
    const filled = rows.filter(row => row.title.trim() || row.composer.trim());
    if (filled.some(row => !row.title.trim())) {
      showToast('Każdy utwór musi mieć tytuł', 'error');
      return;
    }
    const items: ProgramItemInput[] = filled.map(row => ({
      id: row.id,
      composer: row.composer.trim() || null,
      title: row.title.trim(),
      duration_min: Number(row.duration) > 0 ? Math.round(Number(row.duration)) : null,
      notes: row.notes.trim() || null,
    }));
    setSaving(true);
    try {
      const saved = await api.programs.save(eventId, items);
      setProgram(saved);
      setRows(rowsFrom(saved));
      setDirty(false);
      showToast('Program zapisany', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Nie udało się zapisać programu', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!program.can_edit) {
    return (
      <div>
        {program.items.length === 0 ? (
          <p style={{ opacity: 0.6, fontSize: '0.9rem' }}>{legacyProgram || 'Program nie został jeszcze ułożony.'}</p>
        ) : (
          <ol style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', paddingLeft: '1.3rem' }}>
            {program.items.map(item => (
              <li key={item.id} style={{ fontSize: '0.92rem' }}>
                {item.composer && <span style={{ opacity: 0.7 }}>{item.composer} — </span>}
                <strong>{item.title}</strong>
                {item.duration_min && <span style={{ opacity: 0.55 }}> · {item.duration_min} min</span>}
                {item.notes && <div style={{ fontSize: '0.8rem', opacity: 0.6 }}>{item.notes}</div>}
              </li>
            ))}
          </ol>
        )}
        {program.total_duration_min > 0 && <p style={{ marginTop: '0.8rem', fontSize: '0.84rem', opacity: 0.65 }}>Łącznie: {formatDuration(program.total_duration_min)}</p>}
        <p style={{ marginTop: '0.9rem', fontSize: '0.8rem', opacity: 0.55 }}>Program układają inspektor, dyrektor artystyczny i dyrekcja.</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
      {rows.length === 0 && (
        <p style={{ opacity: 0.6, fontSize: '0.88rem' }}>
          Program nie został jeszcze ułożony.{legacyProgram ? ` Dotychczasowy opis: ${legacyProgram}` : ''}
        </p>
      )}
      {rows.map((row, index) => (
        <div key={row.key} style={{ display: 'grid', gridTemplateColumns: '1.6rem 1fr auto', gap: '0.5rem', alignItems: 'start', padding: '0.6rem', borderRadius: '12px', background: 'rgba(0,0,0,0.03)' }}>
          <span style={{ fontWeight: 800, opacity: 0.5, paddingTop: '0.55rem', textAlign: 'center' }}>{index + 1}.</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            <div className="grid-stack" style={{ gridTemplateColumns: '1fr 1.5fr 80px', gap: '0.4rem' }}>
              <input className="input" aria-label="Kompozytor" value={row.composer} onChange={event => updateRow(row.key, { composer: event.target.value })} placeholder="Kompozytor" maxLength={200} />
              <input className="input" aria-label="Tytuł utworu" value={row.title} onChange={event => updateRow(row.key, { title: event.target.value })} placeholder="Tytuł utworu" maxLength={255} />
              <input className="input" aria-label="Czas trwania w minutach" type="number" min={1} max={600} value={row.duration} onChange={event => updateRow(row.key, { duration: event.target.value })} placeholder="min" />
            </div>
            <input className="input" aria-label="Uwagi" value={row.notes} onChange={event => updateRow(row.key, { notes: event.target.value })} placeholder="Uwagi (opcjonalnie), np. solista, obsada" maxLength={2000} style={{ fontSize: '0.84rem', height: '36px' }} />
          </div>
          <div style={{ display: 'flex', gap: '0.25rem', paddingTop: '0.2rem' }}>
            <button type="button" className="btn" style={smallButton} onClick={() => move(index, -1)} disabled={index === 0} aria-label="Przesuń wyżej">↑</button>
            <button type="button" className="btn" style={smallButton} onClick={() => move(index, 1)} disabled={index === rows.length - 1} aria-label="Przesuń niżej">↓</button>
            <button type="button" className="btn" style={{ ...smallButton, color: 'var(--error)' }} onClick={() => editRows(rows.filter(item => item.key !== row.key))} aria-label="Usuń utwór">×</button>
          </div>
        </div>
      ))}
      <button type="button" className="btn" onClick={() => editRows([...rows, emptyRow()])} style={{ alignSelf: 'flex-start', color: 'var(--primary-color)', background: 'rgba(37, 99, 235,0.09)' }}>
        + Dodaj utwór
      </button>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginTop: '0.3rem', paddingTop: '0.8rem', borderTop: '1px solid rgba(0,0,0,0.07)' }}>
        <span style={{ fontSize: '0.84rem', opacity: 0.7 }}>
          {total > 0 ? `Łącznie: ${formatDuration(total)}` : ''}{dirty ? `${total > 0 ? ' · ' : ''}niezapisane zmiany` : ''}
        </span>
        <button type="button" className="btn btn-primary" onClick={save} disabled={saving || !dirty} style={{ opacity: saving || !dirty ? 0.6 : 1 }}>
          {saving ? 'Zapisywanie…' : 'Zapisz program'}
        </button>
      </div>
    </div>
  );
}
