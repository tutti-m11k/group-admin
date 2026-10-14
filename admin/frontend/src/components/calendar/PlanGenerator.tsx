'use client';

import React, { useState, useEffect } from 'react';
import DatePicker from '@/components/ui/DatePicker';
import TimePicker from '@/components/ui/TimePicker';
import CustomSelect from '@/components/ui/CustomSelect';
import { useToast } from '@/context/ToastContext';
import { API_URL, api } from '@/utils/api';
import type { EventTemplate, Facility } from '@/types/calendar';

interface PlanGeneratorProps {
  isOpen: boolean;
  onClose: () => void;
  facilities: Facility[];
  templates?: EventTemplate[];
  defaultCity?: string;
  onPlanGenerated?: () => void;
}

const MONTHS = [
  { id: '0', label: 'Styczeń' }, { id: '1', label: 'Luty' }, { id: '2', label: 'Marzec' },
  { id: '3', label: 'Kwiecień' }, { id: '4', label: 'Maj' }, { id: '5', label: 'Czerwiec' },
  { id: '6', label: 'Lipiec' }, { id: '7', label: 'Sierpień' }, { id: '8', label: 'Wrzesień' },
  { id: '9', label: 'Październik' }, { id: '10', label: 'Listopad' }, { id: '11', label: 'Grudzień' }
];

