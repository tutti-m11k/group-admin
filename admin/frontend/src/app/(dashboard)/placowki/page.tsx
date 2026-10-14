'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { api, auth } from '@/utils/api';
import FacilityModal from './FacilityModal';
import MailingModal from './MailingModal';
import NotesModal from './NotesModal';
import ConfirmModal from '@/components/ui/ConfirmModal';
import EventModal from '@/components/calendar/EventModal';
import CustomSelect from '@/components/ui/CustomSelect';
import Pagination from '@/components/ui/Pagination';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage, type CalendarEventInput, type EventTemplate } from '@/types/calendar';
import FacilityDetailsDrawer, { type FacilityDetails } from './FacilityDetailsDrawer';

const PAGE_SIZE = 15;

const FUNNEL_COLORS: Record<string, { bg: string; color: string; label: string }> = {
  green: { bg: 'rgba(76, 175, 80, 0.15)', color: '#2e7d32', label: '🟢 Aktywna' },
  yellow: { bg: 'rgba(255, 193, 7, 0.2)', color: '#f57f17', label: '🟡 Potwierdzić' },
  red: { bg: 'rgba(244, 67, 54, 0.15)', color: '#c62828', label: '🔴 Spadło' },
  black: { bg: 'rgba(33, 33, 33, 0.15)', color: '#212121', label: '⚫ Nigdy' },
};

