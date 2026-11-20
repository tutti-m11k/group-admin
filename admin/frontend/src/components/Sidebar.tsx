'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { auth } from '@/utils/api';

interface MenuItem {
  id: string;
  label: string;
  path: string;
  icon: string;
  role?: string;
}

interface MenuGroup {
  id: string;
  title?: string;
  items: MenuItem[];
}

interface SidebarAdmin {
  name?: string | null;
  email: string;
  role: string;
  city?: string | null;
}

const menuGroups: MenuGroup[] = [
  {
    id: 'dashboard-group',
    items: [
      { id: 'dashboard', label: 'Pulpit operacyjny', path: '/', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
    ],
  },
  {
    id: 'produkcja-group',
    title: 'Trasa i Produkcja',
    items: [
      { id: 'obsada', label: 'Obsada i składy', path: '/obsada', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m7-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm13 10v-2a4 4 0 0 0-3-3.87m-4-12a4 4 0 0 1 0 7.75M18 8h4m-2-2v4' },
      { id: 'sklady', label: 'Składy sekcji', path: '/sklady', icon: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21v-2a4 4 0 0 1 4-4h4m4 2 2 2 4-4' },
      { id: 'kalendarz', label: 'Harmonogram trasy', path: '/kalendarz', icon: 'M19 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2m-3-2v4M8 2v4m-5 4h18' },
      { id: 'placowki', label: 'Karty sal i obiektów', path: '/placowki', icon: 'M19 21V5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5' },
    ],
  },
  {
    id: 'logistyka-group',
    title: 'Baza i Logistyka',
    items: [
      { id: 'uzytkownicy', label: 'Baza wykonawców i obsady', path: '/uzytkownicy', icon: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm14 10v-2a4 4 0 0 0-3-3.87m-4-12a4 4 0 0 1 0 7.75' },
      { id: 'pliki', label: 'Nuty, skrypty i pliki', path: '/pliki', icon: 'M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z m0 0v7h7m-7 12H9m4-4H9m4-4H9' },
      { id: 'rozliczenia', label: 'Diety i koszty', path: '/rozliczenia', icon: 'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M6 9v.01 M6 15v.01 M18 9v.01 M18 15v.01', role: 'superadmin' },
    ],
  },
  {
    id: 'konta-group',
    title: 'Administracja',
    items: [
      { id: 'pracownicy', label: 'Zespół biura', path: '/pracownicy', icon: 'M20 7h-4V4c0-1.1-.9-2-2-2h-4c-1.1 0-2 .9-2 2v3H4c-1.1 0-2 .9-2 2v11c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V9c0-1.1-.9-2-2-2zM10 4h4v3h-4V4z', role: 'superadmin' },
      { id: 'szablony-umow', label: 'Szablony umów', path: '/ustawienia/szablony-umow', icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M9 13h6 M9 17h4' },
      { id: 'pomoc', label: 'Pomoc / Zgłoszenia', path: '/pomoc', icon: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3 M12 17h.01' },
    ],
  },
];


const COLLAPSED_STORAGE_KEY = 'sidebar-collapsed-groups';

function loadCollapsed(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    return JSON.parse(localStorage.getItem(COLLAPSED_STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

export default function Sidebar({ admin, onLinkClick }: { admin: SidebarAdmin; onLinkClick?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(loadCollapsed);

  const toggleGroup = (id: string) => {
    setCollapsed(prev => {
      const next = { ...prev, [id]: !prev[id] };
      localStorage.setItem(COLLAPSED_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleLogout = async () => {
    await auth.logout().catch(() => undefined);
    router.push('/login');
    router.refresh();
  };

  const visibleGroups = menuGroups
    .map(group => ({ ...group, items: group.items.filter(item => !item.role || item.role === admin.role) }))
    .filter(group => group.items.length > 0);

  return (
    <aside className="sidebar glass" style={{
      width: '252px',
      height: '100vh',
      position: 'fixed',
      left: 0,
      top: 0,
      display: 'flex',
      flexDirection: 'column',
      padding: '1.25rem 1rem',
      borderRadius: 0,
      borderTop: 'none',
      borderLeft: 'none',
      borderBottom: 'none',
      zIndex: 100,
      overflow: 'hidden'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem', paddingLeft: '0.35rem', flexShrink: 0 }}>
        <div className="logo-stylized" style={{ width: '38px', height: '38px', fontSize: '0.95rem' }}>GA</div>
        <div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, lineHeight: 1, letterSpacing: '-0.3px' }}>GroupAdmin</h2>
          <span style={{ fontSize: '0.68rem', opacity: 0.5, textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>Produkcja & Trasy</span>
        </div>
      </div>

      <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.25rem', overflowY: 'auto', minHeight: 0 }}>
        {visibleGroups.map((group, groupIndex) => {
          const containsActivePage = group.items.some(item => item.path === pathname);
          const isCollapsed = !!collapsed[group.id] && !containsActivePage;
          return (
            <div key={group.id} style={{ marginTop: groupIndex > 0 ? '0.75rem' : 0 }}>
              {group.title && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    padding: '0.4rem 0.75rem',
                    marginBottom: '0.25rem',
                  }}
                >
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, opacity: 0.4, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                    {group.title}
                  </span>
                  <svg
                    width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                    style={{ opacity: 0.4, transform: isCollapsed ? 'rotate(-90deg)' : 'rotate(0)', transition: 'transform 0.2s ease' }}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
              )}
              {!isCollapsed && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  {group.items.map((item) => {
                    const isActive = pathname === item.path;
                    return (
                      <Link
                        key={item.id}
                        href={item.path}
                        className={`nav-link ${isActive ? 'active' : ''}`}
                        onClick={onLinkClick}
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d={item.icon} />
                        </svg>
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div style={{ marginTop: '0.8rem', paddingTop: '0.8rem', borderTop: '1px solid var(--card-border)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', marginBottom: '0.75rem', paddingLeft: '0.35rem' }}>
          <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'var(--secondary-color)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
            {admin?.name?.[0].toUpperCase() || admin?.email?.[0].toUpperCase()}
          </div>
          <div style={{ overflow: 'hidden' }}>
            <p style={{ fontSize: '0.9rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{admin?.name || admin?.email}</p>
            <p style={{ fontSize: '0.75rem', opacity: 0.5 }}>{admin?.role === 'superadmin' ? 'Super Admin' : `Pracownik (${admin?.city})`}</p>
          </div>
        </div>
        <button onClick={handleLogout} className="btn" style={{ width: '100%', justifyContent: 'center', background: 'rgba(255,23,68,0.05)', color: 'var(--error)' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '0.5rem' }}>
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
            <polyline points="16 17 21 12 16 7"></polyline>
            <line x1="21" y1="12" x2="9" y2="12"></line>
          </svg>
          Wyloguj się
        </button>
      </div>
    </aside>
  );
}
