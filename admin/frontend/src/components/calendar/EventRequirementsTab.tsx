'use client';

import { useEffect, useState } from 'react';

import { useToast } from '@/context/ToastContext';
import type { EventRequirements } from '@/types/programs';
import { api } from '@/utils/api';

interface Draft {
  count: string;
  notes: string;
}

function draftsFrom(data: EventRequirements): Record<number, Draft> {
  return Object.fromEntries(
    data.items.map(item => [item.section_id, { count: item.required_count ? String(item.required_count) : '', notes: item.notes ?? '' }]),
  );
}

function people(count: number) {
  if (count === 1) return 'osoba';
  const lastTwo = count % 100;
  return count % 10 >= 2 && count % 10 <= 4 && (lastTwo < 12 || lastTwo > 14) ? 'osoby' : 'osób';
}

export default function EventRequirementsTab({ eventId }: { eventId: number }) {
  const { showToast } = useToast();
  const [data, setData] = useState<EventRequirements | null>(null);
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.programs.requirements(eventId)
      .then(result => {
        if (cancelled) return;
        setData(result);
        setDrafts(draftsFrom(result));
      })
      .catch(err => !cancelled && setError(err.message));
    return () => { cancelled = true; };
  }, [eventId]);

  if (error) return <p style={{ color: 'var(--error)', fontSize: '0.9rem' }}>{error}</p>;
  if (!data) return <p style={{ opacity: 0.6, fontSize: '0.9rem' }}>Wczytywanie wymagań…</p>;
  if (data.items.length === 0) return <p style={{ opacity: 0.6, fontSize: '0.9rem' }}>Instytucja nie ma jeszcze sekcji orkiestry. Sekcje dodają kadry w kartotece.</p>;

  const editable = data.can_edit;
  const countOf = (sectionId: number) => Math.max(0, Math.round(Number(drafts[sectionId]?.count) || 0));
  const total = data.items.reduce((sum, item) => sum + countOf(item.section_id), 0);

  const update = (sectionId: number, patch: Partial<Draft>) => {
    setDrafts(previous => ({ ...previous, [sectionId]: { ...previous[sectionId], ...patch } }));
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const saved = await api.programs.saveRequirements(
        eventId,
        data.items
          .filter(item => countOf(item.section_id) > 0)
          .map(item => ({ section_id: item.section_id, required_count: countOf(item.section_id), notes: drafts[item.section_id]?.notes.trim() || null })),
      );
      setData(saved);
      setDrafts(draftsFrom(saved));
      setDirty(false);
      showToast('Wymagania składu zapisane', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Nie udało się zapisać wymagań', 'error');
    } finally {
      setSaving(false);
    }
  };

  const visible = editable ? data.items : data.items.filter(item => item.required_count > 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
      <p style={{ fontSize: '0.84rem', opacity: 0.65, marginBottom: '0.4rem' }}>
        {editable ? 'Podaj, ile osób z każdej sekcji potrzeba. Sekcje bez liczby nie grają w tym wydarzeniu.' : 'Liczba osób potrzebnych z każdej sekcji.'}
      </p>
      {visible.length === 0 && <p style={{ opacity: 0.6, fontSize: '0.9rem' }}>Wymagania składu nie zostały jeszcze określone.</p>}
      {visible.map(item => {
        const count = countOf(item.section_id);
        const missing = count - item.staff_count;
        return (
          <div key={item.section_id} style={{ display: 'grid', gridTemplateColumns: editable ? '1.2fr 76px 1.5fr' : '1.2fr 60px 1.5fr', gap: '0.6rem', alignItems: 'center', padding: '0.35rem 0', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{item.section_name}</div>
              <div style={{ fontSize: '0.75rem', opacity: missing > 0 ? 1 : 0.55, color: missing > 0 ? '#9a4f00' : undefined }}>
                w sekcji: {item.staff_count}{missing > 0 ? ` · brakuje ${missing}` : ''}
              </div>
            </div>
            {editable ? (
              <input className="input" aria-label={`Liczba osób: ${item.section_name}`} type="number" min={0} max={200} value={drafts[item.section_id]?.count ?? ''} onChange={event => update(item.section_id, { count: event.target.value })} placeholder="0" style={{ height: '38px', padding: '0 0.7rem' }} />
            ) : (
              <strong style={{ fontSize: '1rem' }}>{item.required_count}</strong>
            )}
            {editable ? (
              <input className="input" aria-label={`Uwagi: ${item.section_name}`} value={drafts[item.section_id]?.notes ?? ''} onChange={event => update(item.section_id, { notes: event.target.value })} placeholder="Uwagi, np. w tym kontrafagot" maxLength={1000} style={{ fontSize: '0.84rem', height: '38px', opacity: count === 0 ? 0.5 : 1 }} disabled={count === 0} />
            ) : (
              <span style={{ fontSize: '0.84rem', opacity: 0.7 }}>{item.notes}</span>
            )}
          </div>
        );
      })}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginTop: '0.6rem', paddingTop: '0.8rem', borderTop: '1px solid rgba(0,0,0,0.07)' }}>
        <span style={{ fontSize: '0.84rem', opacity: 0.7 }}>Łącznie: {total} {people(total)}{dirty ? ' · niezapisane zmiany' : ''}</span>
        {editable ? (
          <button type="button" className="btn btn-primary" onClick={save} disabled={saving || !dirty} style={{ opacity: saving || !dirty ? 0.6 : 1 }}>
            {saving ? 'Zapisywanie…' : 'Zapisz wymagania'}
          </button>
        ) : (
          <span style={{ fontSize: '0.8rem', opacity: 0.55 }}>Wymagania ustalają inspektor, dyrektor artystyczny i dyrekcja.</span>
        )}
      </div>
    </div>
  );
}
