'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { auth } from '@/utils/api';
import ScreenBoundary from '@/components/ScreenBoundary';
import Sidebar from '@/components/Sidebar';
import TrialBanner from '@/components/TrialBanner';
import { ToastProvider } from '@/context/ToastContext';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [admin, setAdmin] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const data = await auth.getMe();
        setAdmin(data);
      } catch (err) {
        router.push('/login');
      } finally {
        setLoading(false);
      }
    };
    checkAuth();
  }, [router]);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="logo-stylized" style={{ width: '50px', height: '50px', fontSize: '1.1rem' }}>GA</div>
      </div>
    );
  }

  if (!admin) return null;

  return (
    <div className="sidebar-layout">
      {/* Mobile Toggle */}
      <button
        className="mobile-toggle"
        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        style={{
          position: 'fixed',
          top: '1rem',
          right: '1rem',
          zIndex: 1000,
          background: 'var(--primary-color)',
          color: 'white',
          border: 'none',
          padding: '0.75rem',
          borderRadius: '12px',
          boxShadow: '0 4px 15px rgba(37, 99, 235, 0.4)',
          backdropFilter: 'blur(10px)',
          display: 'none'
        }}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          {isMobileMenuOpen ? (
            <path d="M18 6L6 18M6 6l12 12" />
          ) : (
            <path d="M3 12h18M3 6h18M3 18h18" />
          )}
        </svg>
      </button>

      <div style={{ display: isMobileMenuOpen ? 'block' : 'none' }} className="sidebar-container" onClick={() => setIsMobileMenuOpen(false)}>
        <div onClick={(e) => e.stopPropagation()}>
          <Sidebar admin={admin} onLinkClick={() => setIsMobileMenuOpen(false)} />
        </div>
      </div>

      <style jsx>{`
        @media (min-width: 1025px) {
          .sidebar-container { display: block !important; }
          .mobile-toggle { display: none !important; }
        }
        @media (max-width: 1024px) {
          .mobile-toggle { display: block !important; }
          .sidebar-container {
            display: ${isMobileMenuOpen ? 'block' : 'none'} !important;
            position: fixed;
            inset: 0;
            background: rgba(0,0,0,0.5);
            backdrop-filter: blur(4px);
            z-index: 999;
          }
        }
      `}</style>

      <main className="main-content">
        <ToastProvider>
          <TrialBanner adminRole={admin.role} />
          <ScreenBoundary>{children}</ScreenBoundary>
        </ToastProvider>
      </main>
    </div>
  );
}
