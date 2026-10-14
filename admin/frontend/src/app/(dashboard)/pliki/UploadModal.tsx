'use client';

import { useState, useRef } from 'react';
import { api } from '@/utils/api';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadSuccess: () => void;
  currentFolder?: string;
}

export default function UploadModal({ isOpen, onClose, onUploadSuccess, currentFolder = '' }: UploadModalProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      setSelectedFile(files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setError(null);
    try {
      await api.materials.upload(selectedFile, currentFolder);
      onUploadSuccess();
      onClose();
      setSelectedFile(null);
    } catch (err: any) {
      setError(err.message || 'Błąd podczas wgrywania pliku.');
    } finally {
      setUploading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
      <div className="glass" style={{ width: '100%', maxWidth: '500px', padding: '2rem', position: 'relative' }}>
        <button onClick={onClose} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', opacity: 0.5 }}>&times;</button>
        
        <h2 style={{ marginBottom: '0.5rem', fontSize: '1.5rem' }}>Wgraj Nowy Plik</h2>
        <p style={{ marginBottom: '1.5rem', fontSize: '0.8rem', opacity: 0.5 }}>
          Lokalizacja: <strong>{currentFolder ? `/${currentFolder}` : '/ (główny katalog)'}</strong>
        </p>

        {error && (
          <div style={{ background: 'rgba(255,23,68,0.1)', color: 'var(--error)', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', marginBottom: '1.25rem', fontSize: '0.85rem', fontWeight: 600, border: '1px solid rgba(255,23,68,0.2)' }}>
            ⚠️ {error}
          </div>
        )}

        <div 
          onClick={() => fileInputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            border: `2px dashed ${isDragging ? 'var(--primary-color)' : 'rgba(0,0,0,0.1)'}`,
            borderRadius: 'var(--radius-md)',
            padding: '3rem 2rem',
            textAlign: 'center',
            cursor: 'pointer',
            background: isDragging ? 'rgba(37, 99, 235,0.05)' : 'rgba(0,0,0,0.02)',
            transition: 'all 0.2s ease',
            marginBottom: '1.5rem'
          }}
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileSelect} 
            style={{ display: 'none' }} 
          />
          
          <div style={{ marginBottom: '1rem' }}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke={isDragging ? 'var(--primary-color)' : 'currentColor'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.5 }}>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>
          
          {selectedFile ? (
            <div>
              <p style={{ fontWeight: 600, color: 'var(--primary-color)' }}>{selectedFile.name}</p>
              <p style={{ fontSize: '0.8rem', opacity: 0.5 }}>{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
            </div>
          ) : (
            <>
              <p style={{ fontWeight: 600, marginBottom: '0.25rem' }}>Kliknij lub przeciągnij plik tutaj</p>
              <p style={{ fontSize: '0.8rem', opacity: 0.5 }}>Audio, Video, PDF, Obrazy (max 100MB)</p>
            </>
          )}
        </div>

        <div className="btn-group" style={{ display: 'flex', gap: '1rem' }}>
          <button type="button" onClick={onClose} className="btn" style={{ flex: 1, background: 'rgba(0,0,0,0.05)' }}>Anuluj</button>
          <button
            onClick={handleUpload}
            className="btn btn-primary" 
            disabled={!selectedFile || uploading} 
            style={{ flex: 2, justifyContent: 'center' }}
          >
            {uploading ? (
              <>
                <div className="spinner" style={{ width: '18px', height: '18px', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: 'white', borderRadius: '50%', animation: 'spin 0.8s linear infinite', marginRight: '0.5rem' }}></div>
                Wgrywanie...
              </>
            ) : 'Rozpocznij Wgrywanie'}
          </button>
        </div>

        <style jsx>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    </div>
  );
}
