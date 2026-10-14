'use client';

import { useMemo, useState } from 'react';

import CustomSelect from '@/components/ui/CustomSelect';
import DatePicker from '@/components/ui/DatePicker';
import TimePicker from '@/components/ui/TimePicker';
import { useToast } from '@/context/ToastContext';
import type { CalendarEvent, CalendarEventInput, EventRole, EventTemplate, Facility } from '@/types/calendar';

import styles from './CalendarManagement.module.css';

interface EventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: CalendarEventInput, keepOpen: boolean) => Promise<boolean>;
  onDelete?: () => void;
  initialData?: Partial<CalendarEvent> | null;
  initialTemplate?: EventTemplate | null;
  facilities: Facility[];
  templates: EventTemplate[];
  allEvents?: CalendarEvent[];
  onManageTemplates: () => void;
}

interface EventFormState {
  title: string;
  description: string;
  event_date: string;
  start_time: string;
  departure_time: string;
  location: string;
  link: string;
  facility_code: string;
  role: EventRole;
  program: string;
  topic_template_id: string;
  event_template_id: string;
}

function formFromTemplate(template: EventTemplate): EventFormState {
  return {
    title: template.title,
    description: template.description ?? '',
    event_date: '',
    start_time: template.default_start_time?.substring(0, 5) ?? '',
    departure_time: template.default_departure_time?.substring(0, 5) ?? '',
    location: '',
    link: template.link ?? '',
    facility_code: '',
    role: template.role,
    program: template.program ?? '',
    topic_template_id: '',
    event_template_id: String(template.id),
  };
}

function initialForm(initialData?: Partial<CalendarEvent> | null, template?: EventTemplate | null): EventFormState {
  if (initialData?.id) {
    return {
      title: initialData.title ?? '',
      description: initialData.description ?? '',
      event_date: initialData.event_date ?? '',
      start_time: initialData.start_time?.substring(0, 5) ?? '',
      departure_time: initialData.departure_time?.substring(0, 5) ?? '',
      location: initialData.location ?? '',
      link: initialData.link ?? '',
      facility_code: initialData.facility_code ?? '',
      role: initialData.role ?? 'education',
      program: initialData.program ?? '',
      topic_template_id: initialData.topic_template_id ? String(initialData.topic_template_id) : '',
      event_template_id: initialData.event_template_id ? String(initialData.event_template_id) : '',
    };
  }

  const base: EventFormState = template ? formFromTemplate(template) : {
    title: '',
    description: '',
    event_date: '',
    start_time: '',
    departure_time: '',
    location: '',
    link: '',
    facility_code: '',
    role: 'education',
    program: '',
    topic_template_id: '',
    event_template_id: '',
  };

  return {
    ...base,
    title: initialData?.title ?? base.title,
    description: initialData?.description ?? base.description,
    event_date: initialData?.event_date ?? base.event_date,
    start_time: initialData?.start_time?.substring(0, 5) ?? base.start_time,
    departure_time: initialData?.departure_time?.substring(0, 5) ?? base.departure_time,
    location: initialData?.location ?? base.location,
    link: initialData?.link ?? base.link,
    facility_code: initialData?.facility_code ?? base.facility_code,
    role: initialData?.role ?? base.role,
    program: initialData?.program ?? base.program,
  };
}

