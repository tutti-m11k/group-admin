'use client';

import { useState } from 'react';

import TimePicker from '@/components/ui/TimePicker';
import { useToast } from '@/context/ToastContext';
import type { EventRole, EventTemplate, EventTemplateInput } from '@/types/calendar';
import { getErrorMessage } from '@/types/calendar';
import { api } from '@/utils/api';

interface EventTemplateModalProps {
  isOpen: boolean;
  template?: EventTemplate | null;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

function initialForm(template?: EventTemplate | null): EventTemplateInput {
  return {
    name: template?.name ?? '',
    role: template?.role ?? 'education',
    title: template?.title ?? '',
    description: template?.description ?? '',
    program: template?.program ?? '',
    link: template?.link ?? '',
    default_start_time: template?.default_start_time?.substring(0, 5) ?? '',
    default_departure_time: template?.default_departure_time?.substring(0, 5) ?? '',
    active: template?.active ?? true,
  };
}

export default function EventTemplateModal({ isOpen, template, onClose, onSaved }: EventTemplateModalProps) {
  const { showToast } = useToast();
  const [formData, setFormData] = useState<EventTemplateInput>(() => initialForm(template));
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const setRole = (role: EventRole) => setFormData(previous => ({ ...previous, role }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!formData.name.trim() || !formData.title.trim()) {
      showToast('Nazwa szablonu i tytuł wydarzenia są wymagane', 'error');
      return;
    }

    setSaving(true);
    const payload: EventTemplateInput = {
      ...formData,
      name: formData.name.trim(),
      title: formData.title.trim(),
      description: formData.description?.trim() || null,
      program: formData.program?.trim() || null,
      link: formData.link?.trim() || null,
      default_start_time: formData.default_start_time || null,
      default_departure_time: formData.default_departure_time || null,
    };

    try {
      if (template) {
        await api.eventTemplates.update(template.id, payload);
        showToast('Szablon został zaktualizowany', 'success');
      } else {
        await api.eventTemplates.add(payload);
        showToast('Szablon wydarzenia został utworzony', 'success');
      }
      await onSaved();
      onClose();
    } catch (error: unknown) {
      showToast(getErrorMessage(error, 'Nie udało się zapisać szablonu'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="event-template-title">
      <div className="glass shadow-premium" style={{ width: '100%', maxWidth: '680px', maxHeight: '92vh', overflowY: 'auto', padding: '1.1rem', position: 'relative', background: 'rgba(255,255,255,0.97)' }}>
        <button type="button" onClick={onClose} className="btn" aria-label="Zamknij" style={{ position: 'absolute', top: '0.8rem', right: '0.8rem', minWidth: '32px', width: '32px', height: '32px', minHeight: '32px', padding: 0, justifyContent: 'center', background: 'rgba(0,0,0,0.05)' }}>
          ×
        </button>

        <header style={{ marginBottom: '0.9rem', paddingRight: '2.5rem' }}>
          <h2 id="event-template-title" style={{ fontSize: '1.3rem', fontWeight: 800, marginBottom: '0.25rem' }}>
            {template ? 'Edytuj szablon' : 'Nowy szablon wydarzenia'}
          </h2>
          <p style={{ opacity: 0.6, fontSize: '0.9rem' }}>Treść zostanie skopiowana do wydarzenia. Zmiany szablonu nie zmienią zapisanych terminów.</p>
        </header>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
          <div className="field">
            <label>Nazwa szablonu</label>
            <input
              required
              maxLength={120}
              value={formData.name}
              onChange={event => setFormData(previous => ({ ...previous, name: event.target.value }))}
              placeholder="np. Edukacja — Barok"
            />
            <small style={{ display: 'block', marginTop: '0.4rem', opacity: 0.5 }}>Nazwa widoczna tylko w panelu administracyjnym.</small>
          </div>

          <div className="field">
            <label>Typ wydarzenia</label>
            <div className="btn-group" style={{ display: 'flex', padding: '0.3rem', borderRadius: '12px', background: 'rgba(0,0,0,0.05)' }}>
              <button type="button" onClick={() => setRole('education')} className="btn" style={{ flex: 1, justifyContent: 'center', border: 0, background: formData.role === 'education' ? 'white' : 'transparent', color: formData.role === 'education' ? 'var(--primary-color)' : 'inherit', boxShadow: formData.role === 'education' ? '0 4px 12px rgba(0,0,0,0.06)' : 'none' }}>
                Edukacja
              </button>
              <button type="button" onClick={() => setRole('concert')} className="btn" style={{ flex: 1, justifyContent: 'center', border: 0, background: formData.role === 'concert' ? 'white' : 'transparent', color: formData.role === 'concert' ? 'var(--accent-pink)' : 'inherit', boxShadow: formData.role === 'concert' ? '0 4px 12px rgba(0,0,0,0.06)' : 'none' }}>
                Koncert
              </button>
            </div>
          </div>

          <div className="field">
            <label>Domyślny tytuł wydarzenia</label>
            <input
              required
              maxLength={255}
              value={formData.title}
              onChange={event => setFormData(previous => ({ ...previous, title: event.target.value }))}
              placeholder="np. Koncert edukacyjny — Barok"
            />
          </div>

          <div className="grid-stack" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="field">
              <label>Domyślna godzina rozpoczęcia</label>
              <TimePicker value={formData.default_start_time ?? ''} onChange={value => setFormData(previous => ({ ...previous, default_start_time: value }))} />
            </div>
            <div className="field">
              <label>Domyślna godzina wyjazdu</label>
              <TimePicker value={formData.default_departure_time ?? ''} onChange={value => setFormData(previous => ({ ...previous, default_departure_time: value }))} />
            </div>
          </div>

          <div className="field">
            <label>Opis wydarzenia</label>
            <textarea rows={4} value={formData.description ?? ''} onChange={event => setFormData(previous => ({ ...previous, description: event.target.value }))} placeholder="Gotowy opis, skład zespołu lub informacje organizacyjne..." />
          </div>

          <div className="field">
            <label>Program</label>
            <textarea rows={3} value={formData.program ?? ''} onChange={event => setFormData(previous => ({ ...previous, program: event.target.value }))} placeholder="Lista utworów lub przebieg wydarzenia..." />
          </div>

          <div className="field">
            <label>Domyślny link (opcjonalnie)</label>
            <input type="url" value={formData.link ?? ''} onChange={event => setFormData(previous => ({ ...previous, link: event.target.value }))} placeholder="https://..." />
          </div>

          <label className="glass" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', padding: '0.7rem 0.85rem', cursor: 'pointer', background: 'rgba(0,0,0,0.02)' }}>
            <span>
              <strong style={{ display: 'block', fontSize: '0.9rem' }}>Szablon aktywny</strong>
              <small style={{ opacity: 0.55 }}>Nieaktywne szablony pozostają w archiwum, ale nie pojawiają się przy dodawaniu terminu.</small>
            </span>
            <input type="checkbox" checked={formData.active} onChange={event => setFormData(previous => ({ ...previous, active: event.target.checked }))} style={{ width: '22px', height: '22px', accentColor: 'var(--primary-color)' }} />
          </label>

          <div className="btn-group" style={{ position: 'sticky', bottom: '-1.1rem', zIndex: 5, display: 'flex', gap: '0.55rem', margin: '0.2rem -1.1rem -1.1rem', padding: '0.8rem 1.1rem', borderTop: '1px solid rgba(0,0,0,0.07)', background: 'rgba(248,250,252,0.97)', backdropFilter: 'blur(12px)' }}>
            <button type="button" className="btn" onClick={onClose} disabled={saving} style={{ flex: 1, justifyContent: 'center', background: 'rgba(0,0,0,0.05)' }}>Anuluj</button>
            <button type="submit" className="btn btn-primary" disabled={saving} style={{ flex: 2, justifyContent: 'center', opacity: saving ? 0.65 : 1 }}>
              {saving ? 'Zapisywanie…' : template ? 'Zapisz zmiany' : 'Utwórz szablon'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
