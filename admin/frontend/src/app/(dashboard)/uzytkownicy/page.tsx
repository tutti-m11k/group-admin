'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api } from '@/utils/api';
import { useToast } from '@/context/ToastContext';
import { formatMoney } from '@/utils/format';

type Performer = {
  id: number;
  stage_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  performer_type: string;
  bio?: string | null;
  city?: string | null;
  travel_radius_km?: number | null;
  min_rate?: number | null;
  currency: string;
  phone?: string | null;
  portfolio_url?: string | null;
  visibility: string;
  instruments: { id: number; name: string; proficiency: string; is_primary: boolean }[];
};

const TYPE_LABELS: Record<string, string> = {
  musician: 'Muzyk',
  vocalist: 'Wokalista',
  conductor: 'Dyrygent',
  actor: 'Aktor / narrator',
  technician: 'Realizacja techniczna',
};

const PROFICIENCY_LABELS: Record<string, string> = {
  student: 'student',
  advanced: 'zaawansowany',
  professional: 'zawodowy',
  principal: 'solista / koncertmistrz',
};

function displayName(row: Performer) {
  return row.stage_name || [row.first_name, row.last_name].filter(Boolean).join(' ') || `Wykonawca #${row.id}`;
}

function initials(row: Performer) {
  return displayName(row).split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase();
}

