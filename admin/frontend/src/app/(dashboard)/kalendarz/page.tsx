'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, auth } from '@/utils/api';
import { useToast } from '@/context/ToastContext';
import EventModal from '@/components/calendar/EventModal';
import MonthView from '@/components/calendar/MonthView';
import WeekView from '@/components/calendar/WeekView';
import DayView from '@/components/calendar/DayView';
import PlanGenerator from '@/components/calendar/PlanGenerator';
import ImportEventsModal from '@/components/calendar/ImportEventsModal';
import EventTemplatesPanel from '@/components/calendar/EventTemplatesPanel';
import BulkEventsModal from '@/components/calendar/BulkEventsModal';
import CustomSelect from '@/components/ui/CustomSelect';
import type { CalendarEvent, CalendarEventInput, EventTemplate, Facility } from '@/types/calendar';
import { getErrorMessage } from '@/types/calendar';
import styles from '@/components/calendar/CalendarManagement.module.css';

export default function CalendarPage() {
  const [selectedCity, setSelectedCity] = useState('');
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();
  const [view, setView] = useState<'month' | 'week' | 'day'>('month');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Partial<CalendarEvent> | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<EventTemplate | null>(null);
  const [templates, setTemplates] = useState<EventTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [workspace, setWorkspace] = useState<'calendar' | 'templates'>('calendar');
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isBulkEventsOpen, setIsBulkEventsOpen] = useState(false);
  const [facilities, setFacilities] = useState<Facility[]>([]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [eventsData, facilitiesData, adminData, templatesData] = await Promise.all([
        api.calendar.list(),
        api.facilities.list(),
        auth.getMe(),
        api.eventTemplates.list(),
      ]);

      // Enrich events with facility names
      const enrichedEvents = (eventsData as CalendarEvent[]).map((event) => {
        const facility = (facilitiesData as Facility[]).find((item) => item.code === event.facility_code);
        return {
          ...event,
          facility_name: facility ? facility.name : '',
        };
      });

      setEvents(enrichedEvents);
      setFacilities(facilitiesData as Facility[]);
      setTemplates(templatesData);
      
      // Default city logic - only on first load
      setSelectedCity(previous => previous || adminData.city || '');
    } catch (error: unknown) {
      showToast(getErrorMessage(error, 'Błąd ładowania danych'), 'error');
    } finally {
      setLoading(false);
      setTemplatesLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const loadTemplates = async () => {
    try {
      setTemplatesLoading(true);
      setTemplates(await api.eventTemplates.list());
    } catch (error: unknown) {
      showToast(getErrorMessage(error, 'Błąd ładowania szablonów'), 'error');
    } finally {
      setTemplatesLoading(false);
    }
  };

  const handlePrev = () => {
    const d = new Date(currentDate);
    if (view === 'month') d.setMonth(d.getMonth() - 1);
    else if (view === 'week') d.setDate(d.getDate() - 7);
    else d.setDate(d.getDate() - 1);
    setCurrentDate(d);
  };

  const handleNext = () => {
    const d = new Date(currentDate);
    if (view === 'month') d.setMonth(d.getMonth() + 1);
    else if (view === 'week') d.setDate(d.getDate() + 7);
    else d.setDate(d.getDate() + 1);
    setCurrentDate(d);
  };

  const handleSaveEvent = async (data: CalendarEventInput, keepOpen: boolean) => {
    try {
      if (editingEvent && editingEvent.id) {
        await api.calendar.update(editingEvent.id, data);
        showToast('Zaktualizowano wydarzenie', 'success');
      } else {
        await api.calendar.add(data);
        showToast('Dodano nowe wydarzenie', 'success');
      }
      await loadData();
      if (!keepOpen) setIsEventModalOpen(false);
      return true;
    } catch (error: unknown) {
      showToast(getErrorMessage(error, 'Błąd zapisu'), 'error');
      return false;
    }
  };

  const openNewEvent = (template: EventTemplate | null = null, initial?: Partial<CalendarEvent>) => {
    setEditingEvent(initial ?? null);
    setSelectedTemplate(template);
    setIsEventModalOpen(true);
  };

  const [eventToDelete, setEventToDelete] = useState<number | null>(null);

  const confirmDeleteEvent = async () => {
    if (!eventToDelete) return;
    try {
      await api.calendar.delete(eventToDelete);
      showToast('Wydarzenie zostało usunięte', 'success');
      loadData();
      setEventToDelete(null);
      setIsEventModalOpen(false);
    } catch (error: unknown) {
      showToast(getErrorMessage(error, 'Błąd usuwania'), 'error');
    }
  };

  const handleDeleteEvent = (id: number) => {
    setEventToDelete(id);
  };

  const getTitle = () => {
    if (view === 'month') {
      return currentDate.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' });
    } else if (view === 'day') {
      return currentDate.toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });
    }
    
    const startOfWeek = new Date(currentDate);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
    startOfWeek.setDate(diff);
    
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    const startStr = startOfWeek.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
    const endStr = endOfWeek.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
    
    return `Tydzień: ${startStr} - ${endStr}`;
  };

  const availableCities = Array.from(
    new Set(facilities.map(facility => facility.city).filter((city): city is string => Boolean(city))),
  ).sort((a, b) => a.localeCompare(b, 'pl'));

  const filteredEvents = events.filter(e => {
    if (!selectedCity) return true;
    // Koncerty nie mają kodu sali — dopasowujemy miasto po lokalizacji.
    if (e.role === 'concert') return (e.location || '').toLowerCase().includes(selectedCity.toLowerCase());
    
    const fac = facilities.find(f => f.code === e.facility_code);
    return fac?.city === selectedCity;
  });


  return (
    <main className="container">
      <header className="page-header" style={{ marginBottom: '1.25rem' }}>
        <div>
          <h1 style={{ fontWeight: 800 }}>Zarządzanie <span style={{ color: 'var(--primary-color)' }}>Kalendarzem</span></h1>
          <p style={{ marginTop: '0.35rem', opacity: 0.58, fontSize: '0.9rem' }}>Planuj terminy, korzystaj z gotowych treści i kontroluj harmonogram sal i obiektów.</p>
        </div>
        <div className="btn-group" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
          {workspace === 'calendar' && <>
          <button className="btn" style={{ background: 'rgba(0,0,0,0.05)' }} onClick={() => setIsImportOpen(true)}>
            <span className="desktop-only">Import z Excela</span>
            <span className="mobile-only">Import</span>
          </button>
          <button className="btn" style={{ background: 'rgba(37, 99, 235,0.1)', color: 'var(--primary-hover)' }} onClick={() => setIsBulkEventsOpen(true)}>
            <span className="desktop-only">+ Dodaj wiele</span>
            <span className="mobile-only">+ Wiele</span>
          </button>
          <button className="btn btn-accent" onClick={() => setIsGeneratorOpen(true)}>
            <span className="desktop-only">Serie i eksport</span>
            <span className="mobile-only">Więcej</span>
          </button>
          <button className="btn btn-primary" onClick={() => openNewEvent()}>
            <span className="desktop-only">+ Dodaj termin</span>
            <span className="mobile-only">+ Dodaj</span>
          </button>
          </>}
        </div>
      </header>

      <div className={styles.workspaceTabs} role="tablist" aria-label="Obszar kalendarza">
        <button type="button" role="tab" aria-selected={workspace === 'calendar'} onClick={() => setWorkspace('calendar')} className={`${styles.workspaceTab} ${workspace === 'calendar' ? styles.workspaceTabActive : ''}`}>Kalendarz</button>
        <button type="button" role="tab" aria-selected={workspace === 'templates'} onClick={() => setWorkspace('templates')} className={`${styles.workspaceTab} ${workspace === 'templates' ? styles.workspaceTabActive : ''}`}>Szablony wydarzeń <span style={{ opacity: 0.55 }}>({templates.filter(template => template.active).length})</span></button>
      </div>

      {workspace === 'calendar' ? <>
      <div className="glass calendar-nav" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div className="btn-group" style={{ background: 'rgba(0,0,0,0.05)', padding: '0.3rem', borderRadius: '14px', display: 'flex', gap: '0.2rem' }}>
            <button onClick={handlePrev} className="btn" style={{ padding: '0.4rem 0.6rem', background: 'transparent', color: 'inherit', border: 'none', minWidth: 'auto', borderRadius: '10px' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
            </button>
            <button onClick={() => setCurrentDate(new Date())} className="btn" style={{ padding: '0.4rem 1rem', fontSize: '0.8rem', fontWeight: 700, background: 'white', border: 'none', boxShadow: '0 2px 8px rgba(0,0,0,0.05)', color: 'var(--primary-color)', borderRadius: '10px' }}>
              Dziś
            </button>
            <button onClick={handleNext} className="btn" style={{ padding: '0.4rem 0.6rem', background: 'transparent', color: 'inherit', border: 'none', minWidth: 'auto', borderRadius: '10px' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
            </button>
          </div>
          <h2 className="desktop-only" style={{ fontSize: '1.25rem', fontWeight: 800, textTransform: 'capitalize', color: 'var(--primary-color)', marginLeft: '0.5rem' }}>{getTitle()}</h2>
        </div>

        <h2 className="mobile-only" style={{ fontSize: '1.1rem', fontWeight: 800, textTransform: 'capitalize', color: 'var(--primary-color)', textAlign: 'center' }}>{getTitle()}</h2>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '150px' }}>
            <CustomSelect 
              options={[
                { id: '', label: 'Wszystkie miasta' },
                ...availableCities.map(c => ({ id: c, label: c }))
              ]}
              value={selectedCity}
              onChange={(val) => setSelectedCity(val as string)}
              placeholder="Filtruj miasto"
            />
          </div>

          <div className="btn-group" style={{ background: 'rgba(0,0,0,0.05)', padding: '0.3rem', borderRadius: '14px', display: 'flex', gap: '0.1rem' }}>
            <button onClick={() => setView('month')} className={`btn ${view === 'month' ? 'active' : ''}`} style={{ fontSize: '0.75rem', padding: '0.5rem 1.25rem', background: view === 'month' ? 'white' : 'transparent', color: view === 'month' ? 'var(--primary-color)' : 'inherit', border: 'none', boxShadow: view === 'month' ? '0 4px 10px rgba(0,0,0,0.05)' : 'none', borderRadius: '10px', fontWeight: view === 'month' ? 700 : 500 }}>
              <span className="desktop-only" style={{ fontSize: '0.8rem' }}>Miesiąc</span>
              <span className="mobile-only">M</span>
            </button>
            <button onClick={() => setView('week')} className={`btn ${view === 'week' ? 'active' : ''}`} style={{ fontSize: '0.75rem', padding: '0.5rem 1.25rem', background: view === 'week' ? 'white' : 'transparent', color: view === 'week' ? 'var(--primary-color)' : 'inherit', border: 'none', boxShadow: view === 'week' ? '0 4px 10px rgba(0,0,0,0.05)' : 'none', borderRadius: '10px', fontWeight: view === 'week' ? 700 : 500 }}>
              <span className="desktop-only" style={{ fontSize: '0.8rem' }}>Tydzień</span>
              <span className="mobile-only">T</span>
            </button>
            <button onClick={() => setView('day')} className={`btn ${view === 'day' ? 'active' : ''}`} style={{ fontSize: '0.75rem', padding: '0.5rem 1.25rem', background: view === 'day' ? 'white' : 'transparent', color: view === 'day' ? 'var(--primary-color)' : 'inherit', border: 'none', boxShadow: view === 'day' ? '0 4px 10px rgba(0,0,0,0.05)' : 'none', borderRadius: '10px', fontWeight: view === 'day' ? 700 : 500 }}>
              <span className="desktop-only" style={{ fontSize: '0.8rem' }}>Dzień</span>
              <span className="mobile-only">D</span>
            </button>
          </div>
        </div>
      </div>

      <div style={{ minHeight: '600px' }} aria-busy={loading}>
        {loading && <div className="glass" style={{ padding: '4rem', textAlign: 'center', opacity: 0.55 }}>Ładowanie kalendarza…</div>}
        {!loading && <>
        {view === 'month' && <MonthView date={currentDate} events={filteredEvents} onEventClick={(event: CalendarEvent) => { setSelectedTemplate(null); setEditingEvent(event); setIsEventModalOpen(true); }} onDayClick={(dateStr: string) => openNewEvent(null, { event_date: dateStr })} />}
        {view === 'week' && <WeekView date={currentDate} events={filteredEvents} onEventClick={(event: CalendarEvent) => { setSelectedTemplate(null); setEditingEvent(event); setIsEventModalOpen(true); }} />}
        {view === 'day' && <DayView date={currentDate} events={filteredEvents} onEventClick={(event: CalendarEvent) => { setSelectedTemplate(null); setEditingEvent(event); setIsEventModalOpen(true); }} />}
        </>}
      </div>
      </> : (
        <EventTemplatesPanel
          templates={templates}
          loading={templatesLoading}
          onRefresh={loadTemplates}
          onUseTemplate={(template) => {
            setWorkspace('calendar');
            openNewEvent(template);
          }}
        />
      )}

      {isEventModalOpen && (
        <EventModal 
          key={editingEvent?.id ? `event-${editingEvent.id}` : selectedTemplate ? `template-${selectedTemplate.id}` : `new-${editingEvent?.event_date ?? 'blank'}`}
          isOpen={isEventModalOpen}
          onClose={() => { setIsEventModalOpen(false); setSelectedTemplate(null); }}
          onSave={handleSaveEvent}
          onDelete={editingEvent?.id ? () => handleDeleteEvent(editingEvent.id as number) : undefined}
          initialData={editingEvent}
          initialTemplate={selectedTemplate}
          facilities={facilities}
          templates={templates}
          allEvents={events}
          onManageTemplates={() => {
            setIsEventModalOpen(false);
            setWorkspace('templates');
          }}
        />
      )}

      {isGeneratorOpen && (
        <PlanGenerator
          isOpen={isGeneratorOpen}
          onClose={() => setIsGeneratorOpen(false)}
          facilities={facilities}
          templates={templates}
          defaultCity={selectedCity}
          onPlanGenerated={loadData}
        />
      )}


      {isImportOpen && (
        <ImportEventsModal
          isOpen={isImportOpen}
          onClose={() => setIsImportOpen(false)}
          onImported={loadData}
        />
      )}

      {isBulkEventsOpen && (
        <BulkEventsModal
          isOpen={isBulkEventsOpen}
          onClose={() => setIsBulkEventsOpen(false)}
          onCreated={loadData}
          facilities={facilities}
          templates={templates}
          allEvents={events}
        />
      )}

      {eventToDelete && (
        <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem' }}>
          <div className="glass" style={{ width: '100%', maxWidth: '400px', padding: '1.5rem', textAlign: 'center' }}>
            <h3 style={{ fontSize: '1.25rem', marginBottom: '1rem', fontWeight: 800 }}>Usunąć wydarzenie?</h3>
            <p style={{ opacity: 0.7, marginBottom: '2rem' }}>Czy na pewno chcesz bezpowrotnie usunąć to wydarzenie ze swojego kalendarza?</p>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button onClick={() => setEventToDelete(null)} className="btn" style={{ flex: 1, background: 'rgba(0,0,0,0.05)' }}>Anuluj</button>
              <button onClick={confirmDeleteEvent} className="btn" style={{ flex: 1, background: 'var(--accent-pink)', color: 'white', fontWeight: 700 }}>Tak, usuń</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
