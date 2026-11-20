'use client';

import { useMemo, useState } from 'react';

import CustomSelect from '@/components/ui/CustomSelect';
import DatePicker from '@/components/ui/DatePicker';
import TimePicker from '@/components/ui/TimePicker';
import { useToast } from '@/context/ToastContext';
import type { CalendarEvent, CalendarEventInput, EventRole, EventTemplate, EventType, Facility, PlaceKind, Season } from '@/types/calendar';
import { EVENT_TYPE_LABELS, eventColor, eventTypeLabel } from '@/types/calendar';

import styles from './CalendarManagement.module.css';
import EventProgramTab from './EventProgramTab';
import EventRequirementsTab from './EventRequirementsTab';
import EventSheetTab from './EventSheetTab';

type EventTab = 'details' | 'program' | 'requirements' | 'sheet';
const EVENT_TABS: { id: EventTab; label: string }[] = [
  { id: 'details', label: 'Szczegóły' },
  { id: 'program', label: 'Program' },
  { id: 'requirements', label: 'Wymagania składu' },
  { id: 'sheet', label: 'Nuty' },
];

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
  /** Sezon wydarzenia; bez niego formularz działa jak dla dotychczasowych terminów. */
  season?: Season | null;
  /** Role bez prawa edycji wydarzeń sezonu widzą tylko podgląd. */
  readOnly?: boolean;
}

interface EventFormState {
  title: string;
  description: string;
  event_date: string;
  start_time: string;
  end_time: string;
  departure_time: string;
  location: string;
  link: string;
  facility_code: string;
  role: EventRole;
  event_type: EventType | '';
  series: string;
  place_kind: PlaceKind;
  venue_name: string;
  address: string;
  postal_code: string;
  city: string;
  dress_code: string;
  program: string;
  topic_template_id: string;
  event_template_id: string;
}

const EMPTY_FORM: EventFormState = {
  title: '',
  description: '',
  event_date: '',
  start_time: '',
  end_time: '',
  departure_time: '',
  location: '',
  link: '',
  facility_code: '',
  role: 'education',
  event_type: '',
  series: '',
  place_kind: 'on_site',
  venue_name: '',
  address: '',
  postal_code: '',
  city: '',
  dress_code: '',
  program: '',
  topic_template_id: '',
  event_template_id: '',
};

const time = (value?: string | null) => value?.substring(0, 5) ?? '';

function formFromTemplate(template: EventTemplate, base: EventFormState = EMPTY_FORM): EventFormState {
  return {
    ...base,
    title: template.title,
    description: template.description ?? '',
    start_time: time(template.default_start_time),
    departure_time: time(template.default_departure_time),
    link: template.link ?? '',
    role: template.role,
    event_type: template.role,
    program: template.program ?? '',
    event_template_id: String(template.id),
  };
}

function initialForm(initialData?: Partial<CalendarEvent> | null, template?: EventTemplate | null): EventFormState {
  const base = template ? formFromTemplate(template) : EMPTY_FORM;
  const data = initialData ?? {};
  return {
    ...base,
    title: data.title ?? base.title,
    description: data.description ?? base.description,
    event_date: data.event_date ?? base.event_date,
    start_time: data.start_time ? time(data.start_time) : base.start_time,
    end_time: time(data.end_time),
    departure_time: data.departure_time ? time(data.departure_time) : base.departure_time,
    location: data.location ?? base.location,
    link: data.link ?? base.link,
    facility_code: data.facility_code ?? base.facility_code,
    role: data.role === 'education' || data.role === 'concert' ? data.role : base.role,
    event_type: data.event_type ?? base.event_type,
    series: data.series ?? '',
    place_kind: data.place_kind ?? 'on_site',
    venue_name: data.venue_name ?? '',
    address: data.address ?? '',
    postal_code: data.postal_code ?? '',
    city: data.city ?? '',
    dress_code: data.dress_code ?? '',
    program: data.program ?? base.program,
    topic_template_id: data.topic_template_id ? String(data.topic_template_id) : base.topic_template_id,
    event_template_id: data.event_template_id ? String(data.event_template_id) : base.event_template_id,
  };
}

