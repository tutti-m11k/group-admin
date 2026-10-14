'use client';

import { useMemo, useState } from 'react';

import CustomSelect from '@/components/ui/CustomSelect';
import DatePicker from '@/components/ui/DatePicker';
import TimePicker from '@/components/ui/TimePicker';
import { useToast } from '@/context/ToastContext';
import type { BulkEventRowInput, CalendarEvent, EventTemplate, Facility } from '@/types/calendar';
import { getErrorMessage } from '@/types/calendar';
import { api } from '@/utils/api';

import styles from './CalendarManagement.module.css';

interface BulkEventsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => Promise<void> | void;
  facilities: Facility[];
  templates: EventTemplate[];
  allEvents: CalendarEvent[];
}

interface EditableRow extends BulkEventRowInput {
  id: string;
}

let rowSequence = 0;

function createRow(template?: EventTemplate): EditableRow {
  rowSequence += 1;
  return {
    id: `bulk-row-${rowSequence}`,
    facility_code: '',
    event_date: '',
    departure_time: template?.default_departure_time?.substring(0, 5) ?? null,
    start_time: template?.default_start_time?.substring(0, 5) ?? '',
  };
}

function normalizeDate(value: string): string {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!match) return '';
  return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
}

function normalizeTime(value: string): string {
  const match = value.trim().match(/^(\d{1,2})[:.]?(\d{2})$/);
  if (!match) return '';
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return '';
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export default function BulkEventsModal({
  isOpen,
  onClose,
  onCreated,
  facilities,
  templates,
  allEvents,
}: BulkEventsModalProps) {
  const { showToast } = useToast();
  const [templateId, setTemplateId] = useState('');
  const [rows, setRows] = useState<EditableRow[]>(() => [createRow(), createRow(), createRow()]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteValue, setPasteValue] = useState('');
  const [saving, setSaving] = useState(false);

  const educationTemplates = useMemo(
    () => templates.filter(template => template.active && template.role === 'education'),
    [templates],
  );
  const sortedFacilities = useMemo(
    () => [...facilities].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'pl')),
    [facilities],
  );
  const selectedTemplate = educationTemplates.find(template => String(template.id) === templateId);
  const completedRows = rows.filter(row => row.facility_code || row.event_date);

  if (!isOpen) return null;

  const updateRow = (id: string, patch: Partial<EditableRow>) => {
    setRows(current => current.map(row => row.id === id ? { ...row, ...patch } : row));
    setErrors(current => {
      if (!current[id]) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  };

  const handleTemplateChange = (value: string | number) => {
    const nextTemplate = educationTemplates.find(template => template.id === Number(value));
    setTemplateId(nextTemplate ? String(nextTemplate.id) : '');
    if (!nextTemplate) return;
    setRows(current => current.map(row => ({
      ...row,
      start_time: row.start_time || nextTemplate.default_start_time?.substring(0, 5) || '',
      departure_time: row.departure_time || nextTemplate.default_departure_time?.substring(0, 5) || null,
    })));
  };

  const addRows = (count = 1) => {
    setRows(current => [...current, ...Array.from({ length: count }, () => createRow(selectedTemplate))]);
  };

  const duplicateRow = (row: EditableRow) => {
    setRows(current => [
      ...current,
      { ...row, id: createRow().id, event_date: '' },
    ]);
  };

  const removeRow = (id: string) => {
    setRows(current => current.length === 1 ? [createRow(selectedTemplate)] : current.filter(row => row.id !== id));
  };

  const resolveFacility = (rawValue: string) => {
    const needle = rawValue.trim().toLocaleLowerCase('pl');
    if (!needle) return undefined;
    const exact = sortedFacilities.find(facility =>
      facility.code.toLocaleLowerCase('pl') === needle ||
      facility.name.toLocaleLowerCase('pl') === needle,
    );
    if (exact) return exact;
    const matches = sortedFacilities.filter(facility =>
      facility.name.toLocaleLowerCase('pl').includes(needle),
    );
    return matches.length === 1 ? matches[0] : undefined;
  };

  const importPastedRows = () => {
    const lines = pasteValue.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const imported: EditableRow[] = [];
    const rejected: number[] = [];

    lines.forEach((line, index) => {
      const cells = line.split(/\t|;/).map(cell => cell.trim());
      const facility = resolveFacility(cells[0] ?? '');
      const eventDate = normalizeDate(cells[1] ?? '');
      const hasDepartureColumn = cells.length >= 4;
      const departureTime = hasDepartureColumn ? normalizeTime(cells[2] ?? '') : '';
      const startTime = normalizeTime(cells[hasDepartureColumn ? 3 : 2] ?? '');

      if (!facility || !eventDate || !startTime) {
        rejected.push(index + 1);
        return;
      }

      imported.push({
        ...createRow(selectedTemplate),
        facility_code: facility.code,
        event_date: eventDate,
        departure_time: departureTime || selectedTemplate?.default_departure_time?.substring(0, 5) || null,
        start_time: startTime,
      });
    });

    if (!imported.length) {
      showToast('Nie rozpoznano żadnego poprawnego wiersza', 'error');
      return;
    }

    setRows(current => {
      const meaningful = current.filter(row => row.facility_code || row.event_date);
      return [...meaningful, ...imported];
    });
    setPasteValue('');
    setPasteOpen(false);
    showToast(
      rejected.length
        ? `Dodano ${imported.length} wierszy. Pominięto: ${rejected.join(', ')}`
        : `Dodano ${imported.length} wierszy z arkusza`,
      rejected.length ? 'error' : 'success',
    );
  };

  const validate = () => {
    const nextErrors: Record<string, string> = {};
    const seen = new Set<string>();

    completedRows.forEach(row => {
      if (!row.facility_code || !row.event_date || !row.start_time) {
        nextErrors[row.id] = 'Uzupełnij salę, datę i godzinę rozpoczęcia.';
        return;
      }
      const key = `${row.facility_code}|${row.event_date}|${row.start_time}`;
      if (seen.has(key)) {
        nextErrors[row.id] = 'Ten termin powtarza się na liście.';
        return;
      }
      seen.add(key);
      if (allEvents.some(event =>
        event.role === 'education' &&
        event.facility_code === row.facility_code &&
        event.event_date === row.event_date &&
        event.start_time.substring(0, 5) === row.start_time,
      )) {
        nextErrors[row.id] = 'Taki termin już istnieje w kalendarzu.';
      }
    });

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedTemplate) {
      showToast('Wybierz szablon edukacyjny', 'error');
      return;
    }
    if (!completedRows.length) {
      showToast('Dodaj co najmniej jeden termin', 'error');
      return;
    }
    if (!validate()) {
      showToast('Popraw oznaczone wiersze', 'error');
      return;
    }

    setSaving(true);
    try {
      const created = await api.calendar.bulkAdd({
        event_template_id: selectedTemplate.id,
        rows: completedRows.map(({ facility_code, event_date, start_time, departure_time }) => ({
          facility_code,
          event_date,
          start_time,
          departure_time: departure_time || null,
        })),
      });
      showToast(`Dodano ${created.length} terminów`, 'success');
      await onCreated();
      onClose();
    } catch (error: unknown) {
      showToast(getErrorMessage(error, 'Nie udało się dodać terminów'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="bulk-events-title">
      <form className={`glass shadow-premium ${styles.bulkModal}`} onSubmit={handleSubmit}>
        <header className={styles.bulkModalHeader}>
          <div>
            <h2 id="bulk-events-title">Dodaj wiele terminów</h2>
            <p>Wybierz szablon, a następnie uzupełnij salę, datę i godziny w każdym wierszu.</p>
          </div>
          <button type="button" onClick={onClose} className={`btn ${styles.iconButton}`} aria-label="Zamknij">×</button>
        </header>

        <div className={styles.bulkModalBody}>
          <section className={styles.bulkSetup}>
            <CustomSelect
              label="Szablon edukacyjny"
              options={educationTemplates.map(template => ({ id: String(template.id), label: template.name }))}
              value={templateId}
              onChange={handleTemplateChange}
              placeholder="Wybierz szablon dla całej listy"
              compact
            />
            {selectedTemplate && (
              <div className={styles.templateInlineSummary}>
                <strong>{selectedTemplate.title}</strong>
                <span>Treść i program zostaną skopiowane do wszystkich terminów.</span>
              </div>
            )}
          </section>

          <div className={styles.bulkToolbar}>
            <div>
              <button type="button" className="btn" onClick={() => addRows(1)}>+ Wiersz</button>
              <button type="button" className="btn" onClick={() => addRows(5)}>+ 5 wierszy</button>
              <button type="button" className="btn" onClick={() => setPasteOpen(current => !current)}>Wklej z arkusza</button>
            </div>
            <span>{completedRows.length} uzupełnionych / {rows.length} wierszy</span>
          </div>

          {pasteOpen && (
            <section className={styles.pastePanel}>
              <div>
                <strong>Wklej dane z Excela lub Google Sheets</strong>
                <p>Kolumny: sala, data, wyjazd, start. Godzinę wyjazdu możesz pominąć.</p>
              </div>
              <textarea
                value={pasteValue}
                onChange={event => setPasteValue(event.target.value)}
                rows={5}
                placeholder={'SP-01\t12.10.2026\t08:00\t09:00\nSzkoła Podstawowa nr 2\t13.10.2026\t10:30'}
              />
              <div className={styles.pasteActions}>
                <button type="button" className="btn" onClick={() => { setPasteOpen(false); setPasteValue(''); }}>Anuluj</button>
                <button type="button" className="btn btn-primary" onClick={importPastedRows}>Dodaj do tabeli</button>
              </div>
            </section>
          )}

          <div className={styles.bulkTableWrap}>
            <table className={styles.bulkTable}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Sala / obiekt</th>
                  <th>Data</th>
                  <th>Wyjazd</th>
                  <th>Start</th>
                  <th aria-label="Akcje" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={row.id} className={errors[row.id] ? styles.bulkRowError : undefined}>
                    <td className={styles.rowNumber}>{index + 1}</td>
                    <td data-label="Sala / obiekt">
                      <CustomSelect
                        options={sortedFacilities.map(facility => ({
                          id: facility.code,
                          label: `${facility.name}${facility.city ? ` — ${facility.city}` : ''}`,
                        }))}
                        value={row.facility_code}
                        onChange={value => updateRow(row.id, { facility_code: String(value) })}
                        placeholder="Wybierz salę"
                        compact
                      />
                    </td>
                    <td data-label="Data">
                      <DatePicker compact value={row.event_date} onChange={value => updateRow(row.id, { event_date: value })} />
                    </td>
                    <td data-label="Wyjazd">
                      <TimePicker compact value={row.departure_time ?? ''} onChange={value => updateRow(row.id, { departure_time: value || null })} placeholder="--:--" />
                    </td>
                    <td data-label="Start">
                      <TimePicker compact value={row.start_time} onChange={value => updateRow(row.id, { start_time: value })} placeholder="--:--" />
                    </td>
                    <td className={styles.rowActions}>
                      <button type="button" onClick={() => duplicateRow(row)} className={`btn ${styles.tableIconButton}`} title="Duplikuj wiersz" aria-label={`Duplikuj wiersz ${index + 1}`}>⧉</button>
                      <button type="button" onClick={() => removeRow(row.id)} className={`btn ${styles.tableIconButton} ${styles.removeButton}`} title="Usuń wiersz" aria-label={`Usuń wiersz ${index + 1}`}>×</button>
                      {errors[row.id] && <span className={styles.rowErrorMessage}>{errors[row.id]}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <footer className={styles.bulkModalFooter}>
          <span>{completedRows.length ? `${completedRows.length} terminów gotowych do dodania` : 'Uzupełnij pierwszy wiersz'}</span>
          <div>
            <button type="button" className="btn" onClick={onClose}>Anuluj</button>
            <button type="submit" className="btn btn-primary" disabled={saving || !completedRows.length}>
              {saving ? 'Dodawanie…' : `Dodaj ${completedRows.length || ''} terminów`}
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}
