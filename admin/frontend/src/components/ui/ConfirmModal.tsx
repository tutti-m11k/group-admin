'use client';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  title: string;
  message: string;
  confirmText?: string;
  confirmColor?: string;
}

export default function ConfirmModal({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title, 
  message, 
  confirmText = 'Potwierdź',
  confirmColor = 'var(--error)'
}: ConfirmModalProps) {
  if (!isOpen) return null;

  const handleConfirm = async () => {
    await onConfirm();
    onClose();
  };

  return (
    <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem' }}>
      <div className="glass" style={{ width: '100%', maxWidth: '400px', padding: '2rem', position: 'relative', textAlign: 'center' }}>
        <h2 style={{ marginBottom: '1rem', fontSize: '1.25rem' }}>{title}</h2>
        <p style={{ marginBottom: '2rem', opacity: 0.8, lineHeight: '1.5' }}>{message}</p>
        
        <div className="btn-group" style={{ display: 'flex', gap: '1rem' }}>
          <button onClick={onClose} className="btn" style={{ flex: 1, background: 'rgba(0,0,0,0.05)' }}>Anuluj</button>
          <button 
            onClick={handleConfirm} 
            className="btn" 
            style={{ flex: 1, background: confirmColor, color: 'white', justifyContent: 'center' }}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
