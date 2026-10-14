'use client';

import { useEffect, useState } from 'react';

import { api } from '@/utils/api';
import { formatDate, plural } from '@/utils/format';

type TrialOrganization = { id: number; name: string; status: string; trial_ends_at?: string | null };

const DAY_MS = 24 * 60 * 60 * 1000;
const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || '';

export function trialDaysLeft(trialEndsAt: string, now = Date.now()) {
  return Math.ceil((new Date(trialEndsAt).getTime() - now) / DAY_MS);
}

// Pokazuje okres próbny organizacji z landingu. Nie blokuje żadnych funkcji (decyzja na później).
export default function TrialBanner({ adminRole }: { adminRole?: string }) {
  const [organizations, setOrganizations] = useState<TrialOrganization[]>([]);

  useEffect(() => {
    if (!adminRole || adminRole === 'superadmin') return;
    api.workforce.organizations.list()
      .then((rows: TrialOrganization[]) => setOrganizations(rows.filter(row => row.status === 'trial' && row.trial_ends_at)))
      .catch(() => setOrganizations([]));
  }, [adminRole]);

  if (organizations.length === 0) return null;

  return (
    <div style={{ display: 'grid', gap: '.5rem', margin: '0 auto 1rem', maxWidth: '1280px' }}>
      {organizations.map(row => {
        const days = trialDaysLeft(row.trial_ends_at as string);
        const expired = days <= 0;
        const urgent = !expired && days <= 3;
        const tone = expired ? 'var(--error)' : urgent ? 'var(--warning)' : 'var(--primary-color)';
        const label = organizations.length > 1 ? `${row.name}: ` : '';
        return (
          <div key={row.id} role="status" style={{ display: 'flex', alignItems: 'center', gap: '.75rem', flexWrap: 'wrap', padding: '.75rem 1rem', borderRadius: '12px', border: `1px solid ${tone}`, borderLeft: `5px solid ${tone}`, background: 'var(--card-bg)', fontSize: '.88rem' }}>
            {expired ? (
              <span>
                <strong style={{ color: tone }}>{label}Okres próbny zakończył się {formatDate(row.trial_ends_at)}.</strong>{' '}
                Skontaktuj się z nami, aby wybrać plan i dalej korzystać z panelu
                {CONTACT_EMAIL ? <>: <a href={`mailto:${CONTACT_EMAIL}`} style={{ fontWeight: 700, color: 'var(--primary-color)' }}>{CONTACT_EMAIL}</a></> : '.'}
              </span>
            ) : (
              <span>
                <strong style={{ color: tone }}>{label}Okres próbny: {plural(days, 'został', 'zostały', 'zostało')} {days} {plural(days, 'dzień', 'dni', 'dni')}</strong>
                <span style={{ opacity: .7 }}> (do {formatDate(row.trial_ends_at)})</span>
                {urgent && <span> · Skontaktuj się z nami, aby kontynuować bez przerwy{CONTACT_EMAIL ? <>: <a href={`mailto:${CONTACT_EMAIL}`} style={{ fontWeight: 700, color: 'var(--primary-color)' }}>{CONTACT_EMAIL}</a></> : '.'}</span>}
              </span>
            )}
            {/* Pełna nawigacja: działa też, gdy formularz /pomoc jest już otwarty. */}
            <a href={`/pomoc?new=trial&organizationId=${row.id}`} className={expired || urgent ? 'btn btn-primary' : 'btn'} style={{ marginLeft: 'auto', fontSize: '.78rem', padding: '.4rem .8rem' }}>
              {expired ? 'Aktywuj dostęp' : 'Przedłuż / aktywuj'}
            </a>
          </div>
        );
      })}
    </div>
  );
}
