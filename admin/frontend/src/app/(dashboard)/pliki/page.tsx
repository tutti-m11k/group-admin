'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { api } from '@/utils/api';
import { useToast } from '@/context/ToastContext';
import Tooltip from '@/components/ui/Tooltip';
import ConfirmModal from '@/components/ui/ConfirmModal';
import UploadModal from './UploadModal';
import RenameModal from './RenameModal';
import NewFolderModal from './NewFolderModal';
import AssignSectionModal from './AssignSectionModal';

type Category = 'any' | 'audio' | 'video' | 'doc' | 'image' | 'other';

const FolderIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"></path>
  </svg>
);

export default function FilesPage() {
  const [materials, setMaterials] = useState<any[]>([]);
  const [folders, setFolders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const { showToast } = useToast();

  // Nawigacja folderów: pusty string = katalog główny
  const [currentPath, setCurrentPath] = useState('');
  const breadcrumbs = useMemo(() => {
    if (!currentPath) return [];
    const segments = currentPath.split('/');
    return segments.map((name, idx) => ({
      name,
      path: segments.slice(0, idx + 1).join('/')
    }));
  }, [currentPath]);

  // Filters
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<Category>('any');

  // Modals
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [isNewFolderModalOpen, setIsNewFolderModalOpen] = useState(false);
  const [isDeleteFolderModalOpen, setIsDeleteFolderModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [assigningFile, setAssigningFile] = useState<any>(null);
  const [selectedFile, setSelectedFile] = useState<any>(null);
  const [deletingPath, setDeletingPath] = useState<string | null>(null);
  const [deletingFolderPath, setDeletingFolderPath] = useState<string | null>(null);

  // Drag & drop
  const MATERIAL_DND_TYPE = 'application/x-material-relpath';
  const [draggingRelpath, setDraggingRelpath] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null); // relpath folderu podświetlonego jako cel
  const [isDraggingFilesOverPage, setIsDraggingFilesOverPage] = useState(false);
  const [isDropUploading, setIsDropUploading] = useState(false);
  const dragCounter = useRef(0);

  const uploadFiles = async (files: File[], folder: string) => {
    setIsDropUploading(true);
    let successCount = 0;
    for (const file of files) {
      try {
        await api.materials.upload(file, folder);
        successCount++;
      } catch (err: any) {
        showToast(`${file.name}: ${err.message || 'błąd wgrywania'}`, 'error');
      }
    }
    setIsDropUploading(false);
    if (successCount > 0) {
      showToast(successCount === 1 ? 'Wgrano plik.' : `Wgrano ${successCount} plików.`, 'success');
      loadMaterials();
    }
  };

  const handleMoveFile = async (relpath: string, destFolder: string) => {
    if (relpath === destFolder) return;
    try {
      await api.materials.move(relpath, destFolder);
      showToast('Plik przeniesiony.', 'success');
      loadMaterials();
    } catch (err: any) {
      showToast(err.message || 'Błąd podczas przenoszenia pliku', 'error');
    }
  };

  // Wspólna obsługa upuszczenia na folder / breadcrumb: albo przenosimy plik z listy,
  // albo (jeśli to pliki z dysku) wgrywamy je od razu do tego folderu.
  const handleDropOnFolder = (destFolder: string) => async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDropTarget(null);
    const relpath = e.dataTransfer.getData(MATERIAL_DND_TYPE);
    if (relpath) {
      await handleMoveFile(relpath, destFolder);
      return;
    }
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await uploadFiles(Array.from(e.dataTransfer.files), destFolder);
    }
  };

  const loadMaterials = async () => {
    setLoading(true);
    try {
      const data = await api.materials.list({
        q: search,
        type: activeCategory,
        page,
        page_size: pageSize,
        path: currentPath
      });
      setMaterials(data.items);
      setFolders(data.folders || []);
      setTotal(data.total);
    } catch (err: any) {
      showToast(err.message || 'Błąd ładowania plików', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMaterials();
  }, [page, activeCategory, currentPath]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadMaterials();
  };

  const openFolder = (path: string) => {
    setSearch('');
    setPage(1);
    setCurrentPath(path);
  };

  const handleCreateFolder = async (name: string) => {
    try {
      await api.materials.createFolder(currentPath, name);
      showToast('Utworzono folder.', 'success');
      loadMaterials();
    } catch (err: any) {
      showToast(err.message || 'Błąd podczas tworzenia folderu', 'error');
      throw err;
    }
  };

  const handleDeleteFolder = async () => {
    if (!deletingFolderPath) return;
    try {
      await api.materials.deleteFolder(deletingFolderPath);
      showToast('Folder został usunięty.', 'success');
      loadMaterials();
    } catch (err: any) {
      showToast(err.message || 'Błąd podczas usuwania folderu', 'error');
    }
  };

  const handleRename = async (newName: string) => {
    if (!selectedFile) return;
    try {
      await api.materials.rename(selectedFile.relpath, newName);
      showToast('Zmieniono nazwę pliku.', 'success');
      loadMaterials();
    } catch (err: any) {
      showToast(err.message || 'Błąd podczas zmiany nazwy pliku', 'error');
      throw err; // Re-throw to keep modal open if needed (though modal handles its own state)
    }
  };

  const handleDelete = async () => {
    if (deletingPath) {
      try {
        await api.materials.delete(deletingPath);
        showToast('Plik został usunięty.', 'success');
        loadMaterials();
      } catch (err: any) {
        showToast(err.message || 'Błąd podczas usuwania pliku', 'error');
      }
    }
  };

  const handleDownload = async (file: any) => {
    try {
      const blob = await api.materials.download(file.relpath);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      showToast(err.message || 'Błąd pobierania pliku', 'error');
    }
  };

  const getFileIcon = (category: string) => {
    switch (category) {
      case 'audio':
        return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>;
      case 'video':
        return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="23 7 16 12 23 17 23 7"></polygon><rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect></svg>;
      case 'image':
        return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>;
      case 'doc':
        return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>;
      default:
        return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><polyline points="13 2 13 9 20 9"></polyline></svg>;
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const categories: { id: Category; label: string }[] = [
    { id: 'any', label: 'Wszystkie' },
    { id: 'audio', label: 'Audio' },
    { id: 'video', label: 'Video' },
    { id: 'doc', label: 'Dokumenty' },
    { id: 'image', label: 'Obrazy' },
    { id: 'other', label: 'Inne' },
  ];

  return (
    <main
      className="container"
      style={{ position: 'relative' }}
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        dragCounter.current += 1;
        setIsDraggingFilesOverPage(true);
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault();
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        dragCounter.current = Math.max(0, dragCounter.current - 1);
        if (dragCounter.current === 0) setIsDraggingFilesOverPage(false);
      }}
      onDrop={(e) => {
        dragCounter.current = 0;
        setIsDraggingFilesOverPage(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          e.preventDefault();
          uploadFiles(Array.from(e.dataTransfer.files), currentPath);
        }
      }}
    >
      {isDraggingFilesOverPage && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 900, background: 'rgba(37, 99, 235,0.08)',
          backdropFilter: 'blur(2px)', border: '3px dashed var(--primary-color)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none'
        }}>
          <div className="glass" style={{ padding: '1.5rem 2.5rem', fontWeight: 700, fontSize: '1.1rem', color: 'var(--primary-color)' }}>
            Upuść pliki, aby wgrać do {currentPath ? `/${currentPath}` : 'katalogu głównego'}
          </div>
        </div>
      )}
      {isDropUploading && (
        <div style={{ position: 'fixed', top: '1.5rem', right: '1.5rem', zIndex: 1100 }} className="glass">
          <div style={{ padding: '0.75rem 1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.85rem', fontWeight: 600 }}>
            <div className="spinner" style={{ width: '16px', height: '16px', border: '2px solid rgba(37, 99, 235,0.2)', borderTopColor: 'var(--primary-color)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }}></div>
            Wgrywanie plików...
          </div>
        </div>
      )}
      <header className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div>
          <h1 style={{ fontWeight: 800 }}>Materiały Produkcyjne, <span style={{ color: 'var(--primary-color)' }}>Nuty & Skrypty</span></h1>
          <p style={{ opacity: 0.65, fontSize: '0.9rem' }}>Cyfrowe partytury, głosy orkiestrowe, scenariusze i ridery techniczne z przypisaniem do sekcji obsady oraz warstwą współdzielonych notatek na tabletach.</p>
        </div>
        <div className="btn-group">
          <button
            className="btn"
            style={{ background: 'rgba(0,0,0,0.05)' }}
            onClick={() => setIsNewFolderModalOpen(true)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              <line x1="12" y1="11" x2="12" y2="17" />
              <line x1="9" y1="14" x2="15" y2="14" />
            </svg>
            Nowy Folder
          </button>
          <button
            className="btn btn-primary"
            onClick={() => setIsUploadModalOpen(true)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            Wgraj Plik
          </button>
        </div>
      </header>

      {/* BREADCRUMB */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '1.5rem', fontSize: '0.9rem', flexWrap: 'wrap' }}>
        <button
          onClick={() => openFolder('')}
          onDragOver={(e) => { e.preventDefault(); setDropTarget(''); }}
          onDragLeave={() => setDropTarget(prev => (prev === '' ? null : prev))}
          onDrop={handleDropOnFolder('')}
          style={{
            display: 'flex', alignItems: 'center', gap: '0.4rem',
            background: dropTarget === '' ? 'rgba(37, 99, 235,0.12)' : 'none',
            border: 'none', cursor: 'pointer', padding: '0.25rem 0.5rem', borderRadius: '8px',
            fontWeight: currentPath ? 600 : 800, color: currentPath ? 'var(--foreground)' : 'var(--primary-color)', opacity: currentPath ? 0.6 : 1
          }}
        >
          <FolderIcon size={16} /> Wszystkie pliki
        </button>
        {breadcrumbs.map((crumb, idx) => (
          <div key={crumb.path} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ opacity: 0.3 }}>/</span>
            <button
              onClick={() => openFolder(crumb.path)}
              onDragOver={(e) => { e.preventDefault(); setDropTarget(crumb.path); }}
              onDragLeave={() => setDropTarget(prev => (prev === crumb.path ? null : prev))}
              onDrop={handleDropOnFolder(crumb.path)}
              style={{
                background: dropTarget === crumb.path ? 'rgba(37, 99, 235,0.12)' : 'none',
                border: 'none', cursor: 'pointer', padding: '0.25rem 0.5rem', borderRadius: '8px',
                fontWeight: idx === breadcrumbs.length - 1 ? 800 : 600, color: idx === breadcrumbs.length - 1 ? 'var(--primary-color)' : 'var(--foreground)', opacity: idx === breadcrumbs.length - 1 ? 1 : 0.6
              }}
            >
              {crumb.name}
            </button>
          </div>
        ))}
      </div>

      {/* FILTRY I KATEGORIE */}
      <div style={{ marginBottom: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', overflowX: 'auto', paddingBottom: '0.5rem', scrollbarWidth: 'none' }}>
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => { setActiveCategory(cat.id); setPage(1); }}
              style={{
                padding: '0.6rem 1.25rem',
                borderRadius: '50px',
                border: 'none',
                background: activeCategory === cat.id ? 'var(--primary-color)' : 'rgba(255,255,255,0.7)',
                color: activeCategory === cat.id ? 'white' : 'var(--foreground)',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'all 0.2s ease',
                boxShadow: activeCategory === cat.id ? '0 4px 12px rgba(37, 99, 235,0.3)' : '0 2px 6px rgba(0,0,0,0.05)',
                backdropFilter: 'blur(10px)'
              }}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearch} className="glass search-bar">
          <input
            type="text"
            placeholder="Szukaj plików po nazwie..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" style={{ padding: '0.6rem 1.5rem', borderRadius: '50px' }}>
            Szukaj
          </button>
        </form>
      </div>

      {/* FOLDERY */}
      {folders.length > 0 && (
        <div style={{ marginBottom: '2rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '1rem' }}>
          {folders.map(folder => (
            <div
              key={folder.relpath}
              className="glass"
              onClick={() => openFolder(folder.relpath)}
              onDragOver={(e) => { e.preventDefault(); setDropTarget(folder.relpath); }}
              onDragLeave={() => setDropTarget(prev => (prev === folder.relpath ? null : prev))}
              onDrop={handleDropOnFolder(folder.relpath)}
              style={{
                padding: '1.25rem', borderRadius: 'var(--radius-md)', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: '0.75rem', position: 'relative',
                transition: 'all 0.15s ease',
                outline: dropTarget === folder.relpath ? '2px solid var(--primary-color)' : 'none',
                background: dropTarget === folder.relpath ? 'rgba(37, 99, 235,0.08)' : undefined
              }}
            >
              <div style={{
                width: '40px', height: '40px', borderRadius: '12px', flexShrink: 0,
                background: 'rgba(37, 99, 235,0.1)', color: 'var(--primary-color)',
                display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}>
                <FolderIcon size={20} />
              </div>
              <span style={{ fontWeight: 700, fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={folder.name}>
                {folder.name}
              </span>
              <button
                onClick={(e) => { e.stopPropagation(); setDeletingFolderPath(folder.relpath); setIsDeleteFolderModalOpen(true); }}
                title="Usuń folder (musi być pusty)"
                style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', background: 'none', border: 'none', cursor: 'pointer', opacity: 0.3, padding: '0.25rem', lineHeight: 0 }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* LISTA PLIKÓW */}
      <section className="table-container shadow-premium glass" style={{ padding: '0', overflow: 'hidden' }}>
        <table className="responsive-table" style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, textAlign: 'left' }}>
          <thead>
            <tr style={{ background: 'rgba(0,0,0,0.03)', borderBottom: '1px solid var(--card-border)' }}>
              <th style={thStyle}>Nazwa Materiału</th>
              <th style={thStyle}>Sekcja / Obsada</th>
              <th style={thStyle}>Rozmiar</th>
              <th style={thStyle}>Data Dodania</th>
              <th style={{ ...thStyle, textAlign: 'right', paddingRight: '2rem' }}>Akcje</th>
            </tr>
          </thead>
          <tbody>
            {loading && materials.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '8rem', textAlign: 'center', opacity: 0.5 }}>
                  <div className="spinner" style={{ margin: '0 auto 1rem', width: '30px', height: '30px', border: '3px solid rgba(37, 99, 235,0.1)', borderTopColor: 'var(--primary-color)', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                  Ładowanie zasobów...
                </td>
              </tr>
            ) : materials.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '8rem', textAlign: 'center', opacity: 0.5 }}>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}><FolderIcon size={48} /></div>
                  Nie znaleziono żadnych plików w tej kategorii.
                </td>
              </tr>
            ) : (
              materials.map(file => {
                let assignment: any = null;
                try {
                  const stored = typeof window !== 'undefined' ? localStorage.getItem(`material_assign_${file.relpath}`) : null;
                  if (stored) assignment = JSON.parse(stored);
                } catch (_) {}

                return (
                <tr
                  key={file.id}
                  className="table-row-hover"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(MATERIAL_DND_TYPE, file.relpath);
                    e.dataTransfer.effectAllowed = 'move';
                    setDraggingRelpath(file.relpath);
                  }}
                  onDragEnd={() => setDraggingRelpath(null)}
                  style={{
                    borderBottom: '1px solid rgba(0,0,0,0.05)',
                    cursor: 'grab',
                    opacity: draggingRelpath === file.relpath ? 0.4 : 1
                  }}
                >
                  <td data-label="Nazwa" style={tdStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{ 
                        width: '40px', height: '40px', borderRadius: '12px', 
                        background: 'rgba(37, 99, 235,0.1)', color: 'var(--primary-color)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center'
                      }}>
                        {getFileIcon(file.category)}
                      </div>
                      <div style={{ maxWidth: '340px', overflow: 'hidden' }}>
                        <span style={{ fontWeight: 700, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={file.name}>
                          {assignment?.title || file.name}
                        </span>
                        <span style={{ fontSize: '0.7rem', opacity: 0.5 }}>{file.mime}</span>
                      </div>
                    </div>
                  </td>
                  <td data-label="Sekcja" style={tdStyle}>
                    {assignment?.target_section && assignment.target_section !== 'all' ? (
                      <div>
                        <span style={{ 
                          display: 'inline-block',
                          padding: '0.25rem 0.65rem', 
                          borderRadius: '8px', 
                          fontSize: '0.75rem', 
                          fontWeight: 700, 
                          background: 'rgba(37,99,235,0.12)', 
                          color: '#2563eb' 
                        }}>
                          {assignment.target_section}
                        </span>
                        <span style={{ display: 'block', fontSize: '0.7rem', opacity: 0.6, marginTop: '2px' }}>
                          {assignment.material_type === 'score' ? 'Partytura' : assignment.material_type === 'rider' ? 'Rider techniczny' : 'Głos partii'}
                        </span>
                      </div>
                    ) : (
                      <span style={{ 
                        display: 'inline-block',
                        padding: '0.25rem 0.65rem', 
                        borderRadius: '8px', 
                        fontSize: '0.75rem', 
                        fontWeight: 600, 
                        background: 'rgba(255,255,255,0.06)', 
                        opacity: 0.65 
                      }}>
                        🌐 Cała obsada
                      </span>
                    )}
                  </td>
                  <td data-label="Rozmiar" style={tdStyle}>{formatBytes(file.bytes)}</td>
                  <td data-label="Data" style={{ ...tdStyle, opacity: 0.8 }}>
                    {new Date(file.mtime).toLocaleDateString('pl-PL')} 
                    <span style={{ fontSize: '0.8rem', opacity: 0.5, marginLeft: '0.5rem' }}>
                      {new Date(file.mtime).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </td>
                  <td data-label="Akcje" style={{ ...tdStyle, textAlign: 'right', paddingRight: '2rem' }}>
                    <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                      <Tooltip content="Przypisz sekcję / partię">
                        <button 
                          onClick={() => { setAssigningFile(file); setIsAssignModalOpen(true); }}
                          className="btn-icon" 
                          style={{ background: 'rgba(16,185,129,0.12)', color: '#10b981', border: 'none', width: '38px', height: '38px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>
                        </button>
                      </Tooltip>
                      <Tooltip content="Zmień nazwę">
                        <button 
                          onClick={() => { setSelectedFile(file); setIsRenameModalOpen(true); }}
                          className="btn-icon" 
                          style={{ background: 'rgba(30,136,229,0.08)', color: 'var(--secondary-color)', border: 'none', width: '38px', height: '38px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                        </button>
                      </Tooltip>
                      <Tooltip content="Pobierz plik">
                        <button 
                          onClick={() => handleDownload(file)}
                          className="btn-icon" 
                          style={{ background: 'rgba(37, 99, 235,0.08)', color: 'var(--primary-color)', border: 'none', width: '38px', height: '38px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                        </button>
                      </Tooltip>
                      <Tooltip content="Usuń plik">
                        <button 
                          onClick={() => { setDeletingPath(file.relpath); setIsDeleteModalOpen(true); }} 
                          className="btn-icon" 
                          style={{ background: 'rgba(255,23,68,0.08)', color: 'var(--error)', border: 'none', width: '38px', height: '38px', borderRadius: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                        </button>
                      </Tooltip>
                    </div>
                  </td>
                </tr>
                );
              })

            )}
          </tbody>
        </table>
        
        {/* PAGINACJA */}
        {total > pageSize && (
          <div style={{ padding: '1.5rem 2rem', borderTop: '1px solid var(--card-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', opacity: 0.6 }}>Pokazano {(page-1)*pageSize + 1} - {Math.min(page*pageSize, total)} z {total} plików</span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button 
                onClick={() => setPage(p => Math.max(1, p - 1))} 
                disabled={page === 1}
                className="btn" 
                style={{ padding: '0.5rem 1rem', background: 'rgba(0,0,0,0.05)', borderRadius: '10px' }}
              >
                Poprzednia
              </button>
              <button 
                onClick={() => setPage(p => p + 1)} 
                disabled={page * pageSize >= total}
                className="btn" 
                style={{ padding: '0.5rem 1rem', background: 'rgba(0,0,0,0.05)', borderRadius: '10px' }}
              >
                Następna
              </button>
            </div>
          </div>
        )}
      </section>

      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onUploadSuccess={() => { showToast('Wgrano plik pomyślnie!', 'success'); loadMaterials(); }}
        currentFolder={currentPath}
      />

      <RenameModal
        isOpen={isRenameModalOpen}
        onClose={() => setIsRenameModalOpen(false)}
        onRename={handleRename}
        currentName={selectedFile?.name || ''}
      />

      <NewFolderModal
        isOpen={isNewFolderModalOpen}
        onClose={() => setIsNewFolderModalOpen(false)}
        onCreate={handleCreateFolder}
      />

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDelete}
        title="Usuń Plik"
        message="Czy na pewno chcesz usunąć ten plik? Ta operacja jest nieodwracalna."
        confirmText="Usuń"
      />

      <AssignSectionModal
        isOpen={isAssignModalOpen}
        file={assigningFile}
        onClose={() => { setIsAssignModalOpen(false); setAssigningFile(null); }}
        onSuccess={() => loadMaterials()}
      />


      <ConfirmModal
        isOpen={isDeleteFolderModalOpen}
        onClose={() => setIsDeleteFolderModalOpen(false)}
        onConfirm={handleDeleteFolder}
        title="Usuń Folder"
        message="Czy na pewno chcesz usunąć ten folder? Musi być pusty."
        confirmText="Usuń"
      />

      <style jsx>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </main>
  );
}

const thStyle: React.CSSProperties = {
  padding: '1.5rem 1rem',
  fontSize: '0.75rem',
  fontWeight: 800,
  opacity: 0.5,
  textTransform: 'uppercase',
  letterSpacing: '0.08em'
};

const tdStyle: React.CSSProperties = {
  padding: '1.25rem 1rem',
  fontSize: '0.95rem',
  verticalAlign: 'middle'
};
