'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

import { useToast } from '@/context/ToastContext';
import { api } from '@/utils/api';
import { formatDateTime } from '@/utils/format';

type Organization = { id: number; name: string };
type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
type Ticket = {
  id: number;
  subject: string;
  category: string;
  status: TicketStatus;
  created_at: string;
  updated_at: string;
  message_count: number;
  last_message_at?: string | null;
  awaiting_organization: boolean;
};
type Message = { id: number; author: 'organization' | 'support'; sender_name?: string | null; message: string; created_at: string };
type TicketDetail = Ticket & { messages: Message[] };

const TRIAL_TICKET_SUBJECT = 'Okres próbny – przedłużenie / aktywacja';

const STATUS: Record<TicketStatus, { label: string; color: string }> = {
  OPEN: { label: 'Nowe', color: 'var(--primary-color)' },
  IN_PROGRESS: { label: 'W toku', color: 'var(--warning)' },
  RESOLVED: { label: 'Rozwiązane', color: 'var(--success)' },
  CLOSED: { label: 'Zamknięte', color: 'var(--foreground)' },
};

const CATEGORIES: { value: string; label: string }[] = [
  { value: 'OTHER', label: 'Inne' },
  { value: 'BILLING', label: 'Płatności i abonament' },
  { value: 'EVENTS', label: 'Koncerty i obsada' },
  { value: 'NOTIFICATIONS', label: 'Powiadomienia i e-maile' },
  { value: 'INTEGRATIONS', label: 'Aplikacja mobilna i integracje' },
];

const fieldStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.78rem 0.9rem',
  borderRadius: '10px',
  border: '1px solid var(--card-border)',
  background: 'var(--card-bg)',
  color: 'inherit',
};

const cardStyle: React.CSSProperties = { padding: '1.35rem', borderRadius: '16px' };

