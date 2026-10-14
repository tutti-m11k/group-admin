'use client';

import React, { useRef, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { api, API_URL } from '@/utils/api';

interface ImportEventsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImported: () => void;
}

interface ImportError {
  row: number;
  message: string;
}

export default function ImportEventsModal({ isOpen, onClose, onImported }: ImportEventsModalProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState<{ created: number; errors: ImportError[] } | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setSelectedFile(null);
    setResult(null);
    onClose();
  };

  const handleDownloadTemplate = async () => {
    try {
      setIsDownloading(true);
      const response = await fetch(`${API_URL}/admin/events/import-template`);
      if (!response.ok) {
        throw new Error('Błąd pobierania szablonu');
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Szablon_Kalendarz.xlsx';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      showToast(err.message || 'Błąd pobierania szablonu', 'error');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setResult(null);
    setSelectedFile(e.target.files?.[0] || null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      setResult(null);
      setSelectedFile(files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    try {
      setIsUploading(true);
      const res = await api.calendar.importEvents(selectedFile);
      setResult(res);
      if (res.created > 0) {
        onImported();
        showToast(`Zaimportowano ${res.created} ${res.created === 1 ? 'wydarzenie' : 'wydarzeń'}`, 'success');
      }
      if (res.errors?.length > 0 && res.created === 0) {
        showToast('Nie udało się zaimportować żadnego wiersza — sprawdź błędy poniżej', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Błąd importu pliku', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
      <div className="glass" style={{ width: '100%', maxWidth: '520px', padding: '2rem', position: 'relative' }}>
        <button onClick={handleClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'rgba(0,0,0,0.05)', borderRadius: '50%', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', fontSize: '1.2rem', cursor: 'pointer' }}>&times;</button>

        <h2 style={{ marginBottom: '0.5rem', fontSize: '1.4rem', fontWeight: 800 }}>Import kalendarza z Excela</h2>
        <p style={{ marginBottom: '1.5rem', fontSize: '0.85rem', opacity: 0.6 }}>
          Pobierz szablon, uzupełnij go swoimi wydarzeniami (arkusz zawiera też listę kodów sal) i wgraj z powrotem — kalendarz uzupełni się automatycznie.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <button type="button" onClick={handleDownloadTemplate} disabled={isDownloading} className="btn" style={{ background: 'rgba(0,0,0,0.05)', justifyContent: 'center' }}>
            {isDownloading ? 'Pobieranie...' : '⬇ Pobierz szablon (.xlsx)'}
          </button>

          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            style={{
              border: `2px dashed ${isDragging ? 'var(--primary-color)' : 'rgba(0,0,0,0.1)'}`,
              borderRadius: 'var(--radius-md)',
              padding: '2rem',
              textAlign: 'center',
              cursor: 'pointer',
              background: isDragging ? 'rgba(37, 99, 235,0.05)' : 'rgba(0,0,0,0.02)',
              transition: 'all 0.2s ease',
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />

            <div style={{ marginBottom: '0.75rem' }}>
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke={isDragging ? 'var(--primary-color)' : 'currentColor'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.5 }}>
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            </div>

            {selectedFile ? (
              <div>
                <p style={{ fontWeight: 600, color: 'var(--primary-color)' }}>{selectedFile.name}</p>
                <p style={{ fontSize: '0.8rem', opacity: 0.5 }}>{(selectedFile.size / 1024).toFixed(0)} KB</p>
              </div>
            ) : (
              <>
                <p style={{ fontWeight: 600, marginBottom: '0.25rem' }}>Kliknij lub przeciągnij plik tutaj</p>
                <p style={{ fontSize: '0.8rem', opacity: 0.5 }}>Uzupełniony szablon (.xlsx)</p>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={handleUpload}
            disabled={!selectedFile || isUploading}
            className="btn btn-primary"
            style={{ justifyContent: 'center', opacity: !selectedFile ? 0.5 : 1 }}
          >
            {isUploading ? (
              <>
                <div style={{ width: '18px', height: '18px', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: 'white', borderRadius: '50%', animation: 'spin 0.8s linear infinite', marginRight: '0.5rem' }}></div>
                Importowanie...
              </>
            ) : 'Wgraj i zaimportuj'}
          </button>

          {result && (
            <div style={{ marginTop: '0.5rem' }}>
              <p style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '0.5rem' }}>
                Utworzono: {result.created} {result.created === 1 ? 'wydarzenie' : 'wydarzeń'}
                {result.errors.length > 0 && ` · Błędy: ${result.errors.length}`}
              </p>
              {result.errors.length > 0 && (
                <div style={{ maxHeight: '200px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {result.errors.map((err, idx) => (
                    <div key={idx} style={{ fontSize: '0.8rem', background: 'rgba(255,23,68,0.06)', color: 'var(--error)', padding: '0.5rem 0.75rem', borderRadius: '10px' }}>
                      Wiersz {err.row}: {err.message}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <style jsx>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
