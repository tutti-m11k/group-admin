'use client';

import { useState, useEffect } from 'react';

interface RenameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRename: (newName: string) => Promise<void>;
  currentName: string;
}

export default function RenameModal({ isOpen, onClose, onRename, currentName }: RenameModalProps) {
  const [newName, setNewName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      // Strip extension for the input field to make it easier for the user
      const dotIndex = currentName.lastIndexOf('.');
      const baseName = dotIndex !== -1 ? currentName.substring(0, dotIndex) : currentName;
      setNewName(baseName);
      setError(null);
    }
  }, [isOpen, currentName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    setLoading(true);
    setError(null);
    try {
      await onRename(newName.trim());
      onClose();
    } catch (err: any) {
      setError(err.message || 'Błąd podczas zmiany nazwy.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
      <div className="glass" style={{ width: '100%', maxWidth: '450px', padding: '2rem', position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', opacity: 0.5 }}>&times;</button>
        
        <h2 style={{ marginBottom: '1.5rem', fontSize: '1.5rem' }}>Zmień Nazwę Pliku</h2>
        
        {error && (
          <div style={{ background: 'rgba(255,23,68,0.1)', color: 'var(--error)', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', marginBottom: '1.25rem', fontSize: '0.85rem', fontWeight: 600, border: '1px solid rgba(255,23,68,0.2)' }}>
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="field">
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '0.4rem' }}>Nowa Nazwa</label>
            <input 
              type="text" 
              value={newName} 
              onChange={(e) => setNewName(e.target.value)} 
              required 
              autoFocus
              placeholder="Wpisz nową nazwę..."
            />
            <p style={{ marginTop: '0.5rem', fontSize: '0.75rem', opacity: 0.5 }}>
              Oryginalne rozszerzenie zostanie zachowane automatycznie.
            </p>
          </div>

          <div className="btn-group" style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
            <button type="button" onClick={onClose} className="btn" style={{ flex: 1, background: 'rgba(0,0,0,0.05)' }}>Anuluj</button>
            <button type="submit" className="btn btn-primary" disabled={loading || !newName.trim()} style={{ flex: 2, justifyContent: 'center' }}>
              {loading ? 'Zapisywanie...' : 'Zapisz Zmiany'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
