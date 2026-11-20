'use client';

import { useEffect, useRef, useState } from 'react';

import { useToast } from '@/context/ToastContext';
import type { EventSheetRequirements, SheetCellInput, SheetStatus } from '@/types/programs';
import { api } from '@/utils/api';

type Draft = Record<string, { parts: string; status: SheetStatus; notes: string | null }>;

const cellKey = (programItemId: number, sectionId: number) => `${programItemId}:${sectionId}`;

function draftFrom(data: EventSheetRequirements): Draft {
  return Object.fromEntries(
    data.cells.map(cell => [cellKey(cell.program_item_id, cell.section_id), { parts: String(cell.parts_count), status: cell.status, notes: cell.notes }]),
  );
}

export default function EventSheetTab({ eventId }: { eventId: number }) {
  const { showToast } = useToast();
  const [data, setData] = useState<EventSheetRequirements | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadTarget = useRef<{ programItemId: number; sectionId: number; title: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.programs.sheet(eventId)
      .then(result => {
        if (cancelled) return;
        setData(result);
        setDraft(draftFrom(result));
      })
      .catch(err => !cancelled && setError(err.message));
    return () => { cancelled = true; };
  }, [eventId]);

  if (error) return <p style={{ color: 'var(--error)', fontSize: '0.9rem' }}>{error}</p>;
  if (!data) return <p style={{ opacity: 0.6, fontSize: '0.9rem' }}>Wczytywanie nut…</p>;
  if (data.program_items.length === 0 || data.sections.length === 0) {
    return (
      <p style={{ opacity: 0.6, fontSize: '0.9rem' }}>
        Nuty przypisuje się do utworów i sekcji. Najpierw uzupełnij {data.program_items.length === 0 ? 'program' : 'wymagania składu'}.
      </p>
    );
  }

  const editable = data.can_edit;
  const materials = new Map(data.cells.map(cell => [cellKey(cell.program_item_id, cell.section_id), cell.materials]));
  const missing = Object.values(draft).filter(cell => cell.status === 'missing').length;

  const change = (key: string, patch: Partial<Draft[string]> | null) => {
    setDraft(previous => {
      const next = { ...previous };
      if (patch === null) delete next[key];
      else next[key] = { ...(previous[key] ?? { parts: '1', status: 'missing', notes: null }), ...patch };
      return next;
    });
    setDirty(true);
  };

  const items = (): SheetCellInput[] => Object.entries(draft).map(([key, cell]) => {
    const [programItemId, sectionId] = key.split(':').map(Number);
    return { program_item_id: programItemId, section_id: sectionId, parts_count: Math.max(1, Math.round(Number(cell.parts) || 1)), notes: cell.notes, status: cell.status };
  });

  const apply = (result: EventSheetRequirements) => {
    setData(result);
    setDraft(draftFrom(result));
    setDirty(false);
  };

  const save = async () => {
    setBusy(true);
    try {
      apply(await api.programs.saveSheet(eventId, items()));
      showToast('Wymagania nutowe zapisane', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Nie udało się zapisać nut', 'error');
    } finally {
      setBusy(false);
    }
  };

  const pickFile = (programItemId: number, sectionId: number, title: string) => {
    if (dirty) {
      showToast('Najpierw zapisz zmiany w tabeli nut', 'error');
      return;
    }
    uploadTarget.current = { programItemId, sectionId, title };
    fileInput.current?.click();
  };

  const upload = async (file: File | undefined) => {
    const target = uploadTarget.current;
    if (!file || !target) return;
    setBusy(true);
    try {
      await api.programs.uploadSheet(eventId, { file, title: target.title, sectionId: target.sectionId, programItemId: target.programItemId });
      apply(await api.programs.sheet(eventId));
      showToast('Nuty wgrane. Skład sekcji zobaczy je po publikacji składu.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Nie udało się wgrać nut', 'error');
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      <p style={{ fontSize: '0.84rem', opacity: 0.65 }}>
        {editable
          ? 'Zaznacz, które sekcje potrzebują nut do utworu. Wgrany PDF oznacza głos jako gotowy; muzycy zobaczą go po publikacji składu.'
          : 'Nuty potrzebne sekcjom do każdego utworu.'}
      </p>
      <input ref={fileInput} type="file" accept="application/pdf" hidden onChange={event => upload(event.target.files?.[0])} />
      {data.program_items.map(item => {
        const label = item.composer ? `${item.composer} – ${item.title}` : item.title;
        return (
          <section key={item.id} style={{ borderRadius: '12px', background: 'rgba(0,0,0,0.03)', padding: '0.7rem 0.8rem' }}>
            <h4 style={{ fontSize: '0.92rem', fontWeight: 700, marginBottom: '0.4rem' }}>{item.position}. {label}</h4>
            {data.sections.map(section => {
              const key = cellKey(item.id, section.id);
              const cell = draft[key];
              const files = materials.get(key) ?? [];
              if (!editable && !cell) return null;
              return (
                <div key={section.id} style={{ display: 'grid', gridTemplateColumns: '1.3fr 70px 1fr', gap: '0.5rem', alignItems: 'center', padding: '0.35rem 0', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.86rem', fontWeight: cell ? 600 : 400, opacity: cell ? 1 : 0.6 }}>
                    {editable && <input type="checkbox" checked={Boolean(cell)} onChange={event => change(key, event.target.checked ? {} : null)} disabled={busy} />}
                    {section.name}
                  </label>
                  {cell ? (
                    editable ? (
                      <input className="input" type="number" min={1} max={100} aria-label={`Liczba głosów: ${section.name}, ${item.title}`} value={cell.parts} onChange={event => change(key, { parts: event.target.value })} style={{ height: '32px', padding: '0 0.5rem' }} disabled={busy} />
                    ) : (
                      <span style={{ fontSize: '0.84rem' }}>{cell.parts} gł.</span>
                    )
                  ) : <span />}
                  {cell ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.35rem', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        disabled={!editable || busy}
                        onClick={() => change(key, { status: cell.status === 'ready' ? 'missing' : 'ready' })}
                        title={editable ? 'Kliknij, aby zmienić status' : undefined}
                        style={{
                          border: 0, borderRadius: '999px', padding: '0.18rem 0.6rem', fontSize: '0.74rem', fontWeight: 700, cursor: editable ? 'pointer' : 'default',
                          background: cell.status === 'ready' ? 'rgba(16,185,129,0.14)' : 'rgba(245,158,11,0.16)', color: cell.status === 'ready' ? '#047857' : '#9a5b00',
                        }}
                      >
                        {cell.status === 'ready' ? 'Gotowe' : 'Brak nut'}
                      </button>
                      {files.length > 0 && <span style={{ fontSize: '0.74rem', opacity: 0.65 }}>{files.length} PDF</span>}
                      {editable && (
                        <button type="button" className="btn" disabled={busy} onClick={() => pickFile(item.id, section.id, `${label} — ${section.name}`)} style={{ padding: '0.2rem 0.55rem', fontSize: '0.74rem', background: 'rgba(37,99,235,0.1)', color: 'var(--primary-hover)' }}>
                          Wgraj PDF
                        </button>
                      )}
                    </div>
                  ) : <span />}
                </div>
              );
            })}
          </section>
        );
      })}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', paddingTop: '0.8rem', borderTop: '1px solid rgba(0,0,0,0.07)' }}>
        <span style={{ fontSize: '0.84rem', opacity: 0.7 }}>
          Brakuje nut: {missing}{dirty ? ' · niezapisane zmiany' : ''}
        </span>
        {editable ? (
          <button type="button" className="btn btn-primary" onClick={save} disabled={busy || !dirty} style={{ opacity: busy || !dirty ? 0.6 : 1 }}>
            {busy ? 'Zapisywanie…' : 'Zapisz nuty'}
          </button>
        ) : (
          <span style={{ fontSize: '0.8rem', opacity: 0.55 }}>Nuty przygotowują bibliotekarz i inspektor.</span>
        )}
      </div>
    </div>
  );
}
