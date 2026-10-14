'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

import { useToast } from '@/context/ToastContext';
import { api } from '@/utils/api';
import { formatDate, formatDateTime, formatTime, hoursUntil, relativeDeadline } from '@/utils/format';

import InvitationsPanel from './InvitationsPanel';
import MaterialsPanel from './MaterialsPanel';

type Organization = { id: number; name: string; slug: string; status: string; city?: string | null };
type Event = { id: number; title: string; event_date: string; start_time: string; location?: string | null; role: string; organization_id?: number | null };
type Position = { id: number; title: string; instrument?: string | null; quantity: number; fee?: number | null; currency: string; accepted_count: number; status: string };
type Performer = { id: number; user_id: number; stage_name?: string | null; first_name?: string | null; last_name?: string | null; city?: string | null; min_rate?: number | null; currency: string; instruments: { id: number; name: string; is_primary: boolean }[] };
type Engagement = { id: number; event_position_id: number; performer_name?: string | null; position_title?: string | null; instrument?: string | null; status: string; fee?: number | null; currency: string; response_deadline?: string | null };
type DayPlanItem = { id: number; title: string; starts_at: string; ends_at?: string | null; location?: string | null };
type Hotel = { id: number; hotel_name: string; city: string; confirmation_nr?: string | null; contact_email?: string | null; rooms_booked: number; room_rate_eur: number; free_cancellation_deadline?: string | null };
type ContractTemplateOption = { id: number; name: string; version: number; is_active: boolean; is_draft_seed: boolean };
type GeneratedContract = { id: number; content: string; version: number; template_id?: number | null; template_version?: number | null };
type BillingProfile = { id: number; settlement_type: 'individual' | 'business'; legal_name: string; tax_id?: string | null; billing_address: string; iban?: string | null; updated_at: string };

const fieldStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.78rem 0.9rem',
  borderRadius: '10px',
  border: '1px solid var(--card-border)',
  background: 'var(--card-bg)',
  color: 'inherit',
};

const cardStyle: React.CSSProperties = { padding: '1.35rem', borderRadius: '16px' };

function performerName(person: Performer) {
  return person.stage_name || [person.first_name, person.last_name].filter(Boolean).join(' ') || `Wykonawca #${person.id}`;
}

function statusLabel(value: string) {
  return ({ sent: 'Oczekuje', accepted: 'Zaakceptowany', declined: 'Odrzucony', cancelled: 'Anulowany' } as Record<string, string>)[value] || value;
}

