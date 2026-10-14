'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

import { auth, api } from '@/utils/api';

type Organization = {
  id: number;
  name: string;
  slug: string;
  status: string;
  city?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
};
type StepKey = 'organization_details' | 'first_concert' | 'positions' | 'invite_musicians';
type Onboarding = { organization_id: number; steps: { key: StepKey; done: boolean }[]; completed: number; total: number };

const STEPS: Record<StepKey, { title: string; hint: string; href?: string; cta: string }> = {
  organization_details: { title: 'Uzupełnij dane organizacji', hint: 'Miasto, e-mail i telefon kontaktowy — trafią do zaproszeń i umów.', cta: 'Uzupełnij' },
  first_concert: { title: 'Utwórz pierwszy koncert', hint: 'Dodaj wydarzenie typu „koncert” w kalendarzu.', href: '/kalendarz', cta: 'Kalendarz' },
  positions: { title: 'Dodaj pozycje obsady', hint: 'Określ, kogo potrzebujesz: instrumenty, liczbę osób i stawki.', href: '/obsada', cta: 'Obsada' },
  invite_musicians: { title: 'Zaproś muzyków', hint: 'Wyślij zaproszenia e-mailem albo znajdź wykonawców w wyszukiwarce.', href: '/obsada?tab=invitations', cta: 'Zaproszenia' },
};

const fieldStyle: React.CSSProperties = {
  width: '100%',
  padding: '0.7rem 0.85rem',
  borderRadius: '10px',
  border: '1px solid var(--card-border)',
  background: 'var(--card-bg)',
  color: 'inherit',
};

export default function OnboardingChecklist() {
  const [items, setItems] = useState<{ organization: Organization; onboarding: Onboarding }[]>([]);
  const [editing, setEditing] = useState<Organization | null>(null);
  const [form, setForm] = useState({ city: '', contactEmail: '', contactPhone: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const me = await auth.getMe();
      // Platforma (superadmin) widzi wszystkie organizacje; checklista dotyczy członków organizacji.
      if (me?.role === 'superadmin') return;
      const organizations: Organization[] = await api.workforce.organizations.list();
      const rows = await Promise.all(organizations.map(async organization => ({
        organization,
        onboarding: await api.workforce.organizations.onboarding(organization.id) as Onboarding,
      })));
      setItems(rows.filter(row => row.onboarding.completed < row.onboarding.total));
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openDetails = (organization: Organization) => {
    setError('');
    setForm({ city: organization.city || '', contactEmail: organization.contact_email || '', contactPhone: organization.contact_phone || '' });
    setEditing(organization);
  };

  const saveDetails = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError('');
    try {
      await api.workforce.organizations.update(editing.id, {
        name: editing.name,
        slug: editing.slug,
        status: editing.status,
        city: form.city.trim(),
        contact_email: form.contactEmail.trim(),
        contact_phone: form.contactPhone.trim(),
      });
      setEditing(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się zapisać danych.');
    } finally {
      setSaving(false);
    }
  };

  if (items.length === 0) return null;

  return (
    <>
      {items.map(({ organization, onboarding }) => (
        <section key={organization.id} className="glass" style={{ padding: '1.5rem', borderRadius: '14px', marginBottom: '2rem', borderLeft: '4px solid var(--primary-color)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <div>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>Pierwsze kroki{items.length > 1 ? ` · ${organization.name}` : ''}</h2>
              <p style={{ fontSize: '0.82rem', opacity: 0.6, margin: '0.2rem 0 0' }}>Kroki odhaczają się same, gdy dane pojawią się w systemie.</p>
            </div>
            <strong style={{ fontSize: '.9rem' }}>{onboarding.completed}/{onboarding.total}</strong>
          </div>
          <div style={{ height: 6, borderRadius: 99, background: 'rgba(15,23,42,0.08)', overflow: 'hidden', marginBottom: '1rem' }}>
            <div style={{ width: `${Math.round((onboarding.completed / onboarding.total) * 100)}%`, height: '100%', background: 'var(--primary-color)' }} />
          </div>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '.6rem' }}>
            {onboarding.steps.map((step, index) => {
              const meta = STEPS[step.key];
              return (
                <li key={step.key} style={{ display: 'flex', alignItems: 'center', gap: '.85rem', padding: '.8rem 1rem', borderRadius: '10px', border: '1px solid var(--card-border)', background: 'var(--card-bg)', flexWrap: 'wrap' }}>
                  <span role="img" aria-label={step.done ? 'Zrobione' : `Krok ${index + 1}, do zrobienia`} style={{ width: 28, height: 28, borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '.8rem', flexShrink: 0, color: step.done ? 'white' : 'var(--primary-color)', background: step.done ? 'var(--success)' : 'transparent', border: step.done ? 'none' : '2px solid var(--primary-color)' }}>
                    {step.done ? '✓' : index + 1}
                  </span>
                  <div style={{ flex: '1 1 220px', opacity: step.done ? 0.6 : 1 }}>
                    <strong style={{ textDecoration: step.done ? 'line-through' : 'none' }}>{meta.title}</strong>
                    {!step.done && <div style={{ fontSize: '.8rem', opacity: .65 }}>{meta.hint}</div>}
                  </div>
                  {!step.done && (meta.href
                    ? <Link href={meta.href} className="btn btn-accent" style={{ fontSize: '.75rem' }}>{meta.cta}</Link>
                    : <button type="button" onClick={() => openDetails(organization)} className="btn btn-accent" style={{ fontSize: '.75rem' }}>{meta.cta}</button>)}
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      {editing && (
        <div role="dialog" aria-modal="true" aria-label="Dane organizacji" onClick={() => setEditing(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(8, 15, 30, .62)', display: 'grid', placeItems: 'center', padding: '1rem' }}>
          <form onSubmit={saveDetails} className="glass" onClick={event => event.stopPropagation()} style={{ width: 'min(480px, 100%)', padding: '1.5rem', borderRadius: '16px', background: 'var(--card-bg)', display: 'grid', gap: '.8rem' }}>
            <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Dane organizacji: {editing.name}</h2>
            <label style={{ display: 'grid', gap: '.3rem', fontSize: '.85rem', fontWeight: 600 }}>
              Miasto
              <input required style={fieldStyle} value={form.city} onChange={event => setForm(value => ({ ...value, city: event.target.value }))} />
            </label>
            <label style={{ display: 'grid', gap: '.3rem', fontSize: '.85rem', fontWeight: 600 }}>
              E-mail kontaktowy
              <input required type="email" style={fieldStyle} value={form.contactEmail} onChange={event => setForm(value => ({ ...value, contactEmail: event.target.value }))} />
            </label>
            <label style={{ display: 'grid', gap: '.3rem', fontSize: '.85rem', fontWeight: 600 }}>
              Telefon kontaktowy
              <input required type="tel" style={fieldStyle} value={form.contactPhone} onChange={event => setForm(value => ({ ...value, contactPhone: event.target.value }))} />
            </label>
            {error && <p role="alert" style={{ color: 'var(--error)', fontSize: '.85rem', margin: 0 }}>{error}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '.5rem' }}>
              <button type="button" onClick={() => setEditing(null)} className="btn">Anuluj</button>
              <button disabled={saving} className="btn btn-primary">{saving ? 'Zapisywanie…' : 'Zapisz'}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