export default function EventModal({
  isOpen,
  onClose,
  onSave,
  onDelete,
  initialData,
  initialTemplate,
  facilities,
  templates,
  allEvents = [],
  onManageTemplates,
}: EventModalProps) {
  const { showToast } = useToast();
  const [formData, setFormData] = useState<EventFormState>(() => initialForm(initialData, initialTemplate));
  const [collisionWarning, setCollisionWarning] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(Boolean(initialData?.id) || !initialTemplate);
  const [saving, setSaving] = useState(false);

  const sortedFacilities = useMemo(
    () => [...facilities].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'pl')),
    [facilities],
  );
  const activeTemplates = useMemo(
    () => templates.filter(template => template.active || String(template.id) === formData.event_template_id),
    [formData.event_template_id, templates],
  );
  const selectedTemplate = templates.find(template => String(template.id) === formData.event_template_id);
  const isEditing = Boolean(initialData?.id);

  if (!isOpen) return null;

  const handleTemplateChange = (templateId: string | number) => {
    const template = templates.find(item => item.id === Number(templateId));
    if (!template) {
      setFormData(previous => ({ ...previous, event_template_id: '' }));
      setShowAdvanced(true);
      return;
    }

    const next = formFromTemplate(template);
    setFormData(previous => ({
      ...next,
      event_date: previous.event_date,
      facility_code: template.role === 'education' ? previous.facility_code : '',
      location: template.role === 'concert' ? previous.location : '',
    }));
    setShowAdvanced(false);
    setCollisionWarning(null);
  };

  const setRole = (role: EventRole) => {
    setFormData(previous => ({
      ...previous,
      role,
      facility_code: role === 'concert' ? '' : previous.facility_code,
      location: role === 'education' ? '' : previous.location,
    }));
  };

  const checkForCollisions = () => {
    if (!formData.event_date) return null;
    const selectedFacility = sortedFacilities.find(facility => facility.code === formData.facility_code);
    const targetCity = selectedFacility?.city || formData.location;
    if (!targetCity) return null;

    const sameDayEvents = allEvents.filter(event => event.event_date === formData.event_date && event.id !== initialData?.id);
    for (const event of sameDayEvents) {
      const eventFacility = sortedFacilities.find(facility => facility.code === event.facility_code);
      const eventCity = eventFacility?.city || event.location;
      if (eventCity && eventCity.toLocaleLowerCase('pl') !== targetCity.toLocaleLowerCase('pl')) {
        return `Tego samego dnia jest już wydarzenie w miejscowości ${eventCity}. Nowy termin wskazuje ${targetCity}. Sprawdź dostępność zespołu i czas przejazdu.`;
      }
    }
    return null;
  };

  const buildPayload = (): CalendarEventInput => ({
    title: formData.title.trim(),
    description: formData.description.trim() || null,
    event_date: formData.event_date,
    start_time: formData.start_time,
    departure_time: formData.departure_time || null,
    location: formData.role === 'concert' ? formData.location.trim() || null : null,
    link: formData.link.trim() || null,
    facility_code: formData.role === 'education' ? formData.facility_code || null : null,
    role: formData.role,
    program: formData.program.trim() || null,
    topic_template_id: formData.topic_template_id ? Number(formData.topic_template_id) : null,
    event_template_id: formData.event_template_id ? Number(formData.event_template_id) : null,
  });

  const resetForNext = () => {
    const template = templates.find(item => String(item.id) === formData.event_template_id);
    const next = template ? formFromTemplate(template) : {
      ...formData,
      event_date: '',
      facility_code: '',
      location: '',
    };
    setFormData(next);
    setCollisionWarning(null);
  };

  const save = async (keepOpen: boolean) => {
    setSaving(true);
    try {
      const saved = await onSave(buildPayload(), keepOpen);
      if (saved && keepOpen) resetForNext();
    } finally {
      setSaving(false);
    }
  };

  const validateAndSave = async (keepOpen: boolean) => {
    if (!formData.title.trim()) {
      showToast('Podaj tytuł wydarzenia', 'error');
      return;
    }
    if (!formData.event_date || !formData.start_time) {
      showToast('Wybierz datę i godzinę rozpoczęcia', 'error');
      return;
    }
    if (formData.role === 'education' && !formData.facility_code) {
      showToast('Wybierz salę lub obiekt', 'error');
      return;
    }
    if (formData.role === 'concert' && !formData.location.trim()) {
      showToast('Podaj lokalizację koncertu', 'error');
      return;
    }

    const warning = checkForCollisions();
    if (warning && !collisionWarning) {
      setCollisionWarning(warning);
      return;
    }
    await save(keepOpen);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    await validateAndSave(false);
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="event-modal-title">
      <div className="glass shadow-premium" style={{ width: '100%', maxWidth: '680px', padding: '1.1rem', position: 'relative', maxHeight: '92vh', overflowY: 'auto', background: 'rgba(255,255,255,0.97)' }}>
        <button type="button" onClick={onClose} className="btn" aria-label="Zamknij" style={{ position: 'absolute', top: '0.8rem', right: '0.8rem', minWidth: '32px', width: '32px', height: '32px', minHeight: '32px', padding: 0, justifyContent: 'center', background: 'rgba(0,0,0,0.05)', zIndex: 10 }}>×</button>

        <header style={{ marginBottom: '0.85rem', paddingRight: '2.5rem' }}>
          <h2 id="event-modal-title" style={{ fontSize: '1.3rem', fontWeight: 800 }}>{isEditing ? 'Edytuj wydarzenie' : 'Dodaj termin'}</h2>
          {!isEditing && <p style={{ marginTop: '0.25rem', opacity: 0.55, fontSize: '0.86rem' }}>Wybierz szablon, a potem wskaż salę, datę i godzinę.</p>}
        </header>

        {collisionWarning && (
          <div style={{ background: 'rgba(255,152,0,0.13)', color: '#9a4f00', padding: '1rem', borderRadius: '12px', marginBottom: '1.25rem', border: '1px solid rgba(255,152,0,0.3)' }}>
            <h4 style={{ fontWeight: 800, marginBottom: '0.35rem' }}>Możliwa kolizja miejscowości</h4>
            <p style={{ fontSize: '0.85rem', lineHeight: 1.45, marginBottom: '0.75rem' }}>{collisionWarning}</p>
            <button type="button" onClick={() => save(false)} disabled={saving} className="btn btn-accent" style={{ padding: '0.5rem 1rem', fontSize: '0.82rem' }}>
              {saving ? 'Zapisywanie…' : 'Rozumiem, zapisz mimo to'}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
          {!isEditing && (
            activeTemplates.length > 0 ? (
              <CustomSelect
                label="Szablon wydarzenia"
                options={activeTemplates.map(template => ({ id: String(template.id), label: `${template.name} — ${template.role === 'education' ? 'Edukacja' : 'Koncert'}` }))}
                value={formData.event_template_id}
                onChange={handleTemplateChange}
                placeholder="Puste wydarzenie"
              />
            ) : (
              <div className={styles.quickSummary}>
                <strong style={{ display: 'block', marginBottom: '0.35rem' }}>Brak aktywnych szablonów</strong>
                <p style={{ fontSize: '0.84rem', opacity: 0.65, marginBottom: '0.75rem' }}>Utwórz szablon, aby kolejne terminy dodawać bez ponownego wpisywania treści.</p>
                <button type="button" className="btn" onClick={onManageTemplates} style={{ background: 'white', color: 'var(--primary-color)' }}>Przejdź do szablonów</button>
              </div>
            )
          )}

          {selectedTemplate && !showAdvanced && (
            <div className={styles.quickSummary}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'flex-start' }}>
                <div>
                  <strong style={{ display: 'block', marginBottom: '0.25rem' }}>{formData.title}</strong>
                  <span style={{ fontSize: '0.78rem', opacity: 0.6 }}>{formData.role === 'education' ? 'Wydarzenie edukacyjne' : 'Koncert'} · treść z szablonu „{selectedTemplate.name}”</span>
                </div>
                <button type="button" className="btn" onClick={() => setShowAdvanced(true)} style={{ padding: '0.45rem 0.7rem', fontSize: '0.75rem', background: 'white' }}>Dostosuj</button>
              </div>
            </div>
          )}

          <div className="grid-stack" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
            <div className="field">
              <label>Data</label>
              <DatePicker required value={formData.event_date} onChange={value => setFormData(previous => ({ ...previous, event_date: value }))} />
            </div>
            <div className="field">
              <label>Godzina wyjazdu</label>
              <TimePicker value={formData.departure_time} onChange={value => setFormData(previous => ({ ...previous, departure_time: value }))} />
            </div>
            <div className="field">
              <label>Godzina rozpoczęcia</label>
              <TimePicker required value={formData.start_time} onChange={value => setFormData(previous => ({ ...previous, start_time: value }))} />
            </div>
          </div>

          {formData.role === 'education' ? (
            <CustomSelect
              label="Sala / obiekt"
              options={sortedFacilities.map(facility => ({ id: facility.code, label: `${facility.name}${facility.city ? ` — ${facility.city}` : ''} (${facility.code})` }))}
              value={formData.facility_code}
              onChange={value => setFormData(previous => ({ ...previous, facility_code: String(value) }))}
              placeholder="Wybierz salę"
              allowEmpty={false}
            />
          ) : (
            <div className="field">
              <label>Lokalizacja</label>
              <input required value={formData.location} onChange={event => setFormData(previous => ({ ...previous, location: event.target.value }))} placeholder="np. Filharmonia Dolnośląska, Jelenia Góra" />
            </div>
          )}

          {selectedTemplate && showAdvanced && (
            <button type="button" className={styles.advancedToggle} onClick={() => setShowAdvanced(false)}>
              Ukryj edycję treści szablonu <span>⌃</span>
            </button>
          )}

          {showAdvanced && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', paddingTop: '0.15rem' }}>
              {!selectedTemplate && (
                <div className="field">
                  <label>Typ wydarzenia</label>
                  <div className="btn-group" style={{ display: 'flex', padding: '0.3rem', borderRadius: '12px', background: 'rgba(0,0,0,0.05)' }}>
                    <button type="button" onClick={() => setRole('education')} className="btn" style={{ flex: 1, justifyContent: 'center', border: 0, background: formData.role === 'education' ? 'white' : 'transparent', color: formData.role === 'education' ? 'var(--primary-color)' : 'inherit' }}>Edukacja</button>
                    <button type="button" onClick={() => setRole('concert')} className="btn" style={{ flex: 1, justifyContent: 'center', border: 0, background: formData.role === 'concert' ? 'white' : 'transparent', color: formData.role === 'concert' ? 'var(--accent-pink)' : 'inherit' }}>Koncert</button>
                  </div>
                </div>
              )}

              <div className="field">
                <label>Tytuł wydarzenia</label>
                <input required value={formData.title} onChange={event => setFormData(previous => ({ ...previous, title: event.target.value }))} placeholder="np. Koncert edukacyjny — Barok" />
              </div>
              <div className="field">
                <label>Opis wydarzenia</label>
                <textarea rows={4} value={formData.description} onChange={event => setFormData(previous => ({ ...previous, description: event.target.value }))} placeholder="Informacje dla uczestników i organizatorów…" />
              </div>
              <div className="field">
                <label>Program</label>
                <textarea rows={3} value={formData.program} onChange={event => setFormData(previous => ({ ...previous, program: event.target.value }))} placeholder="Lista utworów lub przebieg wydarzenia…" />
              </div>
              <div className="field">
                <label>Link do szczegółów (opcjonalnie)</label>
                <input type="url" value={formData.link} onChange={event => setFormData(previous => ({ ...previous, link: event.target.value }))} placeholder="https://..." />
              </div>
            </div>
          )}

          {!showAdvanced && selectedTemplate && (
            <button type="button" className={styles.advancedToggle} onClick={() => setShowAdvanced(true)}>
              Edytuj tytuł, opis lub program tylko dla tego terminu <span>⌄</span>
            </button>
          )}

          <div className="btn-group" style={{ position: 'sticky', bottom: '-1.1rem', zIndex: 5, display: 'flex', flexWrap: 'wrap', gap: '0.55rem', margin: '0.2rem -1.1rem -1.1rem', padding: '0.8rem 1.1rem', borderTop: '1px solid rgba(0,0,0,0.07)', background: 'rgba(248,250,252,0.97)', backdropFilter: 'blur(12px)' }}>
            <button type="button" onClick={onClose} className="btn" disabled={saving} style={{ flex: '1 1 100px', justifyContent: 'center', background: 'rgba(0,0,0,0.05)' }}>Anuluj</button>
            {onDelete && <button type="button" onClick={onDelete} className="btn" disabled={saving} style={{ color: 'var(--error)', background: 'rgba(255,23,68,0.06)' }}>Usuń</button>}
            {!isEditing && (
              <button type="button" onClick={() => validateAndSave(true)} className="btn" disabled={saving} style={{ flex: '1 1 170px', justifyContent: 'center', color: 'var(--primary-color)', background: 'rgba(37, 99, 235,0.09)' }}>
                Zapisz i dodaj kolejny
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={saving} style={{ flex: '1.5 1 170px', justifyContent: 'center', opacity: saving ? 0.65 : 1 }}>
              {saving ? 'Zapisywanie…' : isEditing ? 'Zapisz zmiany' : 'Zapisz termin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
