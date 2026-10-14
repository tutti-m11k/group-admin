'use client';

import { useState, useEffect } from 'react';

interface WorkerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
  initialData?: any;
  cities?: string[];
}

export default function WorkerModal({ isOpen, onClose, onSave, initialData, cities = [] }: WorkerModalProps) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'worker',
    city: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || '',
        email: initialData.email || '',
        password: '', // Hasło nie jest zwracane z API
        role: initialData.role || 'worker',
        city: initialData.city || ''
      });
    } else {
      setFormData({
        name: '',
        email: '',
        password: '',
        role: 'worker',
        city: cities.length > 0 ? cities[0] : ''
      });
    }
    setError(null);
  }, [initialData, isOpen, cities]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload = { ...formData };
      if (initialData && !payload.password) {
        delete (payload as any).password;
      }
      await onSave(payload);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Wystąpił nieoczekiwany błąd podczas zapisywania.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
      <div className="glass" style={{ width: '100%', maxWidth: '600px', padding: '2.5rem', position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1.25rem', right: '1.25rem', background: 'none', border: 'none', fontSize: '1.75rem', cursor: 'pointer', opacity: 0.3 }}>&times;</button>
        
        <h2 style={{ marginBottom: '2rem', fontSize: '1.75rem', fontWeight: 800 }}>
          {initialData ? 'Edytuj Dane Pracownika' : 'Dodaj Nowego Pracownika'}
        </h2>
        
        {error && (
          <div style={{ background: 'rgba(255,23,68,0.1)', color: 'var(--error)', padding: '1rem', borderRadius: 'var(--radius-sm)', marginBottom: '1.5rem', fontSize: '0.85rem', fontWeight: 600, border: '1px solid rgba(255,23,68,0.2)' }}>
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="field">
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', marginBottom: '0.5rem', opacity: 0.7 }}>Imię i Nazwisko</label>
            <input 
              type="text" 
              value={formData.name} 
              onChange={(e) => setFormData({ ...formData, name: e.target.value })} 
              required 
              placeholder="np. Jan Kowalski"
            />
          </div>

          <div className="field">
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', marginBottom: '0.5rem', opacity: 0.7 }}>Adres E-mail</label>
            <input 
              type="email" 
              value={formData.email} 
              onChange={(e) => setFormData({ ...formData, email: e.target.value })} 
              required 
              placeholder="pracownik@groupadmin.pl"
            />
          </div>
          
          <div className="field">
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', marginBottom: '0.5rem', opacity: 0.7 }}>
              {initialData ? 'Hasło (zostaw puste, aby nie zmieniać)' : 'Hasło Dostępu'}
            </label>
            <input 
              type="password" 
              value={formData.password} 
              onChange={(e) => setFormData({ ...formData, password: e.target.value })} 
              required={!initialData} 
              placeholder="••••••••"
            />
          </div>
          
          <div className="grid-stack">
            <div className="field">
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '800', marginBottom: '0.6rem', opacity: 0.7 }}>Uprawnienia w panelu</label>
              <div style={{ display: 'flex', gap: '1rem', background: 'rgba(0,0,0,0.03)', padding: '0.4rem', borderRadius: '12px' }}>
                <button 
                  type="button" 
                  onClick={() => setFormData({ ...formData, role: 'worker' })}
                  style={{ 
                    flex: 1, padding: '0.6rem', borderRadius: '10px', border: 'none', cursor: 'pointer',
                    fontSize: '0.8rem', fontWeight: 700, transition: 'all 0.2s',
                    background: formData.role === 'worker' ? 'white' : 'transparent',
                    color: formData.role === 'worker' ? 'var(--primary-color)' : 'inherit',
                    boxShadow: formData.role === 'worker' ? '0 2px 8px rgba(0,0,0,0.05)' : 'none'
                  }}
                >
                  Pracownik
                </button>
                <button 
                  type="button" 
                  onClick={() => setFormData({ ...formData, role: 'superadmin' })}
                  style={{ 
                    flex: 1, padding: '0.6rem', borderRadius: '10px', border: 'none', cursor: 'pointer',
                    fontSize: '0.8rem', fontWeight: 700, transition: 'all 0.2s',
                    background: formData.role === 'superadmin' ? 'white' : 'transparent',
                    color: formData.role === 'superadmin' ? 'var(--accent-pink)' : 'inherit',
                    boxShadow: formData.role === 'superadmin' ? '0 2px 8px rgba(0,0,0,0.05)' : 'none'
                  }}
                >
                  Super Admin
                </button>
              </div>
            </div>
          </div>

          <div className="btn-group" style={{ marginTop: '1.5rem' }}>
            <button type="button" onClick={onClose} className="btn" style={{ flex: 1, background: 'rgba(0,0,0,0.05)' }}>Anuluj</button>
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ flex: 2, justifyContent: 'center', fontSize: '0.9rem' }}>
              {loading ? 'Zapisywanie...' : initialData ? 'Zapisz Zmiany' : 'Utwórz Konto Pracownika'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