export default function StaffingPage() {
  const { showToast } = useToast();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [organizationId, setOrganizationId] = useState<number | null>(null);
  const [eventId, setEventId] = useState<number | null>(null);
  const [positions, setPositions] = useState<Position[]>([]);
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [dayPlan, setDayPlan] = useState<DayPlanItem[]>([]);
  const [performers, setPerformers] = useState<Performer[]>([]);
  const [selectedPositionId, setSelectedPositionId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [billingDetails, setBillingDetails] = useState<{ engagement: Engagement; profile: BillingProfile } | null>(null);
  const [billingLoadingId, setBillingLoadingId] = useState<number | null>(null);
  const [tab, setTab] = useState<'concert' | 'invitations'>('concert');
  const [invitationsVersion, setInvitationsVersion] = useState(0);
  const [orgInvitingId, setOrgInvitingId] = useState<number | null>(null);
  const [contractDialog, setContractDialog] = useState<{
    engagement: Engagement;
    templates: ContractTemplateOption[];
    labels: Record<string, string>;
    templateId: number | null;
    contract: GeneratedContract | null;
    missing: string[];
    busy: boolean;
  } | null>(null);

  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [hotelForm, setHotelForm] = useState({ hotelName: '', city: '', confirmationNo: '', email: '', rooms: '1', rate: '', deadline: '' });
  // Zdejmowanie ze składu — z gotowym mailem do hotelu, jeśli koncert ma rezerwację
  const [withdrawal, setWithdrawal] = useState<Engagement | null>(null);

  const [organizationForm, setOrganizationForm] = useState({ name: '', slug: '', city: '' });
  const [positionForm, setPositionForm] = useState({ title: '', instrument: '', quantity: '1', fee: '', notes: '' });
  const [searchForm, setSearchForm] = useState({ instrument: '', city: '', maxRate: '' });
  const [planForm, setPlanForm] = useState({ title: '', startsAt: '', endsAt: '', location: '', notes: '' });

  const selectedEvent = useMemo(() => events.find(row => row.id === eventId) || null, [events, eventId]);
  const selectedOrganization = useMemo(() => organizations.find(row => row.id === organizationId) || null, [organizations, organizationId]);
  const selectedPosition = useMemo(() => positions.find(row => row.id === selectedPositionId) || null, [positions, selectedPositionId]);
  const organizationEvents = useMemo(() => events.filter(row => !organizationId || !row.organization_id || row.organization_id === organizationId), [events, organizationId]);
  const hotel = hotels[0] || null;

  const loadBase = useCallback(async () => {
    try {
      setLoading(true);
      const [organizationRows, eventRows] = await Promise.all([
        api.workforce.organizations.list(),
        api.calendar.list(),
      ]);
      const concerts: Event[] = eventRows
        .filter((row: Event) => row.role === 'concert')
        .sort((a: Event, b: Event) => `${a.event_date}${a.start_time}`.localeCompare(`${b.event_date}${b.start_time}`));
      // Pulpit linkuje do konkretnego koncertu przez ?eventId=
      const params = new URLSearchParams(window.location.search);
      const requested = Number(params.get('eventId')) || null;
      if (params.get('tab') === 'invitations') setTab('invitations');
      const today = new Date().toISOString().slice(0, 10);
      const initial = concerts.find(row => row.id === requested) || concerts.find(row => row.event_date >= today) || concerts[0];
      setOrganizations(organizationRows);
      setEvents(concerts);
      setOrganizationId(current => current || initial?.organization_id || organizationRows[0]?.id || null);
      setEventId(current => current || initial?.id || null);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się wczytać modułu produkcji.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadEventWorkspace = useCallback(async (id: number) => {
    try {
      setBillingDetails(null);
      const [positionRows, engagementRows, planRows, hotelRows] = await Promise.all([
        api.workforce.positions.list(id),
        api.workforce.engagements.listForEvent(id),
        api.workforce.dayPlan.list(id),
        api.workforce.hotels.list(id),
      ]);
      setPositions(positionRows);
      setEngagements(engagementRows);
      setDayPlan(planRows);
      setHotels(hotelRows);
      setSelectedPositionId(current => positionRows.some((row: Position) => row.id === current) ? current : positionRows[0]?.id || null);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się wczytać obsady wydarzenia.', 'error');
    }
  }, [showToast]);

  useEffect(() => { loadBase(); }, [loadBase]);
  useEffect(() => {
    if (eventId) loadEventWorkspace(eventId);
    else {
      setPositions([]);
      setEngagements([]);
      setDayPlan([]);
      setHotels([]);
    }
  }, [eventId, loadEventWorkspace]);

  const changeOrganization = (id: number | null) => {
    setOrganizationId(id);
    const today = new Date().toISOString().slice(0, 10);
    const first = events.find(row => row.organization_id === id && row.event_date >= today) || events.find(row => row.organization_id === id);
    setEventId(first?.id || null);
  };

  const createHotel = async (event: FormEvent) => {
    event.preventDefault();
    if (!eventId || !organizationId) return;
    try {
      const row = await api.workforce.hotels.create(eventId, {
        event_id: eventId,
        organization_id: organizationId,
        hotel_name: hotelForm.hotelName,
        city: hotelForm.city,
        confirmation_nr: hotelForm.confirmationNo || null,
        contact_email: hotelForm.email || null,
        rooms_booked: Number(hotelForm.rooms) || 1,
        room_rate_eur: Number(hotelForm.rate) || 0,
        free_cancellation_deadline: hotelForm.deadline ? new Date(hotelForm.deadline).toISOString() : null,
      });
      setHotels(previous => [...previous, row]);
      setHotelForm({ hotelName: '', city: '', confirmationNo: '', email: '', rooms: '1', rate: '', deadline: '' });
      showToast('Dodano rezerwację hotelową.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się dodać hotelu.', 'error');
    }
  };

  const confirmWithdrawal = async (row: Engagement) => {
    try {
      await api.workforce.engagements.cancel(row.id);
      showToast(hotel?.contact_email ? `Zdjęto osobę ze składu. Wyślij mail do hotelu: ${hotel.contact_email}.` : 'Zdjęto osobę ze składu.', 'success');
      setWithdrawal(null);
      if (eventId) await loadEventWorkspace(eventId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Błąd podczas zdejmowania ze składu.', 'error');
    }
  };

  const createOrganization = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const row = await api.workforce.organizations.create({
        name: organizationForm.name,
        slug: organizationForm.slug,
        city: organizationForm.city || null,
        status: 'trial',
      });
      setOrganizations(previous => [...previous, row]);
      setOrganizationId(row.id);
      setOrganizationForm({ name: '', slug: '', city: '' });
      showToast('Organizacja została utworzona.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się utworzyć organizacji.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const createPosition = async (event: FormEvent) => {
    event.preventDefault();
    if (!eventId || !organizationId) return;
    setSaving(true);
    try {
      const row = await api.workforce.positions.create(eventId, {
        organization_id: organizationId,
        title: positionForm.title,
        instrument: positionForm.instrument || null,
        quantity: Number(positionForm.quantity),
        fee: positionForm.fee ? Number(positionForm.fee) : null,
        currency: 'PLN',
        notes: positionForm.notes || null,
      });
      setPositions(previous => [...previous, row]);
      setSelectedPositionId(row.id);
      setPositionForm({ title: '', instrument: '', quantity: '1', fee: '', notes: '' });
      showToast('Dodano pozycję do obsady.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się dodać pozycji.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const searchPerformers = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const start = selectedEvent ? new Date(`${selectedEvent.event_date}T${selectedEvent.start_time}`).toISOString() : undefined;
      const endDate = start ? new Date(new Date(start).getTime() + 4 * 60 * 60 * 1000).toISOString() : undefined;
      const rows = await api.workforce.performers.search({
        instrument: searchForm.instrument || selectedPosition?.instrument || undefined,
        city: searchForm.city || selectedOrganization?.city || undefined,
        max_rate: searchForm.maxRate ? Number(searchForm.maxRate) : undefined,
        available_from: start,
        available_to: endDate,
      });
      setPerformers(rows);
      if (rows.length === 0) showToast('Brak wykonawców spełniających wszystkie filtry.', 'info');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Wyszukiwanie nie powiodło się.', 'error');
    }
  };

  const invitePerformer = async (performer: Performer) => {
    if (!selectedPosition) {
      showToast('Najpierw wybierz pozycję obsady.', 'info');
      return;
    }
    try {
      await api.workforce.engagements.create(selectedPosition.id, {
        performer_id: performer.id,
        fee: selectedPosition.fee,
        currency: selectedPosition.currency,
        message: `Zaproszenie do wydarzenia ${selectedEvent?.title || ''}`,
      });
      if (eventId) await loadEventWorkspace(eventId);
      showToast(`Wysłano propozycję do: ${performerName(performer)}.`, 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się wysłać propozycji.', 'error');
    }
  };

  const inviteToOrganization = async (performer: Performer) => {
    if (!organizationId) {
      showToast('Najpierw wybierz organizację.', 'info');
      return;
    }
    setOrgInvitingId(performer.id);
    try {
      await api.workforce.invitations.create(organizationId, { performer_user_id: performer.user_id });
      setInvitationsVersion(value => value + 1);
      showToast(`Zaproszono do organizacji: ${performerName(performer)}.`, 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się wysłać zaproszenia.', 'error');
    } finally {
      setOrgInvitingId(null);
    }
  };

  const createPlanItem = async (event: FormEvent) => {
    event.preventDefault();
    if (!eventId || !organizationId) return;
    try {
      const row = await api.workforce.dayPlan.create(eventId, {
        organization_id: organizationId,
        title: planForm.title,
        starts_at: new Date(planForm.startsAt).toISOString(),
        ends_at: planForm.endsAt ? new Date(planForm.endsAt).toISOString() : null,
        location: planForm.location || null,
        notes: planForm.notes || null,
        sort_order: dayPlan.length,
      });
      setDayPlan(previous => [...previous, row].sort((a, b) => a.starts_at.localeCompare(b.starts_at)));
      setPlanForm({ title: '', startsAt: '', endsAt: '', location: '', notes: '' });
      showToast('Plan dnia został zaktualizowany i wysłano powiadomienia.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się dodać punktu planu.', 'error');
    }
  };

  const openContractDialog = async (engagement: Engagement) => {
    if (!organizationId) return;
    try {
      const [templates, catalog] = await Promise.all([
        api.workforce.contractTemplates.list(organizationId),
        api.workforce.contractTemplates.variables(),
      ]);
      const active = (templates as ContractTemplateOption[]).filter(row => row.is_active);
      setContractDialog({
        engagement,
        templates: active,
        labels: Object.fromEntries((catalog as { key: string; label: string }[]).map(row => [row.key, row.label])),
        templateId: active[0]?.id ?? null,
        contract: null,
        missing: [],
        busy: false,
      });
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się wczytać szablonów umów.', 'error');
    }
  };

  const generateContract = async () => {
    if (!contractDialog) return;
    setContractDialog(value => value && { ...value, busy: true, missing: [] });
    try {
      const contract = await api.workforce.contracts.generate(contractDialog.engagement.id, { templateId: contractDialog.templateId });
      setContractDialog(value => value && { ...value, contract, busy: false });
    } catch (error) {
      const missing: string[] = (error as { detail?: { missing?: string[] } }).detail?.missing || [];
      setContractDialog(value => value && { ...value, busy: false, missing });
      if (!missing.length) showToast(error instanceof Error ? error.message : 'Nie udało się wygenerować umowy.', 'error');
    }
  };

  const sendContract = async () => {
    if (!contractDialog?.contract) return;
    setContractDialog(value => value && { ...value, busy: true });
    try {
      await api.workforce.contracts.send(contractDialog.contract.id);
      showToast('Umowa została wysłana wykonawcy do akceptacji w aplikacji.', 'success');
      setContractDialog(null);
    } catch (error) {
      setContractDialog(value => value && { ...value, busy: false });
      showToast(error instanceof Error ? error.message : 'Nie udało się wysłać umowy.', 'error');
    }
  };

  const showBillingProfile = async (engagement: Engagement) => {
    setBillingLoadingId(engagement.id);
    try {
      const profile = await api.workforce.engagements.billingProfile(engagement.id);
      setBillingDetails({ engagement, profile });
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się pobrać danych rozliczeniowych.', 'error');
    } finally {
      setBillingLoadingId(null);
    }
  };

  if (loading) {
    return <main className="container"><p style={{ padding: '4rem', textAlign: 'center' }}>Ładowanie centrum produkcji…</p></main>;
  }

  return (
    <main className="container" style={{ paddingBottom: '5rem' }}>
      <header className="page-header" style={{ marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontWeight: 800 }}>Obsada i <span style={{ color: 'var(--primary-color)' }}>angaże</span></h1>
          <p style={{ opacity: 0.65 }}>Wybierz koncert, zaplanuj skład, znajdź dostępne osoby i wyślij umowy.</p>
        </div>
      </header>

      <div role="tablist" aria-label="Widok modułu obsady" style={{ display: 'flex', gap: '.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
        {([['concert', 'Obsada koncertu'], ['invitations', 'Zaproszenia do organizacji']] as const).map(([value, label]) => (
          <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)} className={tab === value ? 'btn btn-primary' : 'btn'}>
            {label}
          </button>
        ))}
      </div>

      <section className="glass" style={{ ...cardStyle, marginBottom: '1.5rem' }}>
        <div className="grid-stack">
          <label>
            <span style={{ display: 'block', fontWeight: 700, marginBottom: '.45rem' }}>Organizacja</span>
            <select style={fieldStyle} value={organizationId || ''} onChange={event => changeOrganization(Number(event.target.value) || null)}>
              <option value="">Wybierz organizację</option>
              {organizations.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
            </select>
          </label>
          {tab === 'concert' && <label>
            <span style={{ display: 'block', fontWeight: 700, marginBottom: '.45rem' }}>Koncert</span>
            <select style={fieldStyle} value={eventId || ''} onChange={event => setEventId(Number(event.target.value) || null)}>
              <option value="">Wybierz wydarzenie koncertowe</option>
              {organizationEvents.map(row => <option key={row.id} value={row.id}>{formatDate(row.event_date)} · {formatTime(row.start_time)} · {row.title}</option>)}
            </select>
          </label>}
        </div>

        {tab === 'concert' && selectedEvent && (
          <div style={{ marginTop: '1.25rem', paddingTop: '1.25rem', borderTop: '1px solid var(--card-border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '.75rem', gap: '1rem', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '.95rem' }}>Zakwaterowanie</strong>
              <span style={{ fontSize: '.8rem', opacity: .65 }}>{selectedEvent.location || 'Miejsce do ustalenia'} · {formatDate(selectedEvent.event_date, true)}, {formatTime(selectedEvent.start_time)}</span>
            </div>
            {hotels.length > 0 ? (
              <div style={{ display: 'grid', gap: '.6rem' }}>
                {hotels.map(row => (
                  <div key={row.id} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '.75rem', padding: '.85rem 1rem', borderRadius: '10px', border: '1px solid var(--card-border)', fontSize: '.85rem' }}>
                    <div><span style={{ display: 'block', fontSize: '.72rem', opacity: .6 }}>Hotel</span><strong>{row.hotel_name}</strong><span style={{ display: 'block', opacity: .6 }}>{row.city}</span></div>
                    <div><span style={{ display: 'block', fontSize: '.72rem', opacity: .6 }}>Nr rezerwacji</span><strong>{row.confirmation_nr || '—'}</strong></div>
                    <div><span style={{ display: 'block', fontSize: '.72rem', opacity: .6 }}>Pokoje × cena</span><strong>{row.rooms_booked} × {row.room_rate_eur} EUR</strong></div>
                    <div><span style={{ display: 'block', fontSize: '.72rem', opacity: .6 }}>Bezpłatna rezygnacja do</span><strong>{row.free_cancellation_deadline ? formatDateTime(row.free_cancellation_deadline) : '—'}</strong>{row.free_cancellation_deadline && <span style={{ display: 'block', opacity: .6 }}>{relativeDeadline(row.free_cancellation_deadline)}</span>}</div>
                    <div><span style={{ display: 'block', fontSize: '.72rem', opacity: .6 }}>Kontakt</span><strong style={{ overflowWrap: 'anywhere' }}>{row.contact_email || '—'}</strong></div>
                  </div>
                ))}
              </div>
            ) : (
              <form onSubmit={createHotel} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '.6rem', alignItems: 'end' }}>
                <input required style={fieldStyle} placeholder="Hotel" value={hotelForm.hotelName} onChange={e => setHotelForm(v => ({ ...v, hotelName: e.target.value }))} />
                <input required style={fieldStyle} placeholder="Miasto" value={hotelForm.city} onChange={e => setHotelForm(v => ({ ...v, city: e.target.value }))} />
                <input style={fieldStyle} placeholder="Nr rezerwacji" value={hotelForm.confirmationNo} onChange={e => setHotelForm(v => ({ ...v, confirmationNo: e.target.value }))} />
                <input type="email" style={fieldStyle} placeholder="E-mail hotelu" value={hotelForm.email} onChange={e => setHotelForm(v => ({ ...v, email: e.target.value }))} />
                <input type="number" min="1" style={fieldStyle} placeholder="Pokoje" value={hotelForm.rooms} onChange={e => setHotelForm(v => ({ ...v, rooms: e.target.value }))} />
                <input type="number" min="0" style={fieldStyle} placeholder="Cena pokoju EUR" value={hotelForm.rate} onChange={e => setHotelForm(v => ({ ...v, rate: e.target.value }))} />
                <input type="datetime-local" style={fieldStyle} title="Termin bezpłatnej rezygnacji" value={hotelForm.deadline} onChange={e => setHotelForm(v => ({ ...v, deadline: e.target.value }))} />
                <button className="btn btn-accent">Dodaj hotel</button>
              </form>
            )}
          </div>
        )}

        {organizations.length === 0 && (
          <form onSubmit={createOrganization} style={{ marginTop: '1.25rem', paddingTop: '1.25rem', borderTop: '1px solid var(--card-border)' }}>
            <h3 style={{ marginBottom: '.8rem' }}>Pierwsza organizacja</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '.75rem' }}>
              <input required style={fieldStyle} placeholder="Nazwa organizacji" value={organizationForm.name} onChange={event => setOrganizationForm(value => ({ ...value, name: event.target.value, slug: event.target.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') }))} />
              <input required style={fieldStyle} placeholder="slug" value={organizationForm.slug} onChange={event => setOrganizationForm(value => ({ ...value, slug: event.target.value }))} />
              <input style={fieldStyle} placeholder="Miasto" value={organizationForm.city} onChange={event => setOrganizationForm(value => ({ ...value, city: event.target.value }))} />
              <button disabled={saving} className="btn btn-primary">Utwórz</button>
            </div>
          </form>
        )}
      </section>

      {tab === 'invitations' ? (
        <InvitationsPanel organizationId={organizationId} organizationName={selectedOrganization?.name} refreshKey={invitationsVersion} />
      ) : !eventId ? (
        <section className="glass" style={{ ...cardStyle, textAlign: 'center', padding: '3rem' }}>
          <h2>Najpierw utwórz koncert w Kalendarzu</h2>
          <p style={{ opacity: .65, marginTop: '.5rem' }}>W module obsady pokazujemy wydarzenia z typem „koncert”.</p>
        </section>
      ) : (
        <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, .85fr) minmax(0, 1.6fr)', gap: '1.5rem', alignItems: 'start' }}>
              <div style={{ display: 'grid', gap: '1.5rem' }}>
                <section className="glass" style={cardStyle}>
                  <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>1. Zapotrzebowanie</h2>
                  <form onSubmit={createPosition} style={{ display: 'grid', gap: '.75rem' }}>
                    <input required style={fieldStyle} placeholder="Nazwa pozycji, np. I skrzypce tutti" value={positionForm.title} onChange={event => setPositionForm(value => ({ ...value, title: event.target.value }))} />
                    <input style={fieldStyle} placeholder="Instrument / specjalizacja" value={positionForm.instrument} onChange={event => setPositionForm(value => ({ ...value, instrument: event.target.value }))} />
                    <div className="grid-stack">
                      <input required min="1" type="number" style={fieldStyle} placeholder="Liczba osób" value={positionForm.quantity} onChange={event => setPositionForm(value => ({ ...value, quantity: event.target.value }))} />
                      <input min="0" step="0.01" type="number" style={fieldStyle} placeholder="Stawka PLN" value={positionForm.fee} onChange={event => setPositionForm(value => ({ ...value, fee: event.target.value }))} />
                    </div>
                    <textarea style={{ ...fieldStyle, minHeight: '80px', resize: 'vertical' }} placeholder="Uwagi do angażu" value={positionForm.notes} onChange={event => setPositionForm(value => ({ ...value, notes: event.target.value }))} />
                    <button disabled={saving || !organizationId} className="btn btn-primary">+ Dodaj do obsady</button>
                  </form>

                  <div style={{ display: 'grid', gap: '.6rem', marginTop: '1rem' }}>
                    {positions.map(row => (
                      <button key={row.id} type="button" onClick={() => setSelectedPositionId(row.id)} className="btn" style={{ justifyContent: 'space-between', textAlign: 'left', background: row.id === selectedPositionId ? 'rgba(37, 99, 235,.15)' : 'rgba(0,0,0,.03)', border: row.id === selectedPositionId ? '1px solid var(--primary-color)' : '1px solid transparent' }}>
                        <span><strong>{row.title}</strong><small style={{ display: 'block', opacity: .6 }}>{row.instrument || 'Bez instrumentu'} · {row.fee ? `${row.fee} ${row.currency}` : 'stawka do ustalenia'}</small></span>
                        <span style={{ fontWeight: 800 }}>{row.accepted_count}/{row.quantity}</span>
                      </button>
                    ))}
                    {positions.length === 0 && <p style={{ opacity: .6, fontSize: '.9rem' }}>Brak pozycji w obsadzie.</p>}
                  </div>
                </section>

                <section className="glass" style={cardStyle}>
                  <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>3. Plan dnia</h2>
                  <form onSubmit={createPlanItem} style={{ display: 'grid', gap: '.7rem' }}>
                    <input required style={fieldStyle} placeholder="Np. Próba orkiestry" value={planForm.title} onChange={event => setPlanForm(value => ({ ...value, title: event.target.value }))} />
                    <input required type="datetime-local" style={fieldStyle} value={planForm.startsAt} onChange={event => setPlanForm(value => ({ ...value, startsAt: event.target.value }))} />
                    <input type="datetime-local" style={fieldStyle} value={planForm.endsAt} onChange={event => setPlanForm(value => ({ ...value, endsAt: event.target.value }))} />
                    <input style={fieldStyle} placeholder="Miejsce" value={planForm.location} onChange={event => setPlanForm(value => ({ ...value, location: event.target.value }))} />
                    <textarea style={{ ...fieldStyle, minHeight: '65px' }} placeholder="Uwagi" value={planForm.notes} onChange={event => setPlanForm(value => ({ ...value, notes: event.target.value }))} />
                    <button disabled={!organizationId} className="btn btn-primary">Dodaj punkt planu</button>
                  </form>
                  <ol style={{ margin: '1rem 0 0', paddingLeft: '1.2rem' }}>
                    {dayPlan.map(item => (
                      <li key={item.id} style={{ marginBottom: '.7rem', paddingLeft: '.3rem' }}>
                        <strong>{new Date(item.starts_at).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })} · {item.title}</strong>
                        <small style={{ display: 'block', opacity: .6 }}>{item.location || 'Miejsce do ustalenia'}</small>
                      </li>
                    ))}
                  </ol>
                </section>

                <MaterialsPanel eventId={eventId} positions={positions} />
              </div>

              <div style={{ display: 'grid', gap: '1.5rem' }}>
                <section className="glass" style={cardStyle}>
                  <h2 style={{ fontSize: '1.15rem' }}>2. Znajdź dostępnych wykonawców</h2>
                  <p style={{ opacity: .6, fontSize: '.88rem', margin: '.3rem 0 1rem' }}>Wyniki uwzględniają instrument, miasto, stawkę i zadeklarowaną dostępność w czasie koncertu.</p>
                  <form onSubmit={searchPerformers} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '.7rem' }}>
                    <input style={fieldStyle} placeholder={selectedPosition?.instrument || 'Instrument'} value={searchForm.instrument} onChange={event => setSearchForm(value => ({ ...value, instrument: event.target.value }))} />
                    <input style={fieldStyle} placeholder={selectedOrganization?.city || 'Miasto'} value={searchForm.city} onChange={event => setSearchForm(value => ({ ...value, city: event.target.value }))} />
                    <input min="0" type="number" style={fieldStyle} placeholder="Maks. stawka" value={searchForm.maxRate} onChange={event => setSearchForm(value => ({ ...value, maxRate: event.target.value }))} />
                    <button className="btn btn-primary">Szukaj</button>
                  </form>

                  <div style={{ display: 'grid', gap: '.8rem', marginTop: '1rem' }}>
                    {performers.map(person => (
                      <article key={person.id} style={{ display: 'flex', gap: '1rem', alignItems: 'center', padding: '1rem', border: '1px solid var(--card-border)', borderRadius: '14px' }}>
                        <div style={{ width: 46, height: 46, borderRadius: '50%', background: 'linear-gradient(135deg, var(--primary-color), var(--secondary-color))', color: 'white', display: 'grid', placeItems: 'center', fontWeight: 900 }}>
                          {performerName(person).charAt(0).toUpperCase()}
                        </div>
                        <div style={{ flex: 1 }}>
                          <strong>{performerName(person)}</strong>
                          <div style={{ fontSize: '.82rem', opacity: .65 }}>{person.city || 'Cała Polska'} · {person.instruments.map(item => item.name).join(', ') || 'brak instrumentów'}</div>
                          <div style={{ fontSize: '.82rem', fontWeight: 700, marginTop: '.25rem' }}>{person.min_rate ? `od ${person.min_rate} ${person.currency}` : 'stawka do ustalenia'}</div>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '.4rem' }}>
                          <button type="button" onClick={() => invitePerformer(person)} disabled={!selectedPositionId} className="btn btn-primary">Zaproś</button>
                          <button type="button" onClick={() => inviteToOrganization(person)} disabled={!organizationId || orgInvitingId === person.id} className="btn" style={{ fontSize: '.75rem', padding: '.35rem .6rem' }} title="Wyślij zaproszenie do organizacji (e-mail i powiadomienie w aplikacji)">
                            {orgInvitingId === person.id ? 'Wysyłanie…' : 'Zaproś do organizacji'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>

                <section className="glass" style={cardStyle}>
                  <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Angaże i umowy</h2>
                  <div style={{ display: 'grid', gap: '.7rem' }}>
                    {engagements.map(row => (
                      <article key={row.id} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', borderRadius: '12px', background: 'rgba(0,0,0,.03)' }}>
                        <div style={{ flex: 1 }}>
                          <strong>{row.performer_name || `Wykonawca #${row.id}`}</strong>
                          <div style={{ fontSize: '.82rem', opacity: .65 }}>{row.position_title} · {row.instrument || 'bez instrumentu'} · {row.fee || 0} {row.currency}</div>
                          {row.status === 'sent' && row.response_deadline && <div style={{ fontSize: '.76rem', opacity: .55 }}>Odpowiedź do {formatDateTime(row.response_deadline)} ({relativeDeadline(row.response_deadline)})</div>}
                        </div>
                        <div style={{ display: 'flex', gap: '.4rem', alignItems: 'center' }}>
                          <span style={{ fontSize: '.76rem', fontWeight: 800, textTransform: 'uppercase', color: row.status === 'accepted' ? 'var(--success)' : row.status === 'declined' ? 'var(--error)' : row.status === 'cancelled' ? 'var(--foreground)' : 'var(--primary-color)', opacity: row.status === 'cancelled' ? .5 : 1 }}>{statusLabel(row.status)}</span>
                          {row.status === 'accepted' && (
                            <>
                              <button type="button" onClick={() => showBillingProfile(row)} disabled={billingLoadingId === row.id} className="btn" style={{ fontSize: '.75rem', padding: '.35rem .6rem' }}>
                                {billingLoadingId === row.id ? 'Pobieranie…' : 'Rozliczenie'}
                              </button>
                              <button type="button" onClick={() => openContractDialog(row)} className="btn btn-primary" style={{ fontSize: '.75rem', padding: '.35rem .6rem' }}>Umowa</button>
                            </>
                          )}
                          {(row.status === 'accepted' || row.status === 'sent') && (
                            <button
                              type="button"
                              onClick={() => setWithdrawal(row)}
                              className="btn"
                              style={{ fontSize: '.75rem', padding: '.35rem .65rem', background: 'rgba(239, 68, 68, 0.08)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.25)' }}
                              title="Zdejmij ze składu"
                            >
                              {row.status === 'sent' ? 'Wycofaj' : 'Zdejmij'}
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                    {engagements.length === 0 && <p style={{ opacity: .6 }}>Nie wysłano jeszcze żadnych propozycji.</p>}
                  </div>
                </section>
              </div>
            </div>

        </div>
      )}

      {withdrawal && (() => {
        const row = withdrawal;
        const isBeforeDeadline = (hoursUntil(hotel?.free_cancellation_deadline) ?? -1) >= 0;
        const emailSubject = hotel ? `Zwolnienie pokoju — rezerwacja ${hotel.confirmation_nr || ''} (${selectedEvent?.event_date}) — ${row.performer_name || 'wykonawca'}` : '';
        const emailBody = hotel ? `Szanowni Państwo,\n\nw nawiązaniu do rezerwacji grupowej nr ${hotel.confirmation_nr || '—'} na termin ${selectedEvent ? formatDate(selectedEvent.event_date) : ''}\nprosimy o zwolnienie 1 pokoju dla osoby:\n- ${row.performer_name || 'wykonawca'} (${row.position_title || row.instrument || ''})\n\n${isBeforeDeadline ? `Zgłoszenie przesyłamy przed terminem bezpłatnej rezygnacji (${formatDateTime(hotel.free_cancellation_deadline)}).` : 'Prosimy o aktualizację listy gości.'}\n\nProsimy o potwierdzenie zmiany.\n\nZ poważaniem,\n${selectedOrganization?.name || 'Biuro produkcji'}` : '';
        const mailtoUrl = hotel?.contact_email ? `mailto:${hotel.contact_email}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}` : '';
        return (
          <div role="dialog" aria-modal="true" aria-label="Zdejmij ze składu" onClick={() => setWithdrawal(null)}
            style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(8, 15, 30, .62)', display: 'grid', placeItems: 'center', padding: '1rem' }}>
            <section className="glass" onClick={event => event.stopPropagation()} style={{ ...cardStyle, width: 'min(620px, 100%)', background: 'var(--card-bg)', boxShadow: '0 24px 80px rgba(0,0,0,.3)' }}>
              <div style={{ display: 'flex', alignItems: 'start', gap: '1rem', marginBottom: '1rem' }}>
                <div style={{ flex: 1 }}>
                  <h2 style={{ fontSize: '1.2rem' }}>{row.status === 'sent' ? 'Wycofaj zaproszenie' : 'Zdejmij ze składu'}: {row.performer_name || 'wykonawca'}</h2>
                  <p style={{ opacity: .65, fontSize: '.84rem', marginTop: '.25rem' }}>{row.position_title} · {selectedEvent?.title}</p>
                </div>
                <button type="button" onClick={() => setWithdrawal(null)} className="btn" aria-label="Zamknij">×</button>
              </div>
              {hotel && row.status === 'accepted' && (
                <>
                  <div style={{ padding: '.85rem 1rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '.85rem', background: isBeforeDeadline ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)', border: `1px solid ${isBeforeDeadline ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'}` }}>
                    {isBeforeDeadline
                      ? <>Bezpłatna rezygnacja w <strong>{hotel.hotel_name}</strong> do <strong>{formatDateTime(hotel.free_cancellation_deadline)}</strong> ({relativeDeadline(hotel.free_cancellation_deadline)}). Zwolnienie pokoju teraz oszczędza <strong>{hotel.room_rate_eur} EUR</strong> za noc.</>
                      : <>Termin bezpłatnej rezygnacji w <strong>{hotel.hotel_name}</strong> minął lub nie został ustalony — mail zaktualizuje listę gości.</>}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '.4rem' }}>
                    <span style={{ fontSize: '.75rem', fontWeight: 700, opacity: .7, textTransform: 'uppercase' }}>E-mail do hotelu</span>
                    <button type="button" onClick={() => { navigator.clipboard.writeText(emailBody); showToast('Skopiowano treść e-maila.', 'success'); }} className="btn btn-accent" style={{ fontSize: '.7rem', padding: '.25rem .6rem' }}>Kopiuj</button>
                  </div>
                  <div style={{ padding: '.85rem', borderRadius: '8px', background: 'rgba(0,0,0,0.04)', border: '1px solid var(--card-border)', fontSize: '.8rem', whiteSpace: 'pre-wrap', maxHeight: '170px', overflowY: 'auto', marginBottom: '1rem' }}>{emailBody}</div>
                </>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.75rem', flexWrap: 'wrap', borderTop: '1px solid var(--card-border)', paddingTop: '1rem' }}>
                {mailtoUrl && row.status === 'accepted' ? <a href={mailtoUrl} className="btn btn-accent" style={{ textDecoration: 'none' }}>Otwórz w poczcie</a> : <span />}
                <div style={{ display: 'flex', gap: '.5rem' }}>
                  <button type="button" onClick={() => setWithdrawal(null)} className="btn">Anuluj</button>
                  <button type="button" onClick={() => confirmWithdrawal(row)} className="btn btn-primary" style={{ background: 'var(--error)' }}>Potwierdź</button>
                </div>
              </div>
            </section>
          </div>
        );
      })()}

      {contractDialog && (
        <div role="dialog" aria-modal="true" aria-label="Umowa z wykonawcą" onClick={() => !contractDialog.busy && setContractDialog(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(8, 15, 30, .62)', display: 'grid', placeItems: 'center', padding: '1rem' }}>
          <section className="glass" onClick={event => event.stopPropagation()} style={{ ...cardStyle, width: 'min(720px, 100%)', maxHeight: 'calc(100vh - 2rem)', overflowY: 'auto', background: 'var(--card-bg)', boxShadow: '0 24px 80px rgba(0,0,0,.3)' }}>
            <div style={{ display: 'flex', alignItems: 'start', gap: '1rem', marginBottom: '1rem' }}>
              <div style={{ flex: 1 }}>
                <h2 style={{ fontSize: '1.2rem' }}>Umowa: {contractDialog.engagement.performer_name || 'wykonawca'}</h2>
                <p style={{ opacity: .65, fontSize: '.84rem', marginTop: '.25rem' }}>{contractDialog.engagement.position_title} · {selectedEvent?.title}</p>
              </div>
              <button type="button" onClick={() => setContractDialog(null)} disabled={contractDialog.busy} className="btn" aria-label="Zamknij">×</button>
            </div>

            {!contractDialog.contract ? (
              <>
                <fieldset style={{ border: 'none', padding: 0, margin: 0, display: 'grid', gap: '.5rem' }}>
                  <legend style={{ fontWeight: 700, fontSize: '.88rem', marginBottom: '.5rem' }}>Treść umowy</legend>
                  {contractDialog.templates.map(row => (
                    <label key={row.id} style={{ display: 'flex', gap: '.6rem', alignItems: 'center', padding: '.6rem .8rem', borderRadius: '10px', border: '1px solid var(--card-border)', cursor: 'pointer' }}>
                      <input type="radio" name="contract-template" checked={contractDialog.templateId === row.id} onChange={() => setContractDialog(value => value && { ...value, templateId: row.id, missing: [] })} />
                      <span><strong>{row.name}</strong><small style={{ display: 'block', opacity: .6 }}>wersja {row.version}{row.is_draft_seed ? ' · szkic do weryfikacji prawnej' : ''}</small></span>
                    </label>
                  ))}
                  <label style={{ display: 'flex', gap: '.6rem', alignItems: 'center', padding: '.6rem .8rem', borderRadius: '10px', border: '1px solid var(--card-border)', cursor: 'pointer' }}>
                    <input type="radio" name="contract-template" checked={contractDialog.templateId === null} onChange={() => setContractDialog(value => value && { ...value, templateId: null, missing: [] })} />
                    <span><strong>Standardowa treść</strong><small style={{ display: 'block', opacity: .6 }}>Krótka umowa generowana automatycznie (bez szablonu)</small></span>
                  </label>
                </fieldset>
                {contractDialog.missing.length > 0 && (
                  <div role="alert" style={{ marginTop: '1rem', padding: '.85rem 1rem', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)', fontSize: '.85rem' }}>
                    <strong>Brakuje danych do tej umowy:</strong>
                    <ul style={{ margin: '.4rem 0 0', paddingLeft: '1.2rem' }}>
                      {contractDialog.missing.map(key => <li key={key}>{contractDialog.labels[key] || key}</li>)}
                    </ul>
                    <p style={{ margin: '.5rem 0 0', opacity: .75 }}>Dane organizacji uzupełnisz w „Szablony umów”, dane wykonawcy pochodzą z jego profilu (rozliczeniowe są dostępne po akceptacji angażu i tylko dla ról z dostępem do rozliczeń).</p>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '.5rem', marginTop: '1rem' }}>
                  <button type="button" className="btn" onClick={() => setContractDialog(null)} disabled={contractDialog.busy}>Anuluj</button>
                  <button type="button" className="btn btn-primary" onClick={generateContract} disabled={contractDialog.busy}>{contractDialog.busy ? 'Generowanie…' : 'Wygeneruj umowę'}</button>
                </div>
              </>
            ) : (
              <>
                <p style={{ fontSize: '.82rem', opacity: .7, marginBottom: '.5rem' }}>
                  Szkic umowy nr {contractDialog.contract.id}, wersja {contractDialog.contract.version}
                  {contractDialog.contract.template_version ? ` · szablon w wersji ${contractDialog.contract.template_version}` : ''}. Wykonawca zobaczy dokładnie tę treść.
                </p>
                <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '.85rem', background: 'rgba(0,0,0,.04)', border: '1px solid var(--card-border)', borderRadius: '10px', padding: '1rem', maxHeight: '45vh', overflowY: 'auto' }}>{contractDialog.contract.content}</pre>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem', marginTop: '1rem', flexWrap: 'wrap' }}>
                  <button type="button" className="btn" onClick={() => setContractDialog(value => value && { ...value, contract: null })} disabled={contractDialog.busy}>Zmień szablon</button>
                  <button type="button" className="btn btn-primary" onClick={sendContract} disabled={contractDialog.busy}>{contractDialog.busy ? 'Wysyłanie…' : 'Wyślij do akceptacji'}</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {billingDetails && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Dane rozliczeniowe wykonawcy"
          onClick={() => setBillingDetails(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(8, 15, 30, .62)', display: 'grid', placeItems: 'center', padding: '1rem' }}
        >
          <section className="glass" onClick={event => event.stopPropagation()} style={{ ...cardStyle, width: 'min(560px, 100%)', background: 'var(--card-bg)', boxShadow: '0 24px 80px rgba(0,0,0,.3)' }}>
            <div style={{ display: 'flex', alignItems: 'start', gap: '1rem', marginBottom: '1.25rem' }}>
              <div style={{ flex: 1 }}>
                <div style={{ color: 'var(--primary-color)', fontSize: '.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.08em' }}>Dane poufne · dostęp audytowany</div>
                <h2 style={{ marginTop: '.35rem' }}>{billingDetails.engagement.performer_name || 'Wykonawca'}</h2>
                <p style={{ opacity: .62, fontSize: '.86rem', marginTop: '.25rem' }}>Widoczne wyłącznie dla zaakceptowanego angażu.</p>
              </div>
              <button type="button" onClick={() => setBillingDetails(null)} className="btn" aria-label="Zamknij">×</button>
            </div>
            <dl style={{ display: 'grid', gridTemplateColumns: 'minmax(120px, .7fr) minmax(0, 1.3fr)', gap: '.85rem 1rem', margin: 0 }}>
              <dt style={{ opacity: .6 }}>Forma rozliczenia</dt>
              <dd style={{ margin: 0, fontWeight: 700 }}>{billingDetails.profile.settlement_type === 'business' ? 'Działalność gospodarcza' : 'Osoba fizyczna'}</dd>
              <dt style={{ opacity: .6 }}>Nazwa / imię i nazwisko</dt>
              <dd style={{ margin: 0, fontWeight: 700 }}>{billingDetails.profile.legal_name}</dd>
              <dt style={{ opacity: .6 }}>NIP</dt>
              <dd style={{ margin: 0, fontWeight: 700 }}>{billingDetails.profile.tax_id || '—'}</dd>
              <dt style={{ opacity: .6 }}>Adres rozliczeniowy</dt>
              <dd style={{ margin: 0, fontWeight: 700, whiteSpace: 'pre-wrap' }}>{billingDetails.profile.billing_address}</dd>
              <dt style={{ opacity: .6 }}>IBAN</dt>
              <dd style={{ margin: 0, fontWeight: 700, overflowWrap: 'anywhere' }}>{billingDetails.profile.iban || '—'}</dd>
            </dl>
          </section>
        </div>
      )}
    </main>
  );
}
