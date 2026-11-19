'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useToast } from '@/context/ToastContext';
import { api } from '@/utils/api';
import { formatDate, formatDateTime, formatTime, relativeDeadline } from '@/utils/format';

import InvitationsPanel from './InvitationsPanel';
import MaterialsPanel from './MaterialsPanel';

type Organization = { id: number; name: string; slug: string; status: string; city?: string | null };
type Event = { id: number; title: string; event_date: string; start_time: string; location?: string | null; role: string; organization_id?: number | null };
type Position = { id: number; event_id?: number; title: string; instrument?: string | null; quantity: number; fee?: number | null; currency: string; accepted_count: number; status: string };
type Performer = { id: number; user_id: number; stage_name?: string | null; first_name?: string | null; last_name?: string | null; city?: string | null; min_rate?: number | null; currency: string; instruments: { id: number; name: string; is_primary: boolean }[] };
const MISSING_WINDOW_PAST_DAYS = 14;
const MISSING_WINDOW_FUTURE_DAYS = 90;
const MISSING_BATCH = 6;

type Engagement = { id: number; event_position_id: number; performer_name?: string | null; position_title?: string | null; instrument?: string | null; status: string; fee?: number | null; currency: string; response_deadline?: string | null; employment_type?: string | null };
type DayPlanItem = { id: number; title: string; starts_at: string; ends_at?: string | null; location?: string | null };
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

function InviteButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Zaproś muzyka"
      title="Zaproś muzyka"
      className={active ? 'btn btn-primary' : 'btn'}
      style={{ width: 46, height: 46, padding: 0, borderRadius: 14, display: 'grid', placeItems: 'center' }}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <line x1="19" y1="8" x2="19" y2="14" />
        <line x1="16" y1="11" x2="22" y2="11" />
      </svg>
    </button>
  );
}

function Collapse({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <details id={id} className="glass obsada-collapse" open>
      <summary>{title}</summary>
      <div className="obsada-collapse-body">{children}</div>
    </details>
  );
}

const PERFORMER_CATEGORIES: { label: string; instruments: string[] }[] = [
  { label: 'Smyczki', instruments: ['skrzypce', 'altówka', 'wiolonczela', 'kontrabas', 'harfa'] },
  { label: 'Instrumenty dęte drewniane', instruments: ['flet', 'piccolo', 'obój', 'klarnet', 'fagot', 'saksofon'] },
  { label: 'Instrumenty dęte blaszane', instruments: ['trąbka', 'kornet', 'róg', 'waltornia', 'puzon', 'tuba'] },
  { label: 'Instrumenty klawiszowe', instruments: ['fortepian', 'klawesyn', 'organy', 'celesta'] },
  { label: 'Perkusja', instruments: ['perkusja', 'kotły', 'werbel'] },
  { label: 'Wokal', instruments: ['śpiew', 'sopran', 'alt', 'tenor', 'bas'] },
  { label: 'Edukatorzy muzyczni', instruments: ['edukator muzyczny'] },
];

function performerCategory(person: Performer) {
  const primary = (person.instruments.find(item => item.is_primary) || person.instruments[0])?.name.toLowerCase() || '';
  return PERFORMER_CATEGORIES.find(category => category.instruments.some(name => primary.includes(name)))?.label || 'Inne';
}

