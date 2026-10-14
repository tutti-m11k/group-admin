'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useToast } from '@/context/ToastContext';
import { api } from '@/utils/api';
import { formatDateTime } from '@/utils/format';

type Material = {
  id: number;
  title: string;
  material_type: string;
  target_section?: string | null;
  original_filename?: string | null;
  file_size?: number | null;
  page_count?: number | null;
  has_file: boolean;
  created_at: string;
};

type PositionOption = { id: number; title: string; instrument?: string | null };

type MaterialType = 'score' | 'part' | 'other';

const TYPE_LABELS: Record<string, string> = { score: 'Partytura', part: 'Głos', other: 'Inny materiał' };
const MAX_UPLOAD_MB = 50;

const fieldStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.78rem 0.9rem',
  borderRadius: '10px',
  border: '1px solid var(--card-border)',
  background: 'var(--card-bg)',
  color: 'inherit',
};

function formatSize(bytes?: number | null) {
  if (!bytes) return '';
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} kB`;
}

export default function MaterialsPanel({ eventId, positions }: { eventId: number; positions: PositionOption[] }) {
  const { showToast } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Material[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({ title: '', materialType: 'part' as MaterialType, section: '' });
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Sekcja docelowa = nazwa pozycji obsady (backend dopasowuje też po instrumencie).
  const sections = useMemo(() => Array.from(new Set(positions.map(row => row.title.trim()).filter(Boolean))), [positions]);

  const load = useCallback(async () => {
    try {
      setRows(await api.workforce.materials.list({ eventId }));
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się wczytać materiałów.', 'error');
    }
  }, [eventId, showToast]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setForm(value => ({ ...value, section: sections.includes(value.section) ? value.section : '' })); }, [sections]);

  const pickFile = (picked: File | null) => {
    if (picked && (picked.type !== 'application/pdf' || !picked.name.toLowerCase().endsWith('.pdf'))) {
      showToast('Wybierz plik PDF.', 'error');
      return;
    }
    if (picked && picked.size > MAX_UPLOAD_MB * 1024 * 1024) {
      showToast(`Plik jest za duży (limit ${MAX_UPLOAD_MB} MB).`, 'error');
      return;
    }
    setFile(picked);
    if (picked && !form.title) setForm(value => ({ ...value, title: picked.name.replace(/\.pdf$/i, '') }));
  };

  const upload = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) {
      showToast('Wybierz plik PDF.', 'info');
      return;
    }
    setUploading(true);
    try {
      await api.workforce.materials.upload(eventId, {
        file,
        title: form.title.trim(),
        materialType: form.materialType,
        targetSection: form.section || null,
      });
      setFile(null);
      setForm(value => ({ ...value, title: '' }));
      if (fileInput.current) fileInput.current.value = '';
      showToast('Materiał został dodany.', 'success');
      await load();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się wysłać pliku.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const open = async (row: Material) => {
    setBusyId(row.id);
    try {
      const blob = await api.workforce.materials.download(row.id);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się otworzyć pliku.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (row: Material) => {
    if (!window.confirm(`Usunąć „${row.title}”? Muzycy stracą dostęp do tego pliku.`)) return;
    setBusyId(row.id);
    try {
      await api.workforce.materials.delete(row.id);
      setRows(previous => previous.filter(item => item.id !== row.id));
      showToast('Materiał został usunięty.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się usunąć materiału.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="glass" style={{ padding: '1.35rem', borderRadius: '16px' }}>
      <h2 style={{ fontSize: '1.15rem' }}>Nuty i materiały</h2>
      <p style={{ opacity: .6, fontSize: '.86rem', margin: '.3rem 0 1rem' }}>
        Pliki widzą w aplikacji tylko osoby z zaakceptowanym angażem, a przy wybranej sekcji tylko osoby z tej pozycji obsady.
      </p>
      <form onSubmit={upload} style={{ display: 'grid', gap: '.7rem' }}>
        <input ref={fileInput} type="file" accept="application/pdf,.pdf" style={fieldStyle} onChange={event => pickFile(event.target.files?.[0] || null)} />
        <input required minLength={2} maxLength={255} style={fieldStyle} placeholder="Tytuł, np. Symfonia V – Skrzypce I" value={form.title} onChange={event => setForm(value => ({ ...value, title: event.target.value }))} />
        <div className="grid-stack">
          <select style={fieldStyle} value={form.materialType} onChange={event => setForm(value => ({ ...value, materialType: event.target.value as MaterialType }))} aria-label="Typ materiału">
            <option value="score">Partytura</option>
            <option value="part">Głos</option>
            <option value="other">Inny materiał</option>
          </select>
          <select style={fieldStyle} value={form.section} onChange={event => setForm(value => ({ ...value, section: event.target.value }))} aria-label="Sekcja docelowa">
            <option value="">Wszyscy z obsady</option>
            {sections.map(title => <option key={title} value={title}>{title}</option>)}
          </select>
        </div>
        <button disabled={uploading || !file} className="btn btn-primary">{uploading ? 'Wysyłanie…' : 'Dodaj PDF'}</button>
      </form>

      <div style={{ display: 'grid', gap: '.6rem', marginTop: '1rem' }}>
        {rows.map(row => (
          <article key={row.id} style={{ display: 'flex', alignItems: 'center', gap: '.75rem', padding: '.8rem .9rem', borderRadius: '12px', background: 'rgba(0,0,0,.03)', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ overflowWrap: 'anywhere' }}>{row.title}</strong>
              <div style={{ fontSize: '.78rem', opacity: .65 }}>
                {TYPE_LABELS[row.material_type] || row.material_type} · {row.target_section && row.target_section !== 'all' ? row.target_section : 'wszyscy'}
                {row.page_count ? ` · ${row.page_count} str.` : ''}{row.file_size ? ` · ${formatSize(row.file_size)}` : ''}
              </div>
              <div style={{ fontSize: '.74rem', opacity: .5 }}>Dodano {formatDateTime(row.created_at)}</div>
            </div>
            {row.has_file && (
              <button type="button" onClick={() => open(row)} disabled={busyId === row.id} className="btn" style={{ fontSize: '.75rem', padding: '.35rem .6rem' }}>Podgląd</button>
            )}
            <button type="button" onClick={() => remove(row)} disabled={busyId === row.id} className="btn" style={{ fontSize: '.75rem', padding: '.35rem .65rem', background: 'rgba(239, 68, 68, 0.08)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.25)' }}>Usuń</button>
          </article>
        ))}
        {rows.length === 0 && <p style={{ opacity: .6, fontSize: '.9rem' }}>Brak materiałów dla tego koncertu.</p>}
      </div>
    </section>
  );
}