export default function FacilitiesPage() {
  const router = useRouter();
  const [facilities, setFacilities] = useState<FacilityDetails[]>([]);
  const [eventTemplates, setEventTemplates] = useState<EventTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSuperadmin, setIsSuperadmin] = useState(true);
  const { showToast } = useToast();
  
  // Modals state
  const [isFacilityModalOpen, setIsFacilityModalOpen] = useState(false);
  const [isMailingModalOpen, setIsMailingModalOpen] = useState(false);
  const [isNotesModalOpen, setIsNotesModalOpen] = useState(false);
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  
  const [editingFacility, setEditingFacility] = useState<FacilityDetails | null>(null);
  const [notesFacility, setNotesFacility] = useState<FacilityDetails | null>(null);
  const [eventFacilityCode, setEventFacilityCode] = useState<string>('');
  const [mailingTarget, setMailingTarget] = useState<FacilityDetails | 'all' | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [selectedFacility, setSelectedFacility] = useState<FacilityDetails | null>(null);

  // Filters state
  const [search, setSearch] = useState('');
  const [filterCity, setFilterCity] = useState('');
  const [filterRegion, setFilterRegion] = useState('');
  const [filterFunnel, setFilterFunnel] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [page, setPage] = useState(1);

  const loadFacilities = async () => {
    setLoading(true);
    try {
      const [data, me, templates] = await Promise.all([
        api.facilities.list(),
        auth.getMe().catch(() => null),
        api.eventTemplates.list().catch(() => []),
      ]);
      setFacilities(data);
      setEventTemplates(templates);
      if (me) {
        setIsSuperadmin(me.role === 'superadmin' || me.city === null);
      }
    } catch (err: unknown) {
      showToast(getErrorMessage(err, 'Błąd ładowania sal'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Dane strony są pobierane po pierwszym renderze klienta.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadFacilities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cities = useMemo(() => {
    const unique = Array.from(new Set(facilities.map(f => f.city).filter((value): value is string => Boolean(value))));
    return unique.sort();
  }, [facilities]);

  const regions = useMemo(() => {
    const unique = Array.from(new Set(facilities.map(f => f.region).filter((value): value is string => Boolean(value))));
    return unique.sort();
  }, [facilities]);

  const filteredFacilities = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase('pl');
    return facilities.filter(f => {
      const searchable = [f.name, f.code, f.email, f.coordinator_name, f.city, f.region]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('pl');
      const matchesSearch = !normalizedSearch || searchable.includes(normalizedSearch);
      const matchesCity = !filterCity || f.city === filterCity;
      const matchesRegion = !filterRegion || f.region === filterRegion;
      const matchesFunnel = !filterFunnel || f.funnel_status === filterFunnel;
      return matchesSearch && matchesCity && matchesRegion && matchesFunnel;
    });
  }, [facilities, search, filterCity, filterRegion, filterFunnel]);

  const totalPages = Math.max(1, Math.ceil(filteredFacilities.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedFacilities = filteredFacilities.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const activeFilterCount = [filterCity, filterRegion, filterFunnel].filter(Boolean).length;

  const clearFilters = () => {
    setSearch('');
    setFilterCity('');
    setFilterRegion('');
    setFilterFunnel('');
    setPage(1);
  };

  const handleSaveFacility = async (data: Record<string, unknown>) => {
    if (editingFacility) {
      await api.facilities.update(editingFacility.id, data);
      showToast('Zaktualizowano dane sali.', 'success');
    } else {
      await api.facilities.add(data);
      showToast('Dodano nową salę.', 'success');
    }
    loadFacilities();
  };

  const handleDeleteFacility = async () => {
    if (deletingId) {
      await api.facilities.delete(deletingId);
      showToast('Sala została usunięta.', 'success');
      setSelectedFacility(null);
      setDeletingId(null);
      loadFacilities();
    }
  };

  const handleSendMail = async (subject: string, message: string, attachments?: File[]) => {
    if (mailingTarget === 'all') {
      await api.facilities.sendMailToAll({ subject, message, attachments });
    } else if (mailingTarget) {
      await api.facilities.sendMail(mailingTarget.id, { subject, message, attachments });
    }
    showToast('Wiadomość została zakolejkowana do wysyłki.', 'success');
  };

  const handleSaveEvent = async (data: CalendarEventInput, keepOpen: boolean) => {
    try {
      await api.calendar.add(data);
      showToast('Dodano wydarzenie w tej sali.', 'success');
      if (!keepOpen) setIsEventModalOpen(false);
      return true;
    } catch (err: unknown) {
      showToast(getErrorMessage(err, 'Błąd dodawania wydarzenia'), 'error');
      return false;
    }
  };

  if (loading && facilities.length === 0) {
    return (
      <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <p>Ładowanie sal…</p>
      </div>
    );
  }

  return (
    <main className="container">
      <header className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div>
          <h1 style={{ fontWeight: 800 }}>Karty Sal i <span style={{ color: 'var(--primary-color)' }}>Obiektów Koncertowych</span></h1>
          <p style={{ opacity: .65, marginTop: '.25rem' }}>Baza sal, doki rozładunkowe, wejścia techniczne, godziny curfew i bezpośrednie kontakty do techników.</p>
        </div>
        <div className="btn-group">
          <button 
            className="btn glass" 
            onClick={() => { setMailingTarget('all'); setIsMailingModalOpen(true); }}
          >
            Powiadomienie do Sal
          </button>
          <button 
            className="btn btn-primary"
            onClick={() => { setEditingFacility(null); setIsFacilityModalOpen(true); }}
          >
            + Dodaj Salę / Obiekt
          </button>
        </div>
      </header>

      {/* FILTRY */}
      <section className="glass shadow-premium" style={{ padding: '0.9rem', marginBottom: '1rem', background: 'rgba(255,255,255,0.95)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <div className="field" style={{ flex: '1 1 320px', marginBottom: 0 }}>
            <input
              type="search"
              value={search}
              onChange={event => { setSearch(event.target.value); setPage(1); }}
              placeholder="Szukaj nazwy sali, kodu, e-maila, miasta lub technika…"
              aria-label="Szukaj sali"
            />
          </div>
          <button type="button" className="btn glass" onClick={() => setShowAdvancedFilters(value => !value)}>
            Filtry {activeFilterCount > 0 && `(${activeFilterCount})`} {showAdvancedFilters ? '↑' : '↓'}
          </button>
          {(search || activeFilterCount > 0) && (
            <button type="button" className="btn" onClick={clearFilters} style={{ background: 'rgba(0,0,0,0.04)' }}>
              Wyczyść
            </button>
          )}
          <span style={{ fontSize: '0.8rem', fontWeight: 650, opacity: 0.55, marginLeft: 'auto' }}>
            {filteredFacilities.length} sal koncertowych
          </span>
        </div>

        {showAdvancedFilters && (
          <div className="stack-mobile" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(180px, 1fr))', gap: '0.75rem', marginTop: '0.8rem', paddingTop: '0.8rem', borderTop: '1px solid rgba(0,0,0,0.06)' }}>
            <CustomSelect
              label="Miasto"
              options={cities.map(c => ({ id: c, label: c }))}
              value={filterCity}
              onChange={val => { setFilterCity(val as string); setPage(1); }}
              placeholder="Wszystkie miasta"
            />
            <CustomSelect
              label="Rejon"
              options={regions.map(r => ({ id: r, label: r }))}
              value={filterRegion}
              onChange={val => { setFilterRegion(val as string); setPage(1); }}
              placeholder="Wszystkie rejony"
            />
            <CustomSelect
              label="Status Sali"
              options={[
                { id: 'green', label: '🟢 Zweryfikowana' },
                { id: 'yellow', label: '🟡 Do uzupełnienia' },
                { id: 'red', label: '🔴 Wstrzymana' },
                { id: 'black', label: '⚫ Niedostępna' },
              ]}
              value={filterFunnel}
              onChange={val => { setFilterFunnel(val as string); setPage(1); }}
              placeholder="Wszystkie statusy"
            />
          </div>
        )}
      </section>

      {/* TABELA */}
      <section className="table-container">
        <table className="responsive-table" style={{ 
          width: '100%', 
          borderCollapse: 'separate', 
          borderSpacing: 0, 
          textAlign: 'left', 
          tableLayout: 'fixed'
        }}>
          <thead>
            <tr style={{ background: 'rgba(0,0,0,0.03)', borderBottom: '1px solid var(--card-border)' }}>
              <th style={{ padding: '1.25rem 0.5rem 1.25rem 1.25rem', fontWeight: 700, opacity: 0.8, width: '28%' }}>Sala Koncertowa / Obiekt</th>
              <th style={{ padding: '1.25rem 0.5rem', fontWeight: 700, opacity: 0.8, width: '10%' }}>Kod</th>
              <th style={{ padding: '1.25rem 0.5rem', fontWeight: 700, opacity: 0.8, width: '14%' }}>Miasto</th>
              <th style={{ padding: '1.25rem 0.5rem', fontWeight: 700, opacity: 0.8, width: '18%' }}>Kierownik techniczny / Technik</th>
              <th style={{ padding: '1.25rem 0.5rem', fontWeight: 700, opacity: 0.8, width: '14%' }}>Status Sali</th>
              <th style={{ padding: '1.25rem 1.25rem 1.25rem 0.5rem', fontWeight: 700, opacity: 0.8, textAlign: 'right', width: '16%' }}>Karta Sali</th>
            </tr>
          </thead>
          <tbody>
            {pagedFacilities.map((f) => {
              const funnel = FUNNEL_COLORS[f.funnel_status || 'green'] || FUNNEL_COLORS.green;
              return (
                <tr key={f.id} className="table-row-hover" style={{ transition: 'background 0.2s', cursor: 'pointer' }} onClick={() => setSelectedFacility(f)}>
                  <td data-label="Sala" style={{ padding: '1.25rem 0.5rem 1.25rem 1.25rem', fontWeight: 600, wordWrap: 'break-word', lineHeight: '1.4', borderBottom: '1px solid rgba(0,0,0,0.06)' }}>
                    <div>{f.name}</div>
                    <div style={{ fontSize: '0.8rem', opacity: 0.5, fontWeight: 400 }}>{f.email || 'Brak e-maila'} · {f.address || 'Adres do uzupełnienia'}</div>
                  </td>
                  <td data-label="Kod Sali" style={{ padding: '1.25rem 0.5rem', borderBottom: '1px solid rgba(0,0,0,0.06)' }}>
                    <code style={{ 
                      background: 'rgba(37,99,235,0.08)', 
                      color: 'var(--primary-color)', 
                      padding: '0.3rem 0.5rem', 
                      borderRadius: '6px',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      whiteSpace: 'nowrap'
                    }}>
                      {f.code}
                    </code>
                  </td>
                  <td data-label="Miasto" style={{ padding: '1.25rem 0.5rem', borderBottom: '1px solid rgba(0,0,0,0.06)' }}>
                    <div style={{ fontWeight: 600 }}>{f.city || '—'}</div>
                    {f.region && <div style={{ fontSize: '0.75rem', opacity: 0.6 }}>{f.region}</div>}
                  </td>
                  <td data-label="Technik" style={{ padding: '1.25rem 0.5rem', borderBottom: '1px solid rgba(0,0,0,0.06)', fontSize: '0.85rem' }}>
                    {f.coordinator_name ? (
                      <div>
                        <div style={{ fontWeight: 600 }}>{f.coordinator_name}</div>
                        {f.coordinator_phone && <div style={{ fontSize: '0.75rem', opacity: 0.6 }}>📞 {f.coordinator_phone}</div>}
                      </div>
                    ) : (
                      <span style={{ opacity: 0.3 }}>—</span>
                    )}
                  </td>
                  <td data-label="Status Sali" style={{ padding: '1.25rem 0.5rem', borderBottom: '1px solid rgba(0,0,0,0.06)' }}>
                    <span style={{
                      display: 'inline-block',
                      background: funnel.bg,
                      color: funnel.color,
                      padding: '0.3rem 0.6rem',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      whiteSpace: 'nowrap'
                    }}>
                      {funnel.label}
                    </span>
                  </td>
                  <td data-label="Karta Sali" style={{ padding: '1.25rem 1.25rem 1.25rem 0.5rem', textAlign: 'right', borderBottom: '1px solid rgba(0,0,0,0.06)' }}>
                    <button type="button" className="btn" onClick={event => { event.stopPropagation(); setSelectedFacility(f); }} style={{ background: 'rgba(37,99,235,0.08)', color: 'var(--primary-color)', fontSize: '.8rem' }}>
                      Karta Sali →
                    </button>
                  </td>
                </tr>
              );
            })}
            {filteredFacilities.length === 0 && (
              <tr>
                <td colSpan={8} style={{ padding: '5rem', textAlign: 'center', opacity: 0.5 }}>
                  Brak sal spełniających kryteria wyszukiwania.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <Pagination page={currentPage} pageSize={PAGE_SIZE} totalItems={filteredFacilities.length} onPageChange={setPage} />
      </section>

      <FacilityDetailsDrawer
        isOpen={selectedFacility !== null}
        facility={selectedFacility}
        onClose={() => setSelectedFacility(null)}
        onEdit={() => {
          setEditingFacility(selectedFacility);
          setSelectedFacility(null);
          setIsFacilityModalOpen(true);
        }}
        onNotes={() => {
          setNotesFacility(selectedFacility);
          setSelectedFacility(null);
          setIsNotesModalOpen(true);
        }}
        onAddEvent={() => {
          setEventFacilityCode(selectedFacility?.code || '');
          setSelectedFacility(null);
          setIsEventModalOpen(true);
        }}
        onMail={() => {
          setMailingTarget(selectedFacility);
          setSelectedFacility(null);
          setIsMailingModalOpen(true);
        }}
        onDelete={() => {
          setDeletingId(selectedFacility?.id || null);
          setSelectedFacility(null);
          setIsDeleteModalOpen(true);
        }}
      />

      <FacilityModal 
        isOpen={isFacilityModalOpen} 
        onClose={() => setIsFacilityModalOpen(false)} 
        onSave={handleSaveFacility} 
        initialData={editingFacility}
        isSuperadmin={isSuperadmin}
      />

      <NotesModal
        isOpen={isNotesModalOpen}
        onClose={() => setIsNotesModalOpen(false)}
        facility={notesFacility}
      />

      <MailingModal 
        isOpen={isMailingModalOpen} 
        onClose={() => setIsMailingModalOpen(false)} 
        onSend={handleSendMail} 
        targetName={mailingTarget === 'all' ? 'Wszystkie sale' : mailingTarget?.name || ''}
      />

      {isEventModalOpen && (
        <EventModal
          isOpen={isEventModalOpen}
          onClose={() => setIsEventModalOpen(false)}
          onSave={handleSaveEvent}
          facilities={facilities}
          templates={eventTemplates}
          allEvents={[]}
          initialData={{ facility_code: eventFacilityCode, role: 'education' }}
          onManageTemplates={() => {
            setIsEventModalOpen(false);
            router.push('/kalendarz');
          }}
        />
      )}

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteFacility}
        title="Usuń salę"
        message="Czy na pewno chcesz usunąć tę salę? Tej operacji nie można cofnąć."
        confirmText="Usuń"
      />
    </main>
  );
}
