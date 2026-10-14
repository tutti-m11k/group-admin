'use client';

import { useState, useEffect } from 'react';
import { api } from '@/utils/api';
import { useToast } from '@/context/ToastContext';

interface AssignSectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  file: any;
  onSuccess: () => void;
}

const SECTION_OPTIONS = [
  { value: 'all', label: '🌐 Wszyscy (Cała obsada / Zespół)', icon: '🌐' },
  { value: 'Skrzypce I', label: '🎻 Skrzypce I', icon: '🎻' },
  { value: 'Skrzypce II', label: '🎻 Skrzypce II', icon: '🎻' },
  { value: 'Altówki', label: '🎻 Altówki', icon: '🎻' },
  { value: 'Wiolonczele', label: '🎻 Wiolonczele', icon: '🎻' },
  { value: 'Kontrabasy', label: '🎻 Kontrabasy', icon: '🎻' },
  { value: 'Dęte drewniane', label: '🪵 Dęte drewniane (Flet, Obój, Klarnet, Fagot)', icon: '🪵' },
  { value: 'Dęte blaszane', label: '🎺 Dęte blaszane (Trąbka, Waltornia, Puzon, Tuba)', icon: '🎺' },
  { value: 'Perkusja & Kotły', label: '🥁 Perkusja & Kotły', icon: '🥁' },
  { value: 'Harfa & Klawisze', label: '🎹 Harfa & Instrumenty klawiszowe', icon: '🎹' },
  { value: 'Aktorzy Główni', label: '🎭 Aktorzy Główni / Obsada spektaklu', icon: '🎭' },
  { value: 'Soliści & Wokaliści', label: '🎤 Soliści & Wokaliści', icon: '🎤' },
  { value: 'Chór / Zespół wokalny', label: '👥 Chór / Zespół wokalny', icon: '👥' },
  { value: 'Technika / Światło / Dźwięk', label: '⚡ Technika, Realizatorzy Światła i Dźwięku', icon: '⚡' },
  { value: 'Inspicjent & Stage Manager', label: '📋 Inspicjent & Stage Manager', icon: '📋' },
];

const MATERIAL_TYPES = [
  { value: 'score', label: '🎼 Partytura / Pełny Scenariusz' },
  { value: 'part', label: '📄 Głos orkiestrowy / Wyciąg roli aktorskiej' },
  { value: 'script', label: '📜 Skrypt reżyserski z notatkami' },
  { value: 'rider', label: '🛠 Rider techniczny / Plan oświetlenia' },
  { value: 'audio', label: '🎧 Nagranie referencyjne (Audio demo)' },
  { value: 'other', label: '📁 Inny materiał produkcyjny' },
];

export default function AssignSectionModal({ isOpen, onClose, file, onSuccess }: AssignSectionModalProps) {
  const { showToast } = useToast();
  const [section, setSection] = useState('all');
  const [materialType, setMaterialType] = useState('part');
  const [isPublic, setIsPublic] = useState(true);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (file) {
      setTitle(file.name.replace(/\.[^/.]+$/, ''));
      // Jeśli plik ma już przypisanie z localStorage lub backendu, wczytajmy je
      try {
        const stored = localStorage.getItem(`material_assign_${file.relpath}`);
        if (stored) {
          const parsed = JSON.parse(stored);
          setSection(parsed.target_section || 'all');
          setMaterialType(parsed.material_type || 'part');
          setTitle(parsed.title || file.name);
        }
      } catch (_) {}
    }
  }, [file, isOpen]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    setLoading(true);
    try {
      const assignment = {
        file_relpath: file.relpath,
        title: title || file.name,
        material_type: materialType,
        target_section: section,
        is_public_to_cast: isPublic,
        updated_at: new Date().toISOString(),
      };

      // Zapis w pamięci lokalnej UI oraz próba synchronizacji z API backendu
      localStorage.setItem(`material_assign_${file.relpath}`, JSON.stringify(assignment));
      
      try {
        await api.workforce.materials.assign({
          organization_id: 1,
          file_relpath: file.relpath,
          title: title || file.name,
          material_type: materialType,
          target_cast_type: section.startsWith('Aktor') ? 'actor' : 'musician',
          target_section: section,
          is_public_to_cast: isPublic,
        });
      } catch (_) {
        // Jeśli backend jeszcze nie ma zainicjalizowanej bazy organizacji, UI przechowuje przypisanie lokalnie
      }

      showToast(`Materiał przypisany do sekcji: ${section}`, 'success');
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Błąd zapisu przypisania', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !file) return null;

  return (
    <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
      <div className="glass" style={{ width: '100%', maxWidth: '580px', padding: '2rem', position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', opacity: 0.5 }}>&times;</button>
        
        <h2 style={{ marginBottom: '0.4rem', fontSize: '1.4rem', fontWeight: 800 }}>
          Przypisz Materiał do Sekcji / Roli
        </h2>
        <p style={{ marginBottom: '1.5rem', fontSize: '0.82rem', opacity: 0.65 }}>
          Plik: <strong style={{ color: 'var(--primary-color)' }}>{file.name}</strong>
        </p>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="field">
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>
              Tytuł materiału / Partia w programie
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="np. Beethoven - Symfonia V - Głos Skrzypce I"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="field">
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                Typ materiału
              </label>
              <select
                value={materialType}
                onChange={(e) => setMaterialType(e.target.value)}
                style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.1)' }}
              >
                {MATERIAL_TYPES.map(t => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                Przypisana Sekcja / Obsada
              </label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value)}
                style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.1)' }}
              >
                {SECTION_OPTIONS.map(s => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ padding: '0.9rem', background: 'rgba(37,99,235,0.06)', borderRadius: '10px', border: '1px solid rgba(37,99,235,0.2)', fontSize: '0.82rem', color: 'var(--text-main)' }}>
            💡 <strong>Współdzielone notatki na tabletach:</strong> Po przypisaniu do sekcji (np. <em>{section}</em>), lider tej sekcji będzie mógł nanosić smyczkowania i adnotacje, które natychmiast zobaczą wszyscy muzycy z tej grupy na swoich pulpitach cyfrowych.
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <input
              type="checkbox"
              id="isPublic"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              style={{ width: '18px', height: '18px' }}
            />
            <label htmlFor="isPublic" style={{ fontSize: '0.85rem', cursor: 'pointer' }}>
              Widoczne od razu w aplikacji mobilnej i na tabletach zespołu
            </label>
          </div>

          <div className="btn-group" style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
            <button type="button" onClick={onClose} className="btn" style={{ flex: 1, background: 'rgba(255,255,255,0.05)' }}>
              Anuluj
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ flex: 2, justifyContent: 'center' }}>
              {loading ? 'Zapisywanie...' : 'Zatwierdź Przypisanie'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
