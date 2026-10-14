'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';

import { useToast } from '@/context/ToastContext';
import { api } from '@/utils/api';
import { formatDateTime } from '@/utils/format';

export type Invitation = {
  id: number;
  organization: { id: number; name: string; city?: string | null };
  role: string;
  status: 'pending' | 'accepted' | 'declined' | 'revoked' | 'expired';
  message?: string | null;
  expires_at: string;
  created_at: string;
  email?: string | null;
  user_id?: number | null;
  invitee_name?: string | null;
  responded_at?: string | null;
};

const STATUS_LABELS: Record<Invitation['status'], string> = {
  pending: 'Oczekuje',
  accepted: 'Przyjęte',
  declined: 'Odrzucone',
  revoked: 'Unieważnione',
  expired: 'Wygasło',
};

const STATUS_COLORS: Record<Invitation['status'], string> = {
  pending: 'var(--primary-color)',
  accepted: 'var(--success)',
  declined: 'var(--error)',
  revoked: 'var(--foreground)',
  expired: 'var(--warning)',
};

const ROLE_LABELS: Record<string, string> = { member: 'Muzyk', section_leader: 'Lider sekcji' };

const fieldStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.78rem 0.9rem',
  borderRadius: '10px',
  border: '1px solid var(--card-border)',
  background: 'var(--card-bg)',
  color: 'inherit',
};

type Props = {
  organizationId: number | null;
  organizationName?: string;
  // Zmienia się po zaproszeniu z wyszukiwarki, żeby lista się odświeżyła.
  refreshKey?: number;
};

export default function InvitationsPanel({ organizationId, organizationName, refreshKey = 0 }: Props) {
  const { showToast } = useToast();
  const [rows, setRows] = useState<Invitation[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [form, setForm] = useState({ email: '', role: 'member' as 'member' | 'section_leader', message: '' });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [revokingId, setRevokingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (!organizationId) {
      setRows([]);
      return;
    }
    setLoading(true);
    try {
      setRows(await api.workforce.invitations.list(organizationId, statusFilter || undefined));
    } catch (error) {
      setRows([]);
      showToast(error instanceof Error ? error.message : 'Nie udało się wczytać zaproszeń.', 'error');
    } finally {
      setLoading(false);
    }
  }, [organizationId, statusFilter, showToast]);

  useEffect(() => { load(); }, [load, refreshKey]);

  const invite = async (event: FormEvent) => {
    event.preventDefault();
    if (!organizationId) return;
    setSaving(true);
    try {
      await api.workforce.invitations.create(organizationId, {
        email: form.email.trim(),
        role: form.role,
        message: form.message.trim() || undefined,
      });
      setForm({ email: '', role: 'member', message: '' });
      showToast(`Wysłano zaproszenie na ${form.email.trim()}.`, 'success');
      await load();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się wysłać zaproszenia.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const revoke = async (row: Invitation) => {
    if (!organizationId) return;
    setRevokingId(row.id);
    try {
      await api.workforce.invitations.revoke(organizationId, row.id);
      showToast('Zaproszenie zostało unieważnione.', 'success');
      await load();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się unieważnić zaproszenia.', 'error');
    } finally {
      setRevokingId(null);
    }
  };

  if (!organizationId) {
    return (
      <section className="glass" style={{ padding: '2.5rem', borderRadius: '16px', textAlign: 'center' }}>
        <h2>Wybierz organizację</h2>
        <p style={{ opacity: .65, marginTop: '.5rem' }}>Zaproszenia wysyłasz w imieniu wybranej organizacji.</p>
      </section>
    );
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', alignItems: 'start' }}>
      <section className="glass" style={{ padding: '1.35rem', borderRadius: '16px' }}>
        <h2 style={{ fontSize: '1.15rem' }}>Zaproś muzyka</h2>
        <p style={{ opacity: .6, fontSize: '.86rem', margin: '.3rem 0 1rem' }}>
          Wyślemy e-mail z linkiem do aplikacji. Jeśli osoba nie ma jeszcze konta, zaproszenie pojawi się po rejestracji na ten adres. Link jest ważny 14 dni.
        </p>
        <form onSubmit={invite} style={{ display: 'grid', gap: '.75rem' }}>
          <input required type="email" style={fieldStyle} placeholder="adres@e-mail.pl" value={form.email} onChange={event => setForm(value => ({ ...value, email: event.target.value }))} />
          <select style={fieldStyle} value={form.role} onChange={event => setForm(value => ({ ...value, role: event.target.value as 'member' | 'section_leader' }))}>
            <option value="member">Muzyk</option>
            <option value="section_leader">Lider sekcji</option>
          </select>
          <textarea style={{ ...fieldStyle, minHeight: '90px', resize: 'vertical' }} maxLength={2000} placeholder={`Wiadomość od ${organizationName || 'organizacji'} (opcjonalnie)`} value={form.message} onChange={event => setForm(value => ({ ...value, message: event.target.value }))} />
          <button disabled={saving} className="btn btn-primary">{saving ? 'Wysyłanie…' : 'Wyślij zaproszenie'}</button>
        </form>
      </section>

      <section className="glass" style={{ padding: '1.35rem', borderRadius: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          <h2 style={{ fontSize: '1.15rem' }}>Wysłane zaproszenia</h2>
          <select style={{ ...fieldStyle, width: 'auto' }} value={statusFilter} onChange={event => setStatusFilter(event.target.value)} aria-label="Filtr statusu">
            <option value="">Wszystkie</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div style={{ display: 'grid', gap: '.6rem' }}>
          {rows.map(row => (
            <article key={row.id} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '.9rem 1rem', borderRadius: '12px', background: 'rgba(0,0,0,.03)', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong style={{ overflowWrap: 'anywhere' }}>{row.invitee_name || row.email || `Konto #${row.user_id}`}</strong>
                <div style={{ fontSize: '.8rem', opacity: .65 }}>
                  {row.invitee_name && row.email ? `${row.email} · ` : ''}{ROLE_LABELS[row.role] || row.role} · wysłane {formatDateTime(row.created_at)}
                </div>
                <div style={{ fontSize: '.76rem', opacity: .55 }}>
                  {row.status === 'pending' ? `Ważne do ${formatDateTime(row.expires_at)}` : row.responded_at ? `Zmiana statusu ${formatDateTime(row.responded_at)}` : `Wygasło ${formatDateTime(row.expires_at)}`}
                </div>
              </div>
              <span style={{ fontSize: '.76rem', fontWeight: 800, textTransform: 'uppercase', color: STATUS_COLORS[row.status], opacity: row.status === 'revoked' ? .5 : 1 }}>{STATUS_LABELS[row.status]}</span>
              {row.status === 'pending' && (
                <button type="button" onClick={() => revoke(row)} disabled={revokingId === row.id} className="btn" style={{ fontSize: '.75rem', padding: '.35rem .65rem', background: 'rgba(239, 68, 68, 0.08)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.25)' }}>
                  {revokingId === row.id ? 'Unieważnianie…' : 'Unieważnij'}
                </button>
              )}
            </article>
          ))}
          {!loading && rows.length === 0 && <p style={{ opacity: .6 }}>{statusFilter ? 'Brak zaproszeń o tym statusie.' : 'Nie wysłano jeszcze żadnych zaproszeń.'}</p>}
          {loading && <p style={{ opacity: .6 }}>Wczytywanie…</p>}
        </div>
      </section>
    </div>
  );
}