const formatDate = (value?: string | null) =>
  value ? new Date(`${value}T00:00:00`).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '—';

function DetailRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: '0.75rem', fontSize: '0.9rem', padding: '0.45rem 0', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
      <span style={{ opacity: 0.55 }}>{label}</span>
      <span style={{ fontWeight: 600, whiteSpace: 'pre-wrap' }}>{value}</span>
    </div>
  );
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
  season = null,
  readOnly = false,
}: EventModalProps) {
  const { showToast } = useToast();
  const [formData, setFormData] = useState<EventFormState>(() => initialForm(initialData, initialTemplate));
  const [collisionWarning, setCollisionWarning] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(Boolean(initialData?.id) || !initialTemplate);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<EventTab>('details');
  const [visitedTabs, setVisitedTabs] = useState<Set<EventTab>>(() => new Set(['details']));

  const inSeason = Boolean(season);
  const published = season?.status === 'published';
  const sortedFacilities = useMemo(
    () => [...facilities]
      .filter(facility => !season || !facility.organization_id || facility.organization_id === season.organization_id)
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'pl')),
    [facilities, season],
  );
  const activeTemplates = useMemo(
    () => templates.filter(template => template.active || String(template.id) === formData.event_template_id),
    [formData.event_template_id, templates],
  );
  const selectedTemplate = templates.find(template => String(template.id) === formData.event_template_id);
  const isEditing = Boolean(initialData?.id);
  const eventId = initialData?.id;
  const showTabs = inSeason && eventId !== undefined;

  if (!isOpen) return null;

  const openTab = (next: EventTab) => {
    setTab(next);
    setVisitedTabs(previous => new Set(previous).add(next));
  };

  const update = (patch: Partial<EventFormState>) => setFormData(previous => ({ ...previous, ...patch }));

  const handleTemplateChange = (templateId: string | number) => {
    const template = templates.find(item => item.id === Number(templateId));
    if (!template) {
      update({ event_template_id: '' });
      setShowAdvanced(true);
      return;
    }

    setFormData(previous => {
      const next = formFromTemplate(template, previous);
      return inSeason ? next : {
        ...next,
        facility_code: template.role === 'education' ? previous.facility_code : '',
        location: template.role === 'concert' ? previous.location : '',
      };
    });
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
    const targetCity = selectedFacility?.city || formData.city || formData.location;
    if (!targetCity) return null;

    const sameDayEvents = allEvents.filter(event => event.event_date === formData.event_date && event.id !== initialData?.id);
    for (const event of sameDayEvents) {
      const eventFacility = facilities.find(facility => facility.code === event.facility_code);
      const eventCity = eventFacility?.city || event.city || event.location;
      if (eventCity && eventCity.toLocaleLowerCase('pl') !== targetCity.toLocaleLowerCase('pl')) {
        return `Tego samego dnia jest już wydarzenie w miejscowości ${eventCity}. Nowy termin wskazuje ${targetCity}. Sprawdź dostępność zespołu i czas przejazdu.`;
      }
    }
    return null;
  };

  const buildPayload = (): CalendarEventInput => {
    const common = {
      title: formData.title.trim(),
      description: formData.description.trim() || null,
      event_date: formData.event_date,
      start_time: formData.start_time,
      link: formData.link.trim() || null,
      topic_template_id: formData.topic_template_id ? Number(formData.topic_template_id) : null,
      event_template_id: formData.event_template_id ? Number(formData.event_template_id) : null,
    };
    if (!season) {
      return {
        ...common,
        program: formData.program.trim() || null,
        departure_time: formData.departure_time || null,
        location: formData.role === 'concert' ? formData.location.trim() || null : null,
        facility_code: formData.role === 'education' ? formData.facility_code || null : null,
        role: formData.role,
      };
    }
    const away = formData.place_kind === 'away';
    return {
      ...common,
      // Program istniejącego wydarzenia sezonu zapisuje zakładka Program; ten formularz nie może nadpisać jej skrótu.
      ...(isEditing ? {} : { program: formData.program.trim() || null }),
      season_id: season.id,
      role: null,
      event_type: formData.event_type || null,
      series: formData.series.trim() || null,
      place_kind: formData.place_kind,
      facility_code: away ? null : formData.facility_code || null,
      location: null,
      departure_time: away ? formData.departure_time || null : null,
      venue_name: away ? formData.venue_name.trim() || null : null,
      address: away ? formData.address.trim() || null : null,
      postal_code: away ? formData.postal_code.trim() || null : null,
      city: away ? formData.city.trim() || null : null,
      end_time: formData.end_time || null,
      dress_code: formData.dress_code.trim() || null,
    };
  };

  const resetForNext = () => {
    const template = templates.find(item => String(item.id) === formData.event_template_id);
    setFormData(template ? formFromTemplate(template, { ...formData, event_date: '' }) : {
      ...formData,
      event_date: '',
      facility_code: inSeason ? formData.facility_code : '',
      location: '',
    });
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

  const validationError = (): string | null => {
    if (!formData.title.trim()) return 'Podaj tytuł wydarzenia';
    if (!formData.event_date || !formData.start_time) return 'Wybierz datę i godzinę rozpoczęcia';
    if (!season) {
      if (formData.role === 'education' && !formData.facility_code) return 'Wybierz salę lub obiekt';
      if (formData.role === 'concert' && !formData.location.trim()) return 'Podaj lokalizację koncertu';
      return null;
    }
    if (formData.event_date < season.starts_on || formData.event_date > season.ends_on) return `Data musi mieścić się w sezonie „${season.name}”`;
    if (!formData.event_type) return 'Wybierz rodzaj wydarzenia';
    if (published && !formData.end_time) return 'W opublikowanym sezonie podaj godzinę zakończenia';
    if (formData.end_time && formData.end_time <= formData.start_time) return 'Godzina zakończenia musi być po rozpoczęciu';
    if (formData.place_kind === 'on_site' && !formData.facility_code) return 'Wybierz salę instytucji';
    if (formData.place_kind === 'away') {
      if (!formData.venue_name.trim() || !formData.address.trim() || !formData.city.trim()) return 'Wyjazd wymaga nazwy miejsca, adresu i miasta';
      if (!formData.departure_time) return 'Wyjazd wymaga godziny wyjazdu';
    }
    return null;
  };

  const validateAndSave = async (keepOpen: boolean) => {
    const error = validationError();
    if (error) {
      showToast(error, 'error');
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

  const facilityName = facilities.find(facility => facility.code === initialData?.facility_code)?.name;
  const place = initialData?.place_kind === 'away'
    ? [initialData.venue_name, initialData.address, [initialData.postal_code, initialData.city].filter(Boolean).join(' ')].filter(Boolean).join(', ')
    : [initialData?.venue_name || facilityName || initialData?.location, initialData?.address, initialData?.city].filter(Boolean).join(', ');

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="event-modal-title">
      <div className="glass shadow-premium" style={{ width: '100%', maxWidth: '680px', padding: '1.1rem', position: 'relative', maxHeight: '92vh', overflowY: 'auto', background: 'rgba(255,255,255,0.97)' }}>
        <button type="button" onClick={onClose} className="btn" aria-label="Zamknij" style={{ position: 'absolute', top: '0.8rem', right: '0.8rem', minWidth: '32px', width: '32px', height: '32px', minHeight: '32px', padding: 0, justifyContent: 'center', background: 'rgba(0,0,0,0.05)', zIndex: 10 }}>×</button>

        <header style={{ marginBottom: '0.85rem', paddingRight: '2.5rem' }}>
          <h2 id="event-modal-title" style={{ fontSize: '1.3rem', fontWeight: 800 }}>
            {readOnly ? initialData?.title : isEditing ? 'Edytuj wydarzenie' : season ? 'Dodaj wydarzenie' : 'Dodaj termin'}
          </h2>
          {season && (
            <p style={{ marginTop: '0.25rem', fontSize: '0.84rem', opacity: 0.65 }}>
              {season.name} · {published ? 'sezon opublikowany' : 'szkic sezonu'}
            </p>
          )}
          {!season && !isEditing && <p style={{ marginTop: '0.25rem', opacity: 0.55, fontSize: '0.86rem' }}>Wybierz szablon, a potem wskaż salę, datę i godzinę.</p>}
        </header>

        {showTabs && (
          <div role="tablist" aria-label="Karta wydarzenia" style={{ display: 'flex', gap: '0.25rem', padding: '0.3rem', marginBottom: '0.9rem', borderRadius: '12px', background: 'rgba(0,0,0,0.05)' }}>
            {EVENT_TABS.map(item => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => openTab(item.id)}
                className="btn"
                style={{ flex: 1, justifyContent: 'center', border: 0, fontSize: '0.86rem', background: tab === item.id ? 'white' : 'transparent', color: tab === item.id ? 'var(--primary-color)' : 'inherit' }}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        {showTabs && visitedTabs.has('program') && (
          <div role="tabpanel" hidden={tab !== 'program'}>
            <EventProgramTab eventId={eventId} legacyProgram={initialData?.program} />
          </div>
        )}
        {showTabs && visitedTabs.has('requirements') && (
          <div role="tabpanel" hidden={tab !== 'requirements'}>
            <EventRequirementsTab eventId={eventId} />
          </div>
        )}
        {showTabs && tab === 'sheet' && (
          <div role="tabpanel">
            <EventSheetTab eventId={eventId} />
          </div>
        )}

        <div hidden={tab !== 'details'}>
        {readOnly ? (
          <>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.6rem', fontSize: '0.8rem', fontWeight: 700, color: initialData ? eventColor({ event_type: initialData.event_type, role: initialData.role ?? 'concert', place_kind: initialData.place_kind }) : undefined }}>
              {initialData && eventTypeLabel({ event_type: initialData.event_type, role: initialData.role ?? 'concert' })}
              {initialData?.status === 'cancelled' && <span style={{ color: 'var(--error)' }}>· odwołane</span>}
            </div>
            <DetailRow label="Data" value={formatDate(initialData?.event_date)} />
            <DetailRow label="Godziny" value={[time(initialData?.start_time), time(initialData?.end_time)].filter(Boolean).join(' – ')} />
            <DetailRow label="Wyjazd" value={initialData?.place_kind === 'away' ? time(initialData.departure_time) : null} />
            <DetailRow label="Miejsce" value={place} />
            <DetailRow label="Strój" value={initialData?.dress_code} />
            <DetailRow label="Cykl" value={initialData?.series} />
            {!showTabs && <DetailRow label="Program" value={initialData?.program} />}
            <DetailRow label="Opis" value={initialData?.description} />
            <p style={{ marginTop: '0.9rem', fontSize: '0.8rem', opacity: 0.55 }}>Wydarzenia sezonu edytują inspektor i dyrekcja.</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.8rem' }}>
              <button type="button" onClick={onClose} className="btn" style={{ background: 'rgba(0,0,0,0.05)' }}>Zamknij</button>
            </div>
          </>
        ) : (
          <>
            {collisionWarning && (
              <div style={{ background: 'rgba(255,152,0,0.13)', color: '#9a4f00', padding: '1rem', borderRadius: '12px', marginBottom: '1.25rem', border: '1px solid rgba(255,152,0,0.3)' }}>
                <h4 style={{ fontWeight: 800, marginBottom: '0.35rem' }}>Możliwa kolizja miejscowości</h4>
                <p style={{ fontSize: '0.85rem', lineHeight: 1.45, marginBottom: '0.75rem' }}>{collisionWarning}</p>
                <button type="button" onClick={() => save(false)} disabled={saving} className="btn btn-accent" style={{ padding: '0.5rem 1rem', fontSize: '0.82rem' }}>
                  {saving ? 'Zapisywanie…' : 'Rozumiem, zapisz mimo to'}
                </button>
              </div>
            )}

            {published && (
              <div style={{ background: 'rgba(37,99,235,0.07)', padding: '0.7rem 0.9rem', borderRadius: '12px', marginBottom: '0.9rem', fontSize: '0.84rem', lineHeight: 1.45 }}>
                Sezon jest opublikowany: wydarzenie musi mieć godzinę zakończenia i nie można go usunąć.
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
                ) : !season && (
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

              {season && (
                <div className="grid-stack" style={{ gridTemplateColumns: '1fr 1fr' }}>
                  <CustomSelect
                    label="Rodzaj"
                    options={(Object.keys(EVENT_TYPE_LABELS) as EventType[]).map(type => ({ id: type, label: EVENT_TYPE_LABELS[type] }))}
                    value={formData.event_type}
                    onChange={value => update({ event_type: value as EventType })}
                    placeholder="Wybierz rodzaj"
                    allowEmpty={false}
                  />
                  <div className="field">
                    <label>Cykl (opcjonalnie)</label>
                    <input value={formData.series} onChange={event => update({ series: event.target.value })} placeholder="np. Koncerty symfoniczne" maxLength={120} />
                  </div>
                </div>
              )}

              {season ? (
                <div className="grid-stack" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
                  <div className="field">
                    <label>Data</label>
                    <DatePicker required value={formData.event_date} minDate={season.starts_on} maxDate={season.ends_on} onChange={value => update({ event_date: value })} />
                  </div>
                  <div className="field">
                    <label>Rozpoczęcie</label>
                    <TimePicker required value={formData.start_time} onChange={value => update({ start_time: value })} />
                  </div>
                  <div className="field">
                    <label>Zakończenie{published ? '' : ' (do publikacji)'}</label>
                    <TimePicker value={formData.end_time} onChange={value => update({ end_time: value })} />
                  </div>
                </div>
              ) : (
                <div className="grid-stack" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
                  <div className="field">
                    <label>Data</label>
                    <DatePicker required value={formData.event_date} onChange={value => update({ event_date: value })} />
                  </div>
                  <div className="field">
                    <label>Godzina wyjazdu</label>
                    <TimePicker value={formData.departure_time} onChange={value => update({ departure_time: value })} />
                  </div>
                  <div className="field">
                    <label>Godzina rozpoczęcia</label>
                    <TimePicker required value={formData.start_time} onChange={value => update({ start_time: value })} />
                  </div>
                </div>
              )}

              {season ? (
                <>
                  <div className="field">
                    <label>Miejsce</label>
                    <div className="btn-group" style={{ display: 'flex', padding: '0.3rem', borderRadius: '12px', background: 'rgba(0,0,0,0.05)' }}>
                      {(['on_site', 'away'] as PlaceKind[]).map(kind => (
                        <button key={kind} type="button" onClick={() => update({ place_kind: kind })} className="btn" aria-pressed={formData.place_kind === kind} style={{ flex: 1, justifyContent: 'center', border: 0, background: formData.place_kind === kind ? 'white' : 'transparent', color: formData.place_kind === kind ? 'var(--primary-color)' : 'inherit' }}>
                          {kind === 'on_site' ? 'Sala instytucji' : 'Wyjazd'}
                        </button>
                      ))}
                    </div>
                  </div>
                  {formData.place_kind === 'on_site' ? (
                    sortedFacilities.length > 0 ? (
                      <CustomSelect
                        label="Sala"
                        options={sortedFacilities.map(facility => ({ id: facility.code, label: `${facility.name}${facility.city ? ` — ${facility.city}` : ''}` }))}
                        value={formData.facility_code}
                        onChange={value => update({ facility_code: String(value) })}
                        placeholder="Wybierz salę"
                        allowEmpty={false}
                      />
                    ) : (
                      <p style={{ fontSize: '0.84rem', opacity: 0.65 }}>Instytucja nie ma jeszcze sal. Dodaj salę w zakładce obiektów albo zaplanuj wyjazd.</p>
                    )
                  ) : (
                    <>
                      <div className="grid-stack" style={{ gridTemplateColumns: '2fr 1fr' }}>
                        <div className="field">
                          <label>Nazwa miejsca</label>
                          <input value={formData.venue_name} onChange={event => update({ venue_name: event.target.value })} placeholder="np. Zdrojowy Teatr Animacji" maxLength={200} />
                        </div>
                        <div className="field">
                          <label>Godzina wyjazdu</label>
                          <TimePicker value={formData.departure_time} onChange={value => update({ departure_time: value })} />
                        </div>
                      </div>
                      <div className="grid-stack" style={{ gridTemplateColumns: '2fr 1fr 1.4fr' }}>
                        <div className="field">
                          <label>Adres</label>
                          <input value={formData.address} onChange={event => update({ address: event.target.value })} placeholder="ulica i numer" maxLength={255} />
                        </div>
                        <div className="field">
                          <label>Kod pocztowy</label>
                          <input value={formData.postal_code} onChange={event => update({ postal_code: event.target.value })} placeholder="00-000" maxLength={20} />
                        </div>
                        <div className="field">
                          <label>Miasto</label>
                          <input value={formData.city} onChange={event => update({ city: event.target.value })} maxLength={120} />
                        </div>
                      </div>
                    </>
                  )}
                  <div className="field">
                    <label>Strój</label>
                    <input value={formData.dress_code} onChange={event => update({ dress_code: event.target.value })} placeholder="np. frak / czarna długa" maxLength={200} />
                  </div>
                </>
              ) : formData.role === 'education' ? (
                <CustomSelect
                  label="Sala / obiekt"
                  options={sortedFacilities.map(facility => ({ id: facility.code, label: `${facility.name}${facility.city ? ` — ${facility.city}` : ''} (${facility.code})` }))}
                  value={formData.facility_code}
                  onChange={value => update({ facility_code: String(value) })}
                  placeholder="Wybierz salę"
                  allowEmpty={false}
                />
              ) : (
                <div className="field">
                  <label>Lokalizacja</label>
                  <input required value={formData.location} onChange={event => update({ location: event.target.value })} placeholder="np. Filharmonia Dolnośląska, Jelenia Góra" />
                </div>
              )}

              {selectedTemplate && showAdvanced && (
                <button type="button" className={styles.advancedToggle} onClick={() => setShowAdvanced(false)}>
                  Ukryj edycję treści szablonu <span>⌃</span>
                </button>
              )}

              {showAdvanced && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', paddingTop: '0.15rem' }}>
                  {!selectedTemplate && !season && (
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
                    <input required value={formData.title} onChange={event => update({ title: event.target.value })} placeholder="np. Koncert edukacyjny — Barok" />
                  </div>
                  <div className="field">
                    <label>Opis wydarzenia</label>
                    <textarea rows={4} value={formData.description} onChange={event => update({ description: event.target.value })} placeholder="Informacje dla uczestników i organizatorów…" />
                  </div>
                  {!showTabs && (
                    <div className="field">
                      <label>Program</label>
                      <textarea rows={3} value={formData.program} onChange={event => update({ program: event.target.value })} placeholder="Lista utworów lub przebieg wydarzenia…" />
                    </div>
                  )}
                  <div className="field">
                    <label>Link do szczegółów (opcjonalnie)</label>
                    <input type="url" value={formData.link} onChange={event => update({ link: event.target.value })} placeholder="https://..." />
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
          </>
        )}
        </div>
      </div>
    </div>
  );
}
