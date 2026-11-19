'use client';

import { Component, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';

interface BoundaryProps {
  children: ReactNode;
  onHome: () => void;
}

interface BoundaryState {
  failed: boolean;
}

class Boundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="glass" style={{ margin: '1.5rem', padding: '1.5rem', maxWidth: '520px' }}>
        <h2 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: '0.6rem' }}>Ten ekran się nie załadował</h2>
        <p style={{ opacity: 0.75, lineHeight: 1.5, marginBottom: '1.2rem' }}>
          Menu zostało na miejscu. Możesz wrócić na pulpit albo otworzyć ten widok jeszcze raz.
        </p>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => this.setState({ failed: false })}>
            Spróbuj ponownie
          </button>
          <button type="button" className="btn" style={{ background: 'rgba(0,0,0,0.05)' }} onClick={this.props.onHome}>
            Pulpit
          </button>
        </div>
      </div>
    );
  }
}

export default function ScreenBoundary({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <Boundary key={pathname} onHome={() => router.push('/')}>
      {children}
    </Boundary>
  );
}
