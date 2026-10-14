'use client';

import { useState, useEffect } from 'react';
import { api } from '@/utils/api';
import { useToast } from '@/context/ToastContext';
import WorkerModal from './WorkerModal';
import MailingModal from '../placowki/MailingModal';
import ConfirmModal from '@/components/ui/ConfirmModal';
import Tooltip from '@/components/ui/Tooltip';

export default function WorkersPage() {
  const [workers, setWorkers] = useState<any[]>([]);
  const [memberships, setMemberships] = useState<Record<number, { organization: string; role: string }[]>>({});
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();
  
  // Modals state
  const [isWorkerModalOpen, setIsWorkerModalOpen] = useState(false);
  const [isMailingModalOpen, setIsMailingModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<any>(null);
  const [mailingTarget, setMailingTarget] = useState<any>(null); // null means "All"
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [workersData, organizations] = await Promise.all([
        api.workers.list(),
        api.workforce.organizations.list(),
      ]);
      const memberRows = await Promise.all(organizations.map((org: any) =>
        api.workforce.organizations.members(org.id).then((rows: any[]) => rows.map(row => ({ ...row, organization: org.name }))).catch(() => [])
      ));
      const byAdmin: Record<number, { organization: string; role: string }[]> = {};
      memberRows.flat().filter((row: any) => row.admin_id && row.is_active).forEach((row: any) => {
        (byAdmin[row.admin_id] ||= []).push({ organization: row.organization, role: row.role });
      });
      setWorkers(workersData);
      setMemberships(byAdmin);
    } catch (err: any) {
      showToast(err.message || 'Błąd ładowania pracowników', 'error');
    } finally {
      setLoading(false);
    }
  };


  const handleSaveWorker = async (data: any) => {
    if (editingWorker) {
      await api.workers.update(editingWorker.id, data);
      showToast('Zaktualizowano dane pracownika.', 'success');
    } else {
      await api.workers.add(data);
      showToast('Dodano nowego pracownika!', 'success');
    }
    loadData();
  };

  const handleDeleteWorker = async () => {
    if (deletingId) {
      await api.workers.delete(deletingId);
      showToast('Pracownik został usunięty.', 'success');
      loadData();
    }
  };

  const handleRemindPassword = async (email: string) => {
    try {
      await api.workers.remindPassword(email);
      showToast('Kod resetu hasła został wysłany na e-mail pracownika.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Błąd wysyłki kodu', 'error');
    }
  };

  const handleSendMail = async (subject: string, message: string, attachments?: File[]) => {
    if (mailingTarget === 'all') {
      await api.workers.sendMailToAll({ subject, message, attachments });
    } else {
      await api.workers.sendMail(mailingTarget.id, { subject, message, attachments });
    }
    showToast('Wiadomość została wysłana.', 'success');
  };

  if (loading && workers.length === 0) {
    return (
      <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <p>Ładowanie pracowników...</p>
      </div>
    );
  }

  return (
    <main className="container">
      <header className="page-header" style={{ marginBottom: '3rem' }}>
        <div>
          <h1 style={{ fontWeight: 800 }}>Zespół <span style={{ color: 'var(--primary-color)' }}>biura</span></h1>
          <p style={{ opacity: 0.6, fontSize: '0.9rem' }}>Konta dostępowe do panelu oraz ich role w organizacjach.</p>
        </div>
        <div className="btn-group">
          <button 
            className="btn btn-accent" 
            onClick={() => { setMailingTarget('all'); setIsMailingModalOpen(true); }}
          >
            Wiadomość do zespołu
          </button>
          <button 
            className="btn btn-primary"
            onClick={() => { setEditingWorker(null); setIsWorkerModalOpen(true); }}
          >
            + Dodaj Pracownika
          </button>
        </div>
      </header>

      {/* TABELA */}
      <section className="table-container shadow-premium glass" style={{ padding: '0', overflow: 'hidden' }}>
        <table className="responsive-table" style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, textAlign: 'left' }}>
          <thead>
            <tr style={{ background: 'rgba(0,0,0,0.03)', borderBottom: '1px solid var(--card-border)' }}>
              <th style={thStyle}>Pracownik</th>
              <th style={thStyle}>Email</th>
              <th style={thStyle}>Organizacja i rola</th>
              <th style={thStyle}>Rola</th>
              <th style={{ ...thStyle, textAlign: 'right', paddingRight: '1.5rem' }}>Akcje</th>
            </tr>
          </thead>
          <tbody>
            {workers.map(worker => (
              <tr key={worker.id} className="table-row-hover" style={{ borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
                <td data-label="Pracownik" style={tdStyle}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ 
                      width: '38px', height: '38px', borderRadius: '12px', 
                      background: worker.role === 'superadmin' ? 'var(--accent-pink)' : 'var(--primary-color)', 
                      color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', 
                      fontWeight: 800, fontSize: '0.9rem', boxShadow: '0 4px 10px rgba(0,0,0,0.1)' 
                    }}>
                      {(worker.name?.[0] || worker.email[0]).toUpperCase()}
                    </div>
                    <div>
                      <span style={{ fontWeight: 700, display: 'block' }}>{worker.name || 'Pracownik bez nazwy'}</span>
                    </div>
                  </div>
                </td>
                <td data-label="Email" style={tdStyle}>{worker.email}</td>
                <td data-label="Organizacja" style={tdStyle}>
                  {(memberships[worker.id] || []).length === 0 ? <span style={{ opacity: 0.5 }}>{worker.role === 'worker' ? 'Brak przypisania' : 'Zespół platformy'}</span> : memberships[worker.id].map(item => (
                    <div key={item.organization} style={{ fontSize: '0.85rem' }}>
                      <strong>{item.organization}</strong> <span style={{ opacity: 0.6 }}>· {MEMBER_ROLES[item.role] || item.role}</span>
                    </div>
                  ))}
                </td>
                <td data-label="Rola" style={tdStyle}>
                  <span style={{ 
                    fontSize: '0.75rem', 
                    fontWeight: 800, 
                    textTransform: 'uppercase',
                    color: worker.role === 'superadmin' ? 'var(--accent-pink)' : 'var(--primary-color)',
                    background: worker.role === 'superadmin' ? 'rgba(99, 102, 241,0.1)' : 'rgba(37, 99, 235,0.1)',
                    padding: '0.3rem 0.6rem',
                    borderRadius: '6px'
                  }}>
                    {PANEL_ROLES[worker.role] || 'Organizacja'}
                  </span>
                </td>
                <td data-label="Akcje" style={{ ...tdStyle, textAlign: 'right', paddingRight: '1.5rem' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                    <Tooltip content="Wyślij wiadomość">
                      <button onClick={() => { setMailingTarget(worker); setIsMailingModalOpen(true); }} className="btn-icon" style={{ background: 'rgba(37, 99, 235,0.08)', color: 'var(--primary-color)', border: 'none', width: '36px', height: '36px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                      </button>
                    </Tooltip>
                    <Tooltip content="Resetuj hasło">
                      <button onClick={() => handleRemindPassword(worker.email)} className="btn-icon" style={{ background: 'rgba(255,171,0,0.08)', color: 'var(--warning)', border: 'none', width: '36px', height: '36px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                      </button>
                    </Tooltip>
                    <Tooltip content="Edytuj">
                      <button onClick={() => { setEditingWorker(worker); setIsWorkerModalOpen(true); }} className="btn-icon" style={{ background: 'rgba(30,136,229,0.08)', color: 'var(--secondary-color)', border: 'none', width: '36px', height: '36px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                      </button>
                    </Tooltip>
                    <Tooltip content="Usuń">
                      <button onClick={() => { setDeletingId(worker.id); setIsDeleteModalOpen(true); }} className="btn-icon" style={{ background: 'rgba(255,23,68,0.08)', color: 'var(--error)', border: 'none', width: '36px', height: '36px', borderRadius: '10px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                      </button>
                    </Tooltip>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <WorkerModal 
        isOpen={isWorkerModalOpen} 
        onClose={() => setIsWorkerModalOpen(false)} 
        onSave={handleSaveWorker} 
        initialData={editingWorker}
      />

      <MailingModal 
        isOpen={isMailingModalOpen} 
        onClose={() => setIsMailingModalOpen(false)} 
        onSend={handleSendMail} 
        targetName={mailingTarget === 'all' ? 'Cały zespół biura' : mailingTarget?.email} 
      />

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDeleteWorker}
        title="Usuń Konto Pracownika"
        message="Czy na pewno chcesz usunąć to konto? Pracownik straci całkowity dostęp do panelu administracyjnego."
        confirmText="Usuń"
      />
    </main>
  );
}

const PANEL_ROLES: Record<string, string> = {
  superadmin: 'Pełny dostęp',
  support_agent: 'Wsparcie platformy',
  finance: 'Finanse platformy',
  worker: 'Organizacja',
};

const MEMBER_ROLES: Record<string, string> = {
  owner: 'właściciel',
  manager: 'manager produkcji',
  section_leader: 'lider sekcji',
  finance: 'finanse',
  member: 'członek',
};

const thStyle: React.CSSProperties = {
  padding: '1.25rem 1rem',
  fontSize: '0.75rem',
  fontWeight: 800,
  opacity: 0.5,
  textTransform: 'uppercase',
  letterSpacing: '0.05em'
};

const tdStyle: React.CSSProperties = {
  padding: '1.25rem 1rem',
  fontSize: '0.95rem',
  verticalAlign: 'middle'
};