export default function PerformersPage() {
  const { showToast } = useToast();
  const [performers, setPerformers] = useState<Performer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterCity, setFilterCity] = useState('');
  const [selected, setSelected] = useState<Performer | null>(null);

  useEffect(() => {
    api.workforce.performers.search()
      .then(rows => setPerformers(rows))
      .catch(error => showToast(error instanceof Error ? error.message : 'Nie udało się wczytać bazy wykonawców.', 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const cities = useMemo(() => Array.from(new Set(performers.map(row => row.city).filter(Boolean) as string[])).sort(), [performers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return performers.filter(row => {
      const haystack = [displayName(row), row.city, ...row.instruments.map(item => item.name)].join(' ').toLowerCase();
      return (!q || haystack.includes(q))
        && (!filterType || row.performer_type === filterType)
        && (!filterCity || row.city === filterCity);
    });
  }, [performers, search, filterType, filterCity]);

  return (
    <main className="container">
      <header className="page-header" style={{ marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontWeight: 800 }}>Baza <span style={{ color: 'var(--primary-color)' }}>wykonawców</span></h1>
          <p style={{ opacity: 0.65, fontSize: '0.9rem' }}>
            Profile, które wykonawcy prowadzą w aplikacji mobilnej: instrumenty, miasto, zasięg dojazdu i stawki.
          </p>
        </div>
        <div className="btn-group">
          <Link href="/obsada" className="btn btn-primary">Zaproś do obsady</Link>
        </div>
      </header>

      <section className="glass" style={{ padding: '1.25rem', marginBottom: '1.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', alignItems: 'end' }}>
        <label>
          <span style={labelStyle}>Szukaj</span>
          <input type="search" style={fieldStyle} value={search} onChange={e => setSearch(e.target.value)} placeholder="Imię, nazwisko, instrument, miasto…" />
        </label>
        <label>
          <span style={labelStyle}>Rodzaj</span>
          <select style={fieldStyle} value={filterType} onChange={e => setFilterType(e.target.value)}>
            <option value="">Wszyscy</option>
            {Object.entries(TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>
          <span style={labelStyle}>Miasto</span>
          <select style={fieldStyle} value={filterCity} onChange={e => setFilterCity(e.target.value)}>
            <option value="">Wszystkie</option>
            {cities.map(city => <option key={city} value={city}>{city}</option>)}
          </select>
        </label>
      </section>

      <section className="table-container glass" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="responsive-table" style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, textAlign: 'left' }}>
          <thead>
            <tr style={{ background: 'rgba(0,0,0,0.03)' }}>
              <th style={thStyle}>Wykonawca</th>
              <th style={thStyle}>Instrumenty / specjalizacja</th>
              <th style={thStyle}>Zasięg</th>
              <th style={thStyle}>Stawka od</th>
              <th style={{ ...thStyle, textAlign: 'right', paddingRight: '1.5rem' }}>Profil</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} style={{ padding: '4rem', textAlign: 'center', opacity: 0.5 }}>Ładowanie…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={5} style={{ padding: '4rem', textAlign: 'center', opacity: 0.5 }}>Brak wykonawców spełniających kryteria.</td></tr>
            ) : filtered.map(row => (
              <tr key={row.id} className="table-row-hover" style={{ cursor: 'pointer' }} onClick={() => setSelected(row)}>
                <td data-label="Wykonawca" style={tdStyle}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                    <div style={avatarStyle}>{initials(row)}</div>
                    <div>
                      <strong style={{ display: 'block' }}>{displayName(row)}</strong>
                      <span style={{ fontSize: '0.76rem', opacity: 0.6 }}>{TYPE_LABELS[row.performer_type] || row.performer_type}{row.visibility === 'organizations' ? ' · widoczny dla organizacji' : ''}</span>
                    </div>
                  </div>
                </td>
                <td data-label="Instrumenty" style={tdStyle}>
                  <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                    {row.instruments.map(item => (
                      <span key={item.id} style={{ ...chipStyle, ...(item.is_primary ? { background: 'rgba(37, 99, 235, 0.1)', color: 'var(--primary-color)' } : {}) }}>{item.name}</span>
                    ))}
                    {row.instruments.length === 0 && <span style={{ opacity: 0.5 }}>—</span>}
                  </div>
                </td>
                <td data-label="Zasięg" style={tdStyle}>
                  <strong style={{ display: 'block', fontSize: '0.9rem' }}>{row.city || '—'}</strong>
                  <span style={{ fontSize: '0.76rem', opacity: 0.6 }}>{row.travel_radius_km ? `dojazd do ${row.travel_radius_km} km` : 'zasięg nieokreślony'}</span>
                </td>
                <td data-label="Stawka" style={{ ...tdStyle, fontWeight: 700 }}>{formatMoney(row.min_rate, row.currency)}</td>
                <td data-label="Profil" style={{ ...tdStyle, textAlign: 'right', paddingRight: '1.5rem' }}>
                  <button type="button" className="btn btn-accent" style={{ fontSize: '0.7rem' }} onClick={event => { event.stopPropagation(); setSelected(row); }}>Szczegóły</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p style={{ fontSize: '0.8rem', opacity: 0.55, marginTop: '0.75rem' }}>
        {filtered.length} z {performers.length} wykonawców · profile prywatne nie są widoczne dla organizacji.
      </p>

      {selected && (
        <div role="dialog" aria-modal="true" aria-label="Profil wykonawcy" onClick={() => setSelected(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(8, 15, 30, .55)', display: 'flex', justifyContent: 'flex-end' }}>
          <aside className="glass" onClick={event => event.stopPropagation()} style={{ width: 'min(440px, 100%)', height: '100%', overflowY: 'auto', padding: '1.75rem', background: 'var(--card-bg)', borderRadius: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: '1rem' }}>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                <div style={{ ...avatarStyle, width: 56, height: 56, fontSize: '1.1rem' }}>{initials(selected)}</div>
                <div>
                  <h2 style={{ fontSize: '1.3rem', margin: 0 }}>{displayName(selected)}</h2>
                  <span style={{ opacity: 0.6, fontSize: '0.85rem' }}>{TYPE_LABELS[selected.performer_type] || selected.performer_type} · {selected.city || 'cała Polska'}</span>
                </div>
              </div>
              <button type="button" className="btn" onClick={() => setSelected(null)} aria-label="Zamknij">×</button>
            </div>
            {selected.bio && <p style={{ marginTop: '1.25rem', lineHeight: 1.55, opacity: 0.85 }}>{selected.bio}</p>}
            <dl style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: '0.75rem 1rem', marginTop: '1.5rem', fontSize: '0.9rem' }}>
              <dt style={{ opacity: 0.6 }}>Instrumenty</dt>
              <dd style={{ margin: 0 }}>{selected.instruments.map(item => `${item.name} (${PROFICIENCY_LABELS[item.proficiency] || item.proficiency})`).join(', ') || '—'}</dd>
              <dt style={{ opacity: 0.6 }}>Stawka od</dt>
              <dd style={{ margin: 0, fontWeight: 700 }}>{formatMoney(selected.min_rate, selected.currency)}</dd>
              <dt style={{ opacity: 0.6 }}>Dojazd</dt>
              <dd style={{ margin: 0 }}>{selected.travel_radius_km ? `do ${selected.travel_radius_km} km` : '—'}</dd>
              <dt style={{ opacity: 0.6 }}>Telefon</dt>
              <dd style={{ margin: 0 }}>{selected.phone || 'udostępniany po akceptacji angażu'}</dd>
              <dt style={{ opacity: 0.6 }}>Portfolio</dt>
              <dd style={{ margin: 0 }}>{selected.portfolio_url ? <a href={selected.portfolio_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-color)' }}>Otwórz</a> : '—'}</dd>
            </dl>
            <Link href="/obsada" className="btn btn-primary" style={{ marginTop: '2rem', width: '100%' }}>Zaproś do obsady</Link>
          </aside>
        </div>
      )}
    </main>
  );
}

const labelStyle: React.CSSProperties = { display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.4rem', opacity: 0.7 };
const fieldStyle: React.CSSProperties = { width: '100%', padding: '0.7rem 0.85rem', borderRadius: '10px', border: '1px solid var(--card-border)', background: 'var(--card-bg)', color: 'inherit' };
const thStyle: React.CSSProperties = { padding: '1.1rem 1rem', fontSize: '0.75rem', fontWeight: 800, opacity: 0.55, textTransform: 'uppercase', letterSpacing: '0.08em' };
const tdStyle: React.CSSProperties = { padding: '1rem', fontSize: '0.9rem', verticalAlign: 'middle', borderTop: '1px solid var(--card-border)' };
const chipStyle: React.CSSProperties = { padding: '0.2rem 0.55rem', borderRadius: '6px', fontSize: '0.76rem', fontWeight: 700, background: 'rgba(15, 23, 42, 0.06)' };
const avatarStyle: React.CSSProperties = { width: 38, height: 38, borderRadius: 12, background: 'rgba(37, 99, 235, 0.12)', color: 'var(--primary-color)', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '0.85rem', flexShrink: 0 };