export default function PlanGenerator({ isOpen, onClose, facilities, templates = [], defaultCity, onPlanGenerated }: PlanGeneratorProps) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'pdf' | 'bulk'>('pdf');
  
  // PDF Mode state
  const [printMode, setPrintMode] = useState<'month' | 'range'>('month');
  const [dateFrom, setDateFrom] = useState(new Date().toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth().toString());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  const [selectedCity, setSelectedCity] = useState(defaultCity || 'Wszystkie');
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

  // Bulk Generator State
  const [bulkFacilityCode, setBulkFacilityCode] = useState('');
  const [bulkStartDate, setBulkStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [bulkStartTime, setBulkStartTime] = useState('09:00');
  const [bulkDepartureTime, setBulkDepartureTime] = useState('');
  const [bulkIntervalDays, setBulkIntervalDays] = useState(14); // default every 2 weeks
  const [bulkOccurrences, setBulkOccurrences] = useState(20);
  const [bulkTitle, setBulkTitle] = useState('Koncert Edukacyjny');
  const [bulkDescription, setBulkDescription] = useState('');
  const [bulkProgram, setBulkProgram] = useState('');
  const [bulkTemplateId, setBulkTemplateId] = useState('');
  const [isSubmittingBulk, setIsSubmittingBulk] = useState(false);

  const sortedFacilities = [...facilities].sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  useEffect(() => {
    if (defaultCity) setSelectedCity(defaultCity);
  }, [defaultCity]);

  useEffect(() => {
    if (printMode === 'month') {
      const year = parseInt(selectedYear);
      const month = parseInt(selectedMonth);
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);
      
      setDateFrom(firstDay.toISOString().split('T')[0]);
      setDateTo(lastDay.toISOString().split('T')[0]);
    }
  }, [selectedMonth, selectedYear, printMode]);

  if (!isOpen) return null;

  const educationTemplates = templates.filter(template => template.active && template.role === 'education');

  const handleBulkTemplateChange = (value: string | number) => {
    const template = educationTemplates.find(item => item.id === Number(value));
    setBulkTemplateId(template ? String(template.id) : '');
    if (!template) return;
    setBulkTitle(template.title);
    setBulkDescription(template.description ?? '');
    setBulkProgram(template.program ?? '');
    setBulkStartTime(template.default_start_time?.substring(0, 5) ?? bulkStartTime);
    setBulkDepartureTime(template.default_departure_time?.substring(0, 5) ?? '');
  };

  const handleDownloadPDF = async () => {
    try {
      setIsGeneratingPDF(true);
      const params = new URLSearchParams({
        date_from: dateFrom,
        date_to: dateTo,
        city: selectedCity
      });

      const response = await fetch(`${API_URL}/admin/export-pdf?${params.toString()}`);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Błąd generowania PDF');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Plan_Pracy.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      showToast('PDF wygenerowany pomyślnie!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Błąd pobierania pliku', 'error');
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const handleBulkGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkFacilityCode) {
      showToast('Wybierz salę, dla której wygenerować serię', 'error');
      return;
    }

    setIsSubmittingBulk(true);
    try {
      await api.calendar.bulkGenerate({
        facility_code: bulkFacilityCode,
        start_date: bulkStartDate,
        start_time: bulkStartTime,
        departure_time: bulkDepartureTime || null,
        interval_days: bulkIntervalDays,
        occurrences: bulkOccurrences,
        title: bulkTitle,
        description: bulkDescription,
        program: bulkProgram || null,
        event_template_id: bulkTemplateId ? Number(bulkTemplateId) : null,
      });

      showToast(`Pomyślnie wygenerowano ${bulkOccurrences} terminów!`, 'success');
      if (onPlanGenerated) onPlanGenerated();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Błąd generowania planu', 'error');
    } finally {
      setIsSubmittingBulk(false);
    }
  };

  const cities = [
    'Wszystkie',
    ...Array.from(new Set(facilities.map(facility => facility.city).filter((city): city is string => Boolean(city)))),
  ];

  return (
    <div className="modal-overlay">
      <div className="modal-content glass" style={{ maxWidth: '620px', width: '95%', maxHeight: '92vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', position: 'relative', padding: '1.1rem' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'rgba(0,0,0,0.05)', borderRadius: '50%', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', fontSize: '1.2rem', cursor: 'pointer', opacity: 0.5, zIndex: 20 }}>&times;</button>

        {/* Tab Selector */}
        <div style={{ display: 'flex', gap: '0.35rem', background: 'rgba(0,0,0,0.05)', padding: '0.3rem', borderRadius: '12px', marginBottom: '0.9rem' }}>
          <button
            type="button"
            onClick={() => setActiveTab('pdf')}
            style={{ ...tabButtonStyle, background: activeTab === 'pdf' ? 'white' : 'transparent', fontWeight: activeTab === 'pdf' ? 800 : 500, flex: 1, color: activeTab === 'pdf' ? 'var(--primary-color)' : 'inherit' }}
          >
            Eksport PDF
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bulk')}
            style={{ ...tabButtonStyle, background: activeTab === 'bulk' ? 'white' : 'transparent', fontWeight: activeTab === 'bulk' ? 800 : 500, flex: 1, color: activeTab === 'bulk' ? 'var(--secondary-color)' : 'inherit' }}
          >
            Seria terminów
          </button>
        </div>

        {activeTab === 'pdf' ? (
          <div>
            <div style={{ marginBottom: '0.9rem' }}>
              <h2 style={{ fontWeight: 800, fontSize: '1.4rem' }}>Eksport Planu <span style={{ color: 'var(--primary-color)' }}>do PDF</span></h2>
              <p style={{ fontSize: '0.85rem', opacity: 0.6 }}>Wybierz parametry, aby wygenerować profesjonalny plik grafiku (tylko edukacja).</p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div className="form-group">
                <label style={labelStyle}>MIASTO (FILTR)</label>
                <CustomSelect 
                  options={cities.map(c => ({ id: c, label: c }))}
                  value={selectedCity}
                  onChange={(val) => setSelectedCity(val as string)}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', background: 'rgba(0,0,0,0.05)', padding: '0.35rem', borderRadius: '12px' }}>
                <button 
                  type="button"
                  onClick={() => setPrintMode('month')} 
                  style={{ ...tabButtonStyle, background: printMode === 'month' ? 'white' : 'transparent', fontWeight: printMode === 'month' ? 800 : 500, flex: 1 }}
                >Cały Miesiąc</button>
                <button 
                  type="button"
                  onClick={() => setPrintMode('range')} 
                  style={{ ...tabButtonStyle, background: printMode === 'range' ? 'white' : 'transparent', fontWeight: printMode === 'range' ? 800 : 500, flex: 1 }}
                >Dowolny Zakres</button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                {printMode === 'month' ? (
                  <>
                    <div className="form-group">
                      <label style={labelStyle}>Miesiąc</label>
                      <CustomSelect options={MONTHS} value={selectedMonth} onChange={(val) => setSelectedMonth(val as string)} />
                    </div>
                    <div className="form-group">
                      <label style={labelStyle}>Rok</label>
                      <CustomSelect options={['2024', '2025', '2026'].map(y => ({ id: y, label: y }))} value={selectedYear} onChange={(val) => setSelectedYear(val as string)} />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="form-group">
                      <label style={labelStyle}>Data od</label>
                      <DatePicker value={dateFrom} onChange={val => setDateFrom(val)} upwards={true} maxDate={dateTo} />
                    </div>
                    <div className="form-group">
                      <label style={labelStyle}>Data do</label>
                      <DatePicker value={dateTo} onChange={val => setDateTo(val)} upwards={true} minDate={dateFrom} />
                    </div>
                  </>
                )}
              </div>

              <div style={{ marginTop: '0.5rem' }}>
                <button 
                  type="button"
                  onClick={handleDownloadPDF} 
                  disabled={isGeneratingPDF}
                  className="btn btn-primary" 
                  style={{ width: '100%', padding: '0.65rem', fontSize: '0.88rem', borderRadius: '10px', height: '44px', fontWeight: 800 }}
                >
                  {isGeneratingPDF ? 'Generowanie...' : 'Pobierz Plan (PDF)'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleBulkGenerate} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div>
              <h2 style={{ fontWeight: 800, fontSize: '1.4rem' }}>Nowa seria terminów <span style={{ color: 'var(--secondary-color)' }}>w wybranej sali</span></h2>
              <p style={{ fontSize: '0.85rem', opacity: 0.6 }}>Automatyczne wygenerowanie cyklu terminów (np. cykl prób) w wybranej sali.</p>
            </div>

            <div className="form-group">
              <label style={labelStyle}>Szablon wydarzenia (opcjonalnie)</label>
              <CustomSelect
                options={educationTemplates.map(template => ({ id: String(template.id), label: template.name }))}
                value={bulkTemplateId}
                onChange={handleBulkTemplateChange}
                placeholder="Wybierz szablon lub wpisz treść ręcznie"
              />
            </div>

            <div className="form-group">
              <label style={labelStyle}>Sala / obiekt (alfabetycznie)</label>
              <CustomSelect 
                options={sortedFacilities.map(f => ({ id: f.code, label: `${f.name} (${f.code})` }))}
                value={bulkFacilityCode}
                onChange={(val) => setBulkFacilityCode(val as string)}
                placeholder="Wybierz salę…"
                allowEmpty={false}
              />
            </div>

            <div className="form-group">
              <label style={labelStyle}>Tytuł Wydarzenia</label>
              <input type="text" required value={bulkTitle} onChange={e => setBulkTitle(e.target.value)} placeholder="np. Koncert Edukacyjny" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
              <div className="form-group">
                <label style={labelStyle}>Pierwsza Data</label>
                <DatePicker required value={bulkStartDate} onChange={val => setBulkStartDate(val)} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>Godz. Wyjazdu</label>
                <TimePicker value={bulkDepartureTime} onChange={val => setBulkDepartureTime(val)} />
              </div>
              <div className="form-group">
                <label style={labelStyle}>Godz. Startu</label>
                <TimePicker required value={bulkStartTime} onChange={val => setBulkStartTime(val)} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="form-group">
                <label style={labelStyle}>Co ile dni? (np. 14 = 2 tyg)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={bulkIntervalDays}
                  onChange={e => setBulkIntervalDays(parseInt(e.target.value) || 14)}
                />
              </div>
              <div className="form-group">
                <label style={labelStyle}>Ile terminów w przód? (np. 20)</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  required
                  value={bulkOccurrences}
                  onChange={e => setBulkOccurrences(parseInt(e.target.value) || 20)}
                />
              </div>
            </div>

            <div className="form-group">
              <label style={labelStyle}>Opis (Opcjonalnie)</label>
              <textarea rows={3} value={bulkDescription} onChange={e => setBulkDescription(e.target.value)} placeholder="Domyślny opis cyklu..." />
            </div>

            <div className="form-group">
              <label style={labelStyle}>Program (Opcjonalnie)</label>
              <textarea rows={3} value={bulkProgram} onChange={e => setBulkProgram(e.target.value)} placeholder="Program wydarzenia..." />
            </div>

            <button
              type="submit"
              disabled={isSubmittingBulk}
              className="btn btn-primary"
              style={{ padding: '0.65rem', fontSize: '0.88rem', borderRadius: '10px', height: '44px', fontWeight: 800, marginTop: '0.25rem' }}
            >
              {isSubmittingBulk ? 'Generowanie...' : `Utwórz ${bulkOccurrences} terminów`}
            </button>
          </form>
        )}
      </div>
      <style jsx>{`
        .modal-overlay {
          position: fixed;
          top: 0; left: 0; right: 0; bottom: 0;
          background: rgba(0,0,0,0.4);
          backdrop-filter: blur(12px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
        }
      `}</style>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.75rem',
  fontWeight: 800,
  textTransform: 'uppercase',
  opacity: 0.5,
  marginBottom: '0.5rem',
  letterSpacing: '0.5px'
};

const tabButtonStyle: React.CSSProperties = {
  fontSize: '0.85rem',
  padding: '0.6rem',
  border: 'none',
  cursor: 'pointer',
  borderRadius: '8px',
  transition: 'all 0.2s',
  color: 'inherit'
};
