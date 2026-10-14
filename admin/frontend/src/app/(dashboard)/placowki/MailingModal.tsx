'use client';

import { useState } from 'react';
import { useToast } from '@/context/ToastContext';

interface MailingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSend: (subject: string, message: string, attachments?: File[]) => Promise<void>;
  targetName: string; // np. "Wszystkie sale" albo nazwa sali
}

export default function MailingModal({ isOpen, onClose, onSend, targetName }: MailingModalProps) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const { showToast } = useToast();

  const MAX_SIZE_MB = 20;
  const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

  const totalSize = attachments.reduce((sum, f) => sum + f.size, 0);
  const isOverSize = totalSize > MAX_SIZE_BYTES;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newFiles = Array.from(e.target.files || []);
    const updatedAttachments = [...attachments, ...newFiles];
    setAttachments(updatedAttachments);
    
    // Clear the input so same file can be selected again if removed
    e.target.value = '';
  };

  const removeAttachment = (index: number) => {
    setAttachments(attachments.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOverSize) return;
    
    setLoading(true);
    try {
      await onSend(subject, message, attachments.length > 0 ? attachments : undefined);
      setSubject('');
      setMessage('');
      setAttachments([]);
      onClose();
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Błąd wysyłki', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
      <div className="glass" style={{ width: '100%', maxWidth: '600px', padding: '2.5rem', position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', opacity: 0.5 }}>&times;</button>
        
        <h2 style={{ marginBottom: '0.5rem', fontSize: '1.5rem' }}>Nowa Wiadomość</h2>
        <p style={{ marginBottom: '1.5rem', fontSize: '0.9rem' }}>Odbiorca: <strong style={{ color: 'var(--secondary-color)', fontWeight: 800 }}>{targetName}</strong></p>
        
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="field">
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '0.4rem' }}>Temat</label>
            <input 
              type="text" 
              value={subject} 
              onChange={(e) => setSubject(e.target.value)} 
              required 
              placeholder="Wpisz temat wiadomości..."
            />
          </div>
          
          <div className="field">
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '0.4rem' }}>Treść wiadomości</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              placeholder="Treść komunikatu..."
              style={{ minHeight: '150px' }}
            />
          </div>

          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '0.6rem' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600' }}>Załączniki (Max {MAX_SIZE_MB}MB)</label>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: isOverSize ? 'var(--error)' : 'inherit', opacity: totalSize > 0 ? 0.8 : 0.4 }}>
                Suma: {formatSize(totalSize)} / {MAX_SIZE_MB}MB
              </span>
            </div>

            {attachments.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem', maxHeight: '120px', overflowY: 'auto', paddingRight: '0.5rem' }}>
                {attachments.map((file, idx) => (
                  <div key={`${file.name}-${idx}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(0,0,0,0.03)', padding: '0.4rem 0.75rem', borderRadius: '8px', border: '1px solid rgba(0,0,0,0.05)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden' }}>
                      <span style={{ fontSize: '1.2rem' }}>📎</span>
                      <span style={{ fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{file.name}</span>
                      <span style={{ fontSize: '0.7rem', opacity: 0.5 }}>({formatSize(file.size)})</span>
                    </div>
                    <button type="button" onClick={() => removeAttachment(idx)} style={{ background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer', padding: '0.2rem', fontSize: '1.1rem', opacity: 0.6, hover: { opacity: 1 } } as any}>&times;</button>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <input 
                type="file" 
                id="mailing-attachments"
                onChange={handleFileChange} 
                style={{ display: 'none' }}
                multiple
              />
              <label 
                htmlFor="mailing-attachments" 
                className="btn" 
                style={{ 
                  background: 'rgba(0,0,0,0.05)', 
                  padding: '0.5rem 1rem', 
                  fontSize: '0.8rem', 
                  textTransform: 'none',
                  borderRadius: '10px',
                  border: isOverSize ? '1px solid var(--error)' : 'none'
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '0.4rem' }}>
                  <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path>
                </svg>
                {attachments.length > 0 ? 'Dodaj więcej plików' : 'Wybierz pliki'}
              </label>
            </div>
            {isOverSize && (
              <p style={{ color: 'var(--error)', fontSize: '0.75rem', marginTop: '0.5rem', fontWeight: 600 }}>Przekroczono dopuszczalny limit 20MB! Usuń niektóre pliki.</p>
            )}
          </div>

          <div className="btn-group" style={{ marginTop: '1rem' }}>
            <button type="button" onClick={onClose} className="btn" style={{ background: 'rgba(0,0,0,0.05)' }}>Anuluj</button>
            <button type="submit" className="btn btn-primary" disabled={loading || isOverSize}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '0.5rem' }}>
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
              {loading ? 'Wysyłanie...' : 'Wyślij Wiadomość'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
