'use client';

import { useMemo, useState } from 'react';

import ConfirmModal from '@/components/ui/ConfirmModal';
import { useToast } from '@/context/ToastContext';
import type { EventTemplate } from '@/types/calendar';
import { getErrorMessage } from '@/types/calendar';
import { api } from '@/utils/api';

import styles from './CalendarManagement.module.css';
import EventTemplateModal from './EventTemplateModal';

interface EventTemplatesPanelProps {
  templates: EventTemplate[];
  loading: boolean;
  onRefresh: () => void | Promise<void>;
  onUseTemplate: (template: EventTemplate) => void;
}

export default function EventTemplatesPanel({ templates, loading, onRefresh, onUseTemplate }: EventTemplatesPanelProps) {
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<EventTemplate | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [templateToDelete, setTemplateToDelete] = useState<EventTemplate | null>(null);

  const filteredTemplates = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('pl');
    return templates.filter(template => {
      const matchesStatus = showInactive || template.active;
      const matchesSearch = !query || `${template.name} ${template.title} ${template.description ?? ''}`.toLocaleLowerCase('pl').includes(query);
      return matchesStatus && matchesSearch;
    });
  }, [search, showInactive, templates]);

  const openCreate = () => {
    setEditingTemplate(null);
    setIsEditorOpen(true);
  };

  const openEdit = (template: EventTemplate) => {
    setEditingTemplate(template);
    setIsEditorOpen(true);
  };

  const handleDelete = async () => {
    if (!templateToDelete) return;
    try {
      await api.eventTemplates.delete(templateToDelete.id);
      showToast('Szablon został usunięty', 'success');
      await onRefresh();
    } catch (error: unknown) {
      showToast(getErrorMessage(error, 'Nie udało się usunąć szablonu'), 'error');
    }
  };

  if (loading) {
    return <div className="glass" style={{ padding: '5rem', textAlign: 'center', opacity: 0.6 }}>Ładowanie szablonów…</div>;
  }

  return (
    <section>
      <div className={styles.templateToolbar}>
        <div className="glass search-bar" style={{ flex: '1 1 320px', margin: 0 }}>
          <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Szukaj szablonu po nazwie lub tytule…" />
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.84rem', cursor: 'pointer' }}>
          <input type="checkbox" checked={showInactive} onChange={event => setShowInactive(event.target.checked)} style={{ accentColor: 'var(--primary-color)' }} />
          Pokaż archiwalne
        </label>
        <button type="button" className="btn btn-primary" onClick={openCreate}>+ Nowy szablon</button>
      </div>

      {filteredTemplates.length === 0 ? (
        <div className={`glass ${styles.emptyState}`}>
          <div className={styles.emptyIcon}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="12" y1="18" x2="12" y2="12" /><line x1="9" y1="15" x2="15" y2="15" /></svg>
          </div>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: '0.45rem' }}>{search ? 'Brak pasujących szablonów' : 'Utwórz pierwszy szablon wydarzenia'}</h3>
          <p style={{ maxWidth: '500px', margin: '0 auto 1.25rem', opacity: 0.6, lineHeight: 1.5 }}>Zapisz tytuł, opis i program raz, a przy kolejnych terminach wybieraj tylko salę, datę oraz godzinę.</p>
          {!search && <button type="button" className="btn btn-primary" onClick={openCreate}>Utwórz pierwszy szablon</button>}
        </div>
      ) : (
        <div className={styles.templateGrid}>
          {filteredTemplates.map(template => (
            <article key={template.id} className={`glass ${styles.templateCard} ${!template.active ? styles.templateCardInactive : ''}`}>
              <div className={styles.templateCardHeader}>
                <div>
                  <span className={`${styles.roleBadge} ${template.role === 'education' ? styles.roleEducation : styles.roleConcert}`}>
                    {template.role === 'education' ? 'Edukacja' : 'Koncert'}
                  </span>
                  <h3 style={{ marginTop: '0.65rem', fontSize: '1.05rem', fontWeight: 800 }}>{template.name}</h3>
                </div>
                {!template.active && <span className="badge badge-neutral">Archiwum</span>}
              </div>

              <strong style={{ fontSize: '0.9rem' }}>{template.title}</strong>
              <p className={styles.templateDescription}>{template.description || 'Brak dodatkowego opisu.'}</p>
              <div className={styles.templateMeta}>
                {template.default_start_time && <span>Start {template.default_start_time.substring(0, 5)}</span>}
                {template.default_departure_time && <span>Wyjazd {template.default_departure_time.substring(0, 5)}</span>}
                {template.program && <span>Program zapisany</span>}
              </div>

              <div className={styles.templateActions}>
                {template.active && <button type="button" className="btn btn-primary" onClick={() => onUseTemplate(template)} style={{ flex: 1, justifyContent: 'center', padding: '0.6rem' }}>Użyj</button>}
                <button type="button" className="btn" onClick={() => openEdit(template)} style={{ flex: 1, justifyContent: 'center', padding: '0.6rem', background: 'rgba(0,0,0,0.05)' }}>Edytuj</button>
                <button type="button" className="btn" aria-label={`Usuń ${template.name}`} onClick={() => setTemplateToDelete(template)} style={{ minWidth: '40px', padding: '0.6rem', justifyContent: 'center', color: 'var(--error)', background: 'rgba(255,23,68,0.06)' }}>Usuń</button>
              </div>
            </article>
          ))}
        </div>
      )}

      {isEditorOpen && (
        <EventTemplateModal
          key={editingTemplate?.id ?? 'new'}
          isOpen
          template={editingTemplate}
          onClose={() => setIsEditorOpen(false)}
          onSaved={onRefresh}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(templateToDelete)}
        onClose={() => setTemplateToDelete(null)}
        onConfirm={handleDelete}
        title="Usunąć szablon?"
        message={`Wydarzenia utworzone wcześniej zachowają swoją treść. Usunąć szablon „${templateToDelete?.name ?? ''}”?`}
        confirmText="Usuń szablon"
      />
    </section>
  );
}