function groupPerformers(rows: Performer[]) {
  const order = [...PERFORMER_CATEGORIES.map(category => category.label), 'Inne'];
  const groups = new Map<string, Performer[]>();
  for (const person of rows) {
    const label = performerCategory(person);
    groups.set(label, [...(groups.get(label) || []), person]);
  }
  return order.filter(label => groups.has(label)).map(label => ({ label, people: groups.get(label)! }));
}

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
  const [positionsEventId, setPositionsEventId] = useState<number | null>(null);
  const scrollToSearchRef = useRef(false);
  const [scrollRequest, setScrollRequest] = useState(0);
  const autoSelectedEventRef = useRef<number | null>(null);
  const requestedEventRef = useRef<number | null>(null);
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [dayPlan, setDayPlan] = useState<DayPlanItem[]>([]);
  const [performers, setPerformers] = useState<Performer[]>([]);
  const [selectedPositionId, setSelectedPositionId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [billingDetails, setBillingDetails] = useState<{ engagement: Engagement; profile: BillingProfile } | null>(null);
  const [billingLoadingId, setBillingLoadingId] = useState<number | null>(null);
  const [view, setView] = useState<'obsada' | 'koncerty' | 'zaproszenia'>('obsada');
  const selectedCardRef = useRef<HTMLButtonElement>(null);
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

  const [withdrawal, setWithdrawal] = useState<Engagement | null>(null);

  const [organizationForm, setOrganizationForm] = useState({ name: '', slug: '', city: '' });
  const [positionForm, setPositionForm] = useState({ title: '', instrument: '', quantity: '1', fee: '', notes: '' });
  const [positionFormOpen, setPositionFormOpen] = useState(false);
  const [searchForm, setSearchForm] = useState({ instrument: '', city: '', maxRate: '' });
  const [planForm, setPlanForm] = useState({ title: '', startsAt: '', endsAt: '', location: '', notes: '' });

  const selectedEvent = useMemo(() => events.find(row => row.id === eventId) || null, [events, eventId]);
  const selectedOrganization = useMemo(() => organizations.find(row => row.id === organizationId) || null, [organizations, organizationId]);
  const selectedPosition = useMemo(() => positions.find(row => row.id === selectedPositionId) || null, [positions, selectedPositionId]);
  const missingMusicians = positions.some(row => row.accepted_count < row.quantity);
  const [missingByEvent, setMissingByEvent] = useState<Record<number, boolean>>({});

  // Kropka braków tylko dla okna wokół dzisiaj i po kilka zapytań naraz, dopóki nie ma zbiorczego endpointu.
  const checkMissing = useCallback(async (concerts: Event[], today: string) => {
    const from = new Date(Date.now() - MISSING_WINDOW_PAST_DAYS * 86400000).toISOString().slice(0, 10);
    const to = new Date(Date.now() + MISSING_WINDOW_FUTURE_DAYS * 86400000).toISOString().slice(0, 10);
    const inWindow = concerts.filter(row => row.event_date >= from && row.event_date <= to)
      .sort((a, b) => Number(a.event_date < today) - Number(b.event_date < today));
    for (let index = 0; index < inWindow.length; index += MISSING_BATCH) {
      const entries = await Promise.all(inWindow.slice(index, index + MISSING_BATCH).map(async row => {
        const rows: Position[] = await api.workforce.positions.list(row.id).catch(() => []);
        return [row.id, rows.some(item => item.accepted_count < item.quantity)] as const;
      }));
      setMissingByEvent(current => ({ ...current, ...Object.fromEntries(entries) }));
    }
  }, []);

  const loadBase = useCallback(async () => {
    try {
      setLoading(true);
      const [organizationRows, eventRows] = await Promise.all([
        api.workforce.organizations.list(),
        api.calendar.list(),
      ]);
      const concerts: Event[] = eventRows
        .filter((row: Event) => row.role !== 'rehearsal')
        .sort((a: Event, b: Event) => `${a.event_date}${a.start_time}`.localeCompare(`${b.event_date}${b.start_time}`));
      const params = new URLSearchParams(window.location.search);
      const requested = Number(params.get('eventId')) || null;
      if (params.get('tab') === 'invitations') setView('zaproszenia');
      const today = new Date().toISOString().slice(0, 10);
      const upcoming = concerts.find(row => row.event_date >= today);
      const nearestPast = [...concerts].reverse().find(row => row.event_date < today);
      const initial = concerts.find(row => row.id === requested) || upcoming || nearestPast || null;
      setOrganizations(organizationRows);
      setEvents(concerts);
      checkMissing(concerts, today);
      setOrganizationId(current => current || initial?.organization_id || organizationRows[0]?.id || null);
      setEventId(current => current || initial?.id || null);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się wczytać modułu produkcji.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, checkMissing]);

  const loadEventWorkspace = useCallback(async (id: number) => {
    requestedEventRef.current = id;
    try {
      setBillingDetails(null);
      const [positionRows, engagementRows, planRows] = await Promise.all([
        api.workforce.positions.list(id),
        api.workforce.engagements.listForEvent(id),
        api.workforce.dayPlan.list(id),
      ]);
      if (requestedEventRef.current !== id) return;
      setPositions(positionRows);
      setPositionsEventId(id);
      setMissingByEvent(current => ({ ...current, [id]: positionRows.some((row: Position) => row.accepted_count < row.quantity) }));
      setEngagements(engagementRows);
      setDayPlan(planRows);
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
      setPositionsEventId(null);
      setEngagements([]);
      setDayPlan([]);
    }
  }, [eventId, loadEventWorkspace]);

  useEffect(() => {
    selectedCardRef.current?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [eventId, loading]);

  const missingInstruments = useMemo(
    () => Array.from(new Set(positions.filter(row => row.accepted_count < row.quantity).map(row => row.instrument || row.title))),
    [positions],
  );

  const performerQuery = useCallback((instrument?: string | null) => {
    const start = selectedEvent ? new Date(`${selectedEvent.event_date}T${selectedEvent.start_time}`).toISOString() : undefined;
    return {
      instrument: instrument || undefined,
      city: searchForm.city || selectedOrganization?.city || undefined,
      max_rate: searchForm.maxRate ? Number(searchForm.maxRate) : undefined,
      available_from: start,
      available_to: start ? new Date(new Date(start).getTime() + 4 * 60 * 60 * 1000).toISOString() : undefined,
    };
  }, [selectedEvent, selectedOrganization, searchForm.city, searchForm.maxRate]);

  const performerQueryRef = useRef(performerQuery);
  useEffect(() => { performerQueryRef.current = performerQuery; }, [performerQuery]);

  useEffect(() => {
    if (!selectedEvent || positionsEventId !== selectedEvent.id) return;
    let cancelled = false;
    const missing = positions.filter(row => row.accepted_count < row.quantity);
    const eventIdForSearch = selectedEvent.id;
    const firstLoadOfEvent = autoSelectedEventRef.current !== eventIdForSearch;
    Promise.all(missingInstruments.map(instrument => api.workforce.performers
      .search(performerQueryRef.current(instrument))
      .catch(() => [] as Performer[])))
      .then(lists => {
        if (cancelled) return;
        autoSelectedEventRef.current = eventIdForSearch;
        if (firstLoadOfEvent && missing.length > 0) {
          setSelectedPositionId(current => missing.some(row => row.id === current) ? current : missing[0].id);
        }
        const unique = new Map<number, Performer>();
        lists.flat().forEach((person: Performer) => unique.set(person.id, person));
        setPerformers(Array.from(unique.values()));
      });
    return () => { cancelled = true; };
  }, [positions, positionsEventId, selectedEvent, missingInstruments]);

  useEffect(() => {
    if (!scrollToSearchRef.current || view !== 'obsada') return;
    scrollToSearchRef.current = false;
    const section = document.getElementById('obsada-wykonawcy') as HTMLDetailsElement | null;
    if (section) {
      section.open = true;
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [view, selectedPositionId, scrollRequest]);

  const openConcert = (id: number) => {
    const row = events.find(item => item.id === id);
    setEventId(id);
    if (row?.organization_id) setOrganizationId(row.organization_id);
    if (id !== eventId) setView(current => current === 'zaproszenia' ? 'obsada' : current);
  };

  const confirmWithdrawal = async (row: Engagement) => {
    try {
      await api.workforce.engagements.cancel(row.id);
      showToast('Zdjęto osobę ze składu.', 'success');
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
      setPositionFormOpen(false);
      showToast('Dodano pozycję do obsady.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się dodać pozycji.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const searchPerformers = async (event?: FormEvent, instrument?: string | null) => {
    event?.preventDefault();
    try {
      const rows = await api.workforce.performers.search(performerQuery(instrument || searchForm.instrument || selectedPosition?.instrument));
      setPerformers(rows);
      if (rows.length === 0) showToast('Brak wykonawców spełniających wszystkie filtry.', 'info');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Wyszukiwanie nie powiodło się.', 'error');
    }
  };

  const inviteForMissing = () => {
    const missing = positions.find(row => row.accepted_count < row.quantity);
    if (!missing) return;
    setView('obsada');
    setSelectedPositionId(missing.id);
    scrollToSearchRef.current = true;
    setScrollRequest(value => value + 1);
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
      <style>{`
        .obsada-collapse { border-radius: 16px; padding: 0.15rem 1.2rem 0.2rem; }
        .obsada-collapse summary { cursor: pointer; font-weight: 800; font-size: 1.05rem; padding: 0.95rem 0; list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
        .obsada-collapse summary::-webkit-details-marker { display: none; }
        .obsada-collapse summary::after { content: "▾"; opacity: .45; }
        .obsada-collapse:not([open]) summary::after { content: "▸"; }
        .obsada-collapse-body { padding-bottom: 1rem; }
        .obsada-carousel { display: flex; gap: .75rem; overflow-x: auto; scroll-snap-type: x mandatory; padding: .15rem .15rem .85rem; margin-bottom: .35rem; }
        .obsada-carousel-item { flex: 0 0 230px; scroll-snap-align: start; display: flex; flex-direction: column; gap: .45rem; }
        .obsada-card { text-align: left; border-radius: 16px; border: 1px solid var(--card-border); background: var(--glass-bg); padding: .9rem 1rem; cursor: pointer; color: inherit; display: grid; gap: .15rem; min-height: 118px; }
        .obsada-card[aria-pressed="true"] { border-color: var(--primary-color); box-shadow: 0 0 0 2px rgba(37, 99, 235, .25); }
        .obsada-card { position: relative; }
        .obsada-missing-dot { position: absolute; top: .7rem; right: .7rem; width: 10px; height: 10px; border-radius: 50%; background: var(--error); box-shadow: 0 0 0 3px rgba(239, 68, 68, .18); }
      `}</style>
      <header className="page-header" style={{ position: 'relative', marginBottom: '1.25rem', paddingRight: '3.4rem' }}>
        <div>
          <h1 style={{ fontWeight: 800 }}>Obsada i <span style={{ color: 'var(--primary-color)' }}>angaże</span></h1>
          <p style={{ opacity: 0.65 }}>Najbliższy koncert jest otwarty. Próby zostają w harmonogramie trasy.</p>
        </div>
        <div style={{ position: 'absolute', top: 0, right: 0 }}>
          <InviteButton active={view === 'zaproszenia'} onClick={() => setView('zaproszenia')} />
        </div>
      </header>

      <div className="obsada-carousel" role="listbox" aria-label="Koncerty">
        {events.map(row => (
          <div key={row.id} className="obsada-carousel-item">
            <button
              type="button"
              role="option"
              aria-selected={row.id === eventId}
              ref={row.id === eventId ? selectedCardRef : undefined}
              className="obsada-card"
              onClick={() => openConcert(row.id)}
            >
              {missingByEvent[row.id] && <span className="obsada-missing-dot" role="img" aria-label="Brakuje obsady" title="Brakuje obsady" />}
              <strong>{formatDate(row.event_date, true)}</strong>
              <span style={{ fontSize: '.82rem', opacity: .7 }}>{formatTime(row.start_time)}{row.role === 'education' ? ' · edukacja' : ''}</span>
              <span style={{ fontWeight: 700 }}>{row.title}</span>
              <span style={{ fontSize: '.78rem', opacity: .6 }}>{row.location || 'Miejsce do ustalenia'}</span>
            </button>
            {row.id === eventId && missingMusicians && (
              <button type="button" onClick={inviteForMissing} className="btn btn-primary">
                Zaproszenia
              </button>
            )}
          </div>
        ))}
      </div>
      {events.length === 0 && (
        <p style={{ opacity: .65, margin: '0 0 1rem' }}>Brak koncertów. Próby nie wchodzą do tej karuzeli.</p>
      )}

      <div role="tablist" aria-label="Widok koncertu" style={{ display: 'flex', gap: '.5rem', margin: '.25rem 0 1rem' }}>
        {([['obsada', 'Obsada'], ['koncerty', 'Koncerty']] as const).map(([value, label]) => (
          <button key={value} type="button" role="tab" aria-selected={view === value} onClick={() => setView(value)} className={view === value ? 'btn btn-primary' : 'btn'}>
            {label}
          </button>
        ))}
      </div>

      {organizations.length === 0 && (
        <form onSubmit={createOrganization} className="glass" style={{ ...cardStyle, marginBottom: '1rem', display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '.75rem' }}>
          <input required style={fieldStyle} placeholder="Nazwa organizacji" value={organizationForm.name} onChange={event => setOrganizationForm(value => ({ ...value, name: event.target.value, slug: event.target.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') }))} />
          <input required style={fieldStyle} placeholder="slug" value={organizationForm.slug} onChange={event => setOrganizationForm(value => ({ ...value, slug: event.target.value }))} />
          <input style={fieldStyle} placeholder="Miasto" value={organizationForm.city} onChange={event => setOrganizationForm(value => ({ ...value, city: event.target.value }))} />
          <button disabled={saving} className="btn btn-primary">Utwórz</button>
        </form>
      )}

      {view === 'zaproszenia' ? (
        <InvitationsPanel organizationId={organizationId} refreshKey={invitationsVersion} />
      ) : !eventId ? (
        <section className="glass" style={{ ...cardStyle, textAlign: 'center', padding: '3rem' }}>
          <h2>Najpierw dodaj koncert w harmonogramie trasy</h2>
          <p style={{ opacity: .65, marginTop: '.5rem' }}>Karuzela pokazuje koncerty i wystąpienia. Prób tu nie ma.</p>
        </section>
      ) : view === 'koncerty' ? (
        <div key={eventId} style={{ display: 'grid', gap: '1rem' }}>
          <Collapse title="Koncert">
            <p style={{ margin: 0 }}>
              <strong>{selectedEvent?.title}</strong>
              <span style={{ display: 'block', opacity: .65, marginTop: '.3rem' }}>
                {selectedEvent ? `${formatDate(selectedEvent.event_date, true)}, ${formatTime(selectedEvent.start_time)}` : ''} · {selectedEvent?.location || 'Miejsce do ustalenia'}
              </span>
            </p>
          </Collapse>
          <Collapse title="Plan dnia">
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
          </Collapse>
          <Collapse title="Nuty i materiały">
            <MaterialsPanel eventId={eventId} positions={positions} />
          </Collapse>
        </div>
      ) : (
        <div key={eventId} style={{ display: 'grid', gap: '1rem' }}>
          <Collapse title="Zapotrzebowanie">
                  <div style={{ display: 'grid', gap: '.6rem' }}>
                    {positions.map(row => {
                      const open = row.id === selectedPositionId;
                      const players = engagements.filter(item => item.event_position_id === row.id && item.status !== 'cancelled');
                      const free = Math.max(0, row.quantity - row.accepted_count);
                      return (
                        <div key={row.id} style={{ display: 'grid', gap: '.35rem' }}>
                          <button type="button" onClick={() => setSelectedPositionId(open ? null : row.id)} aria-expanded={open} className="btn" style={{ justifyContent: 'space-between', textAlign: 'left', background: open ? 'rgba(37, 99, 235,.15)' : 'rgba(0,0,0,.03)', border: open ? '1px solid var(--primary-color)' : '1px solid transparent' }}>
                            <span><strong>{row.title}</strong><small style={{ display: 'block', opacity: .6 }}>{row.instrument || 'Bez instrumentu'} · {row.fee ? `${row.fee} ${row.currency}` : 'stawka do ustalenia'}</small></span>
                            <span style={{ fontWeight: 800, color: free > 0 ? 'var(--error)' : undefined }}>{row.accepted_count}/{row.quantity}</span>
                          </button>
                          {open && (
                            <ul aria-label={`Kto gra: ${row.title}`} style={{ listStyle: 'none', margin: 0, padding: '.25rem .9rem .5rem', display: 'grid', gap: '.35rem' }}>
                              {players.map(item => (
                                <li key={item.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', fontSize: '.86rem' }}>
                                  <span>{item.performer_name || `Wykonawca #${item.id}`}</span>
                                  <span style={{ fontSize: '.74rem', fontWeight: 800, textTransform: 'uppercase', color: item.status === 'accepted' ? 'var(--success)' : item.status === 'declined' ? 'var(--error)' : 'var(--primary-color)' }}>{statusLabel(item.status)}</span>
                                </li>
                              ))}
                              {free > 0 && (
                                <li style={{ fontSize: '.86rem', color: 'var(--error)' }}>
                                  {free === 1 ? 'Wolne 1 miejsce' : `Wolne miejsca: ${free}`}
                                </li>
                              )}
                              {players.length === 0 && free === 0 && <li style={{ fontSize: '.86rem', opacity: .6 }}>Nikt nie jest przypisany.</li>}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                    {positions.length === 0 && <p style={{ opacity: .6, fontSize: '.9rem' }}>Brak pozycji w obsadzie.</p>}
                  </div>

                  {positionFormOpen && (
                  <form onSubmit={createPosition} style={{ display: 'grid', gap: '.75rem', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--card-border)' }}>
                    <input required autoFocus style={fieldStyle} placeholder="Nazwa pozycji, np. I skrzypce tutti" value={positionForm.title} onChange={event => setPositionForm(value => ({ ...value, title: event.target.value }))} />
                    <input style={fieldStyle} placeholder="Instrument / specjalizacja" value={positionForm.instrument} onChange={event => setPositionForm(value => ({ ...value, instrument: event.target.value }))} />
                    <div className="grid-stack">
                      <input required min="1" type="number" style={fieldStyle} placeholder="Liczba osób" value={positionForm.quantity} onChange={event => setPositionForm(value => ({ ...value, quantity: event.target.value }))} />
                      <input min="0" step="0.01" type="number" style={fieldStyle} placeholder="Stawka PLN" value={positionForm.fee} onChange={event => setPositionForm(value => ({ ...value, fee: event.target.value }))} />
                    </div>
                    <textarea style={{ ...fieldStyle, minHeight: '80px', resize: 'vertical' }} placeholder="Uwagi do angażu" value={positionForm.notes} onChange={event => setPositionForm(value => ({ ...value, notes: event.target.value }))} />
                    <div style={{ display: 'flex', gap: '.5rem' }}>
                      <button type="button" onClick={() => setPositionFormOpen(false)} className="btn" style={{ flex: '0 0 auto' }}>Anuluj</button>
                      <button disabled={saving || !organizationId} className="btn btn-primary" style={{ flex: 1 }}>Zapisz pozycję</button>
                    </div>
                  </form>
                  )}

                  {!positionFormOpen && (
                    <button type="button" onClick={() => setPositionFormOpen(true)} disabled={!organizationId} className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }} aria-expanded={false}>
                      + Dodaj do obsady
                    </button>
                  )}
          </Collapse>
          <Collapse id="obsada-wykonawcy" title="Szukaj artystów">
                  <p style={{ opacity: .6, fontSize: '.88rem', margin: '.3rem 0 1rem' }}>
                    {missingInstruments.length > 0
                      ? `Brakuje: ${missingInstruments.join(', ')}. Pokazujemy dostępne osoby na te miejsca.`
                      : 'Skład jest pełny. Wyszukaj ręcznie po instrumencie, mieście albo stawce.'}
                  </p>
                  <form onSubmit={searchPerformers} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '.7rem' }}>
                    <input style={fieldStyle} placeholder={selectedPosition?.instrument || 'Instrument'} value={searchForm.instrument} onChange={event => setSearchForm(value => ({ ...value, instrument: event.target.value }))} />
                    <input style={fieldStyle} placeholder={selectedOrganization?.city || 'Miasto'} value={searchForm.city} onChange={event => setSearchForm(value => ({ ...value, city: event.target.value }))} />
                    <input min="0" type="number" style={fieldStyle} placeholder="Maks. stawka" value={searchForm.maxRate} onChange={event => setSearchForm(value => ({ ...value, maxRate: event.target.value }))} />
                    <button className="btn btn-primary">Szukaj</button>
                  </form>

                  <div style={{ display: 'grid', gap: '1.1rem', marginTop: '1rem' }}>
                    {groupPerformers(performers).map(group => (
                    <section key={group.label} aria-label={group.label} style={{ display: 'grid', gap: '.6rem' }}>
                      <h3 style={{ fontSize: '.78rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.08em', opacity: .6, margin: 0 }}>
                        {group.label} · {group.people.length}
                      </h3>
                    {group.people.map(person => (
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
                    </section>
                    ))}
                  </div>
          </Collapse>
          <Collapse title="Angaże i umowy">
                  <div style={{ display: 'grid', gap: '.7rem' }}>
                    {engagements.map(row => {
                      const staff = row.employment_type === 'employment';
                      return (
                      <article key={row.id} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', borderRadius: '12px', background: 'rgba(0,0,0,.03)' }}>
                        <div style={{ flex: 1 }}>
                          <strong>{row.performer_name || `Wykonawca #${row.id}`}</strong>
                          <div style={{ fontSize: '.82rem', opacity: .65 }}>{row.position_title} · {row.instrument || 'bez instrumentu'} · {staff ? 'etat' : `${row.fee || 0} ${row.currency}`}</div>
                          {row.status === 'sent' && row.response_deadline && <div style={{ fontSize: '.76rem', opacity: .55 }}>Odpowiedź do {formatDateTime(row.response_deadline)} ({relativeDeadline(row.response_deadline)})</div>}
                        </div>
                        <div style={{ display: 'flex', gap: '.4rem', alignItems: 'center' }}>
                          {!(staff && row.status === 'accepted') && <span style={{ fontSize: '.76rem', fontWeight: 800, textTransform: 'uppercase', color: row.status === 'accepted' ? 'var(--success)' : row.status === 'declined' ? 'var(--error)' : row.status === 'cancelled' ? 'var(--foreground)' : 'var(--primary-color)', opacity: row.status === 'cancelled' ? .5 : 1 }}>{statusLabel(row.status)}</span>}
                          {row.status === 'accepted' && !staff && (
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
                      );
                    })}
                    {engagements.length === 0 && <p style={{ opacity: .6 }}>Nie wysłano jeszcze żadnych propozycji.</p>}
                  </div>
          </Collapse>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
        <InviteButton active={view === 'zaproszenia'} onClick={() => setView('zaproszenia')} />
      </div>

      {withdrawal && (
        <div role="dialog" aria-modal="true" aria-label="Zdejmij ze składu" onClick={() => setWithdrawal(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(8, 15, 30, .62)', display: 'grid', placeItems: 'center', padding: '1rem' }}>
          <section className="glass" onClick={event => event.stopPropagation()} style={{ ...cardStyle, width: 'min(520px, 100%)', background: 'var(--card-bg)', boxShadow: '0 24px 80px rgba(0,0,0,.3)' }}>
            <div style={{ display: 'flex', alignItems: 'start', gap: '1rem', marginBottom: '1rem' }}>
              <div style={{ flex: 1 }}>
                <h2 style={{ fontSize: '1.2rem' }}>{withdrawal.status === 'sent' ? 'Wycofaj zaproszenie' : 'Zdejmij ze składu'}: {withdrawal.performer_name || 'wykonawca'}</h2>
                <p style={{ opacity: .65, fontSize: '.84rem', marginTop: '.25rem' }}>{withdrawal.position_title} · {selectedEvent?.title}</p>
              </div>
              <button type="button" onClick={() => setWithdrawal(null)} className="btn" aria-label="Zamknij">×</button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '.5rem' }}>
              <button type="button" onClick={() => setWithdrawal(null)} className="btn">Anuluj</button>
              <button type="button" onClick={() => confirmWithdrawal(withdrawal)} className="btn btn-primary" style={{ background: 'var(--error)' }}>Potwierdź</button>
            </div>
          </section>
        </div>
      )}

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