export default function SupportPage() {
  const { showToast } = useToast();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState<number | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selected, setSelected] = useState<TicketDetail | null>(null);
  const [composing, setComposing] = useState(false);
  const [form, setForm] = useState({ subject: '', category: 'OTHER', message: '' });
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const categoryLabel = useMemo(() => Object.fromEntries(CATEGORIES.map(row => [row.value, row.label])), []);

  useEffect(() => {
    const init = async () => {
      try {
        const rows: Organization[] = await api.workforce.organizations.list();
        const params = new URLSearchParams(window.location.search);
        const requested = Number(params.get('organizationId')) || null;
        setOrganizations(rows);
        setOrganizationId(rows.find(row => row.id === requested)?.id || rows[0]?.id || null);
        // Przycisk w bannerze trialu otwiera formularz z gotowym tematem.
        if (params.get('new') === 'trial') {
          setForm({ subject: TRIAL_TICKET_SUBJECT, category: 'BILLING', message: '' });
          setComposing(true);
        } else if (params.get('new')) {
          setComposing(true);
        }
      } catch (error) {
        showToast(error instanceof Error ? error.message : 'Nie udało się wczytać organizacji.', 'error');
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [showToast]);

  const loadTickets = useCallback(async () => {
    if (!organizationId) {
      setTickets([]);
      return;
    }
    try {
      setTickets(await api.workforce.support.list(organizationId));
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się wczytać zgłoszeń.', 'error');
    }
  }, [organizationId, showToast]);

  useEffect(() => { loadTickets(); }, [loadTickets]);

  const openTicket = async (ticket: Ticket) => {
    if (!organizationId) return;
    try {
      setComposing(false);
      setReply('');
      setSelected(await api.workforce.support.get(organizationId, ticket.id));
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się otworzyć zgłoszenia.', 'error');
    }
  };

  const createTicket = async (event: FormEvent) => {
    event.preventDefault();
    if (!organizationId) return;
    setSaving(true);
    try {
      const ticket: TicketDetail = await api.workforce.support.create(organizationId, {
        subject: form.subject.trim(),
        category: form.category,
        message: form.message.trim(),
      });
      setForm({ subject: '', category: 'OTHER', message: '' });
      setComposing(false);
      setSelected(ticket);
      window.history.replaceState(null, '', '/pomoc');
      showToast('Zgłoszenie zostało wysłane. Odpowiemy w wątku zgłoszenia.', 'success');
      await loadTickets();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się wysłać zgłoszenia.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const sendReply = async (event: FormEvent) => {
    event.preventDefault();
    if (!organizationId || !selected) return;
    setSaving(true);
    try {
      setSelected(await api.workforce.support.reply(organizationId, selected.id, reply.trim()));
      setReply('');
      await loadTickets();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Nie udało się wysłać odpowiedzi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <main className="container"><p style={{ padding: '4rem', textAlign: 'center' }}>Ładowanie zgłoszeń…</p></main>;
  }

  return (
    <main className="container" style={{ paddingBottom: '5rem' }}>
      <header className="page-header" style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontWeight: 800 }}>Pomoc i <span style={{ color: 'var(--primary-color)' }}>zgłoszenia</span></h1>
          <p style={{ opacity: 0.65 }}>Napisz do zespołu Group Admin. Odpowiedzi pojawią się w wątku zgłoszenia.</p>
        </div>
        <button type="button" className="btn btn-primary" disabled={!organizationId} onClick={() => { setSelected(null); setComposing(true); }}>+ Nowe zgłoszenie</button>
      </header>

      {organizations.length > 1 && (
        <label style={{ display: 'block', marginBottom: '1.25rem', maxWidth: '420px' }}>
          <span style={{ display: 'block', fontWeight: 700, marginBottom: '.45rem' }}>Organizacja</span>
          <select style={fieldStyle} value={organizationId || ''} onChange={event => { setOrganizationId(Number(event.target.value) || null); setSelected(null); }}>
            {organizations.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        </label>
      )}

      {!organizationId ? (
        <section className="glass" style={{ ...cardStyle, textAlign: 'center', padding: '3rem' }}>
          <h2>Brak organizacji</h2>
          <p style={{ opacity: .65, marginTop: '.5rem' }}>Zgłoszenia wysyła się w imieniu organizacji.</p>
        </section>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', gap: '1.5rem', alignItems: 'start' }}>
          <section className="glass" style={cardStyle}>
            <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Twoje zgłoszenia</h2>
            <div style={{ display: 'grid', gap: '.6rem' }}>
              {tickets.map(row => (
                <button key={row.id} type="button" onClick={() => openTicket(row)} className="btn"
                  style={{ display: 'block', textAlign: 'left', width: '100%', padding: '.85rem 1rem', background: selected?.id === row.id ? 'rgba(37, 99, 235,.12)' : 'rgba(0,0,0,.03)', border: selected?.id === row.id ? '1px solid var(--primary-color)' : '1px solid transparent' }}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: '.75rem', alignItems: 'baseline' }}>
                    <strong style={{ overflowWrap: 'anywhere' }}>{row.subject}</strong>
                    <span style={{ fontSize: '.72rem', fontWeight: 800, textTransform: 'uppercase', color: STATUS[row.status]?.color, opacity: row.status === 'CLOSED' ? .5 : 1, whiteSpace: 'nowrap' }}>{STATUS[row.status]?.label || row.status}</span>
                  </span>
                  <span style={{ display: 'block', fontSize: '.78rem', opacity: .65, marginTop: '.2rem' }}>
                    {categoryLabel[row.category] || row.category} · {formatDateTime(row.last_message_at || row.updated_at)}
                  </span>
                  {row.awaiting_organization && <span style={{ display: 'block', fontSize: '.76rem', fontWeight: 700, color: 'var(--primary-color)', marginTop: '.2rem' }}>Nowa odpowiedź od wsparcia</span>}
                </button>
              ))}
              {tickets.length === 0 && <p style={{ opacity: .6 }}>Nie masz jeszcze żadnych zgłoszeń.</p>}
            </div>
          </section>

          {composing ? (
            <section className="glass" style={cardStyle}>
              <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Nowe zgłoszenie</h2>
              <form onSubmit={createTicket} style={{ display: 'grid', gap: '.75rem' }}>
                <input required minLength={2} maxLength={250} style={fieldStyle} placeholder="Temat" value={form.subject} onChange={event => setForm(value => ({ ...value, subject: event.target.value }))} />
                <select style={fieldStyle} value={form.category} onChange={event => setForm(value => ({ ...value, category: event.target.value }))} aria-label="Kategoria">
                  {CATEGORIES.map(row => <option key={row.value} value={row.value}>{row.label}</option>)}
                </select>
                <textarea required maxLength={10000} style={{ ...fieldStyle, minHeight: '160px', resize: 'vertical' }} placeholder="Opisz, w czym możemy pomóc" value={form.message} onChange={event => setForm(value => ({ ...value, message: event.target.value }))} />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '.5rem' }}>
                  <button type="button" className="btn" onClick={() => setComposing(false)}>Anuluj</button>
                  <button disabled={saving} className="btn btn-primary">{saving ? 'Wysyłanie…' : 'Wyślij zgłoszenie'}</button>
                </div>
              </form>
            </section>
          ) : selected ? (
            <section className="glass" style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'baseline', flexWrap: 'wrap', marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.15rem', overflowWrap: 'anywhere' }}>{selected.subject}</h2>
                <span style={{ fontSize: '.76rem', fontWeight: 800, textTransform: 'uppercase', color: STATUS[selected.status]?.color }}>{STATUS[selected.status]?.label || selected.status}</span>
              </div>
              <div style={{ display: 'grid', gap: '.7rem', marginBottom: '1rem' }}>
                {selected.messages.map(item => (
                  <article key={item.id} style={{ maxWidth: '88%', justifySelf: item.author === 'support' ? 'start' : 'end', padding: '.75rem .95rem', borderRadius: '12px', background: item.author === 'support' ? 'rgba(37, 99, 235,.10)' : 'rgba(0,0,0,.04)', border: '1px solid var(--card-border)' }}>
                    <div style={{ fontSize: '.74rem', fontWeight: 700, opacity: .7, marginBottom: '.25rem' }}>
                      {item.author === 'support' ? (item.sender_name || 'Wsparcie Group Admin') : (item.sender_name || 'Organizacja')} · {formatDateTime(item.created_at)}
                    </div>
                    <div style={{ whiteSpace: 'pre-wrap', fontSize: '.9rem', overflowWrap: 'anywhere' }}>{item.message}</div>
                  </article>
                ))}
              </div>
              {selected.status === 'CLOSED' ? (
                <p style={{ opacity: .65, fontSize: '.88rem' }}>Zgłoszenie jest zamknięte. Jeśli potrzebujesz pomocy, utwórz nowe zgłoszenie.</p>
              ) : (
                <form onSubmit={sendReply} style={{ display: 'grid', gap: '.6rem' }}>
                  <textarea required maxLength={10000} style={{ ...fieldStyle, minHeight: '90px', resize: 'vertical' }} placeholder="Odpowiedz w wątku" value={reply} onChange={event => setReply(event.target.value)} />
                  <button disabled={saving || !reply.trim()} className="btn btn-primary" style={{ justifySelf: 'end' }}>{saving ? 'Wysyłanie…' : 'Wyślij odpowiedź'}</button>
                </form>
              )}
            </section>
          ) : (
            <section className="glass" style={{ ...cardStyle, textAlign: 'center', opacity: .75 }}>
              <p>Wybierz zgłoszenie z listy albo utwórz nowe.</p>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
