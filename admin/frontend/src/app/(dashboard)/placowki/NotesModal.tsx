'use client';

import { useState, useEffect } from 'react';
import { api } from '@/utils/api';
import { useToast } from '@/context/ToastContext';

interface NotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  facility: any;
}

export default function NotesModal({ isOpen, onClose, facility }: NotesModalProps) {
  const [notes, setNotes] = useState<any[]>([]);
  const [newNote, setNewNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (facility && isOpen) {
      loadNotes();
    }
  }, [facility, isOpen]);

  const loadNotes = async () => {
    if (!facility) return;
    setLoading(true);
    try {
      const data = await api.facilities.listNotes(facility.id);
      setNotes(data);
    } catch (err: any) {
      showToast('Błąd pobierania notatek', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    setSubmitting(true);
    try {
      await api.facilities.addNote(facility.id, newNote.trim());
      showToast('Dodano notatkę', 'success');
      setNewNote('');
      loadNotes();
    } catch (err: any) {
      showToast(err.message || 'Błąd dodawania notatki', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || !facility) return null;

  return (
    <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
      <div className="glass" style={{ width: '100%', maxWidth: '600px', padding: '2rem', position: 'relative', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', opacity: 0.5 }}>&times;</button>
        
        <h2 style={{ marginBottom: '0.5rem', fontSize: '1.4rem', fontWeight: 800 }}>Notatki sali</h2>
        <p style={{ fontSize: '0.9rem', opacity: 0.7, marginBottom: '1.5rem' }}>{facility.name} ({facility.code})</p>

        <form onSubmit={handleAddNote} style={{ marginBottom: '1.5rem', display: 'flex', gap: '0.75rem' }}>
          <input
            type="text"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Wpisz nową notatkę dla zespołu..."
            style={{ flex: 1, padding: '0.75rem', borderRadius: '10px', border: '1px solid rgba(0,0,0,0.1)' }}
          />
          <button type="submit" className="btn btn-primary" disabled={submitting || !newNote.trim()} style={{ whiteSpace: 'nowrap' }}>
            {submitting ? 'Dodawanie...' : '+ Dodaj Notatkę'}
          </button>
        </form>

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem', paddingRight: '0.5rem' }}>
          {loading ? (
            <p style={{ textAlign: 'center', opacity: 0.5 }}>Ładowanie notatek...</p>
          ) : notes.length === 0 ? (
            <p style={{ textAlign: 'center', opacity: 0.5, padding: '2rem' }}>Brak notatek dla tej sali.</p>
          ) : (
            notes.map((n) => (
              <div key={n.id} style={{ background: 'rgba(0,0,0,0.03)', padding: '1rem', borderRadius: '12px', border: '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', fontSize: '0.8rem', opacity: 0.6 }}>
                  <span style={{ fontWeight: 700 }}>{n.author_name}</span>
                  <span>{new Date(n.created_at).toLocaleString('pl-PL')}</span>
                </div>
                <p style={{ fontSize: '0.95rem', lineHeight: 1.4, whiteSpace: 'pre-wrap' }}>{n.content}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
