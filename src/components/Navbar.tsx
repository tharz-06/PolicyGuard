'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Shield, FileCode, PlayCircle, GitCompare, ListFilter } from 'lucide-react';

const links = [
  { href: '/',           label: 'Overview',     icon: Shield },
  { href: '/policies',   label: 'Policies',     icon: FileCode },
  { href: '/simulation', label: 'Simulation',   icon: PlayCircle },
  { href: '/replay',     label: 'Replay',       icon: GitCompare },
  { href: '/logs',       label: 'Audit Logs',   icon: ListFilter },
];

export const Navbar = () => {
  const path = usePathname();
  return (
    <header style={{
      position: 'sticky', top: 0, zIndex: 50,
      background: 'rgba(10,13,20,0.92)',
      backdropFilter: 'blur(12px)',
      borderBottom: '1px solid rgba(255,255,255,0.07)',
    }}>
      <div style={{
        maxWidth: 1200, margin: '0 auto',
        padding: '0 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        height: 56,
      }}>
        {/* Brand */}
        <Link href="/" style={{ display:'flex', alignItems:'center', gap:10, textDecoration:'none' }}>
          <div style={{
            width: 30, height: 30, borderRadius: 8,
            background: 'rgba(99,102,241,0.15)',
            border: '1px solid rgba(99,102,241,0.3)',
            display:'flex', alignItems:'center', justifyContent:'center',
          }}>
            <Shield size={14} color="#818cf8" />
          </div>
          <span style={{ fontWeight: 600, fontSize: 14, color: '#f1f5f9', letterSpacing: '-0.01em' }}>
            PolicyGuard
          </span>
        </Link>

        {/* Navigation */}
        <nav style={{ display:'flex', alignItems:'center', gap:2 }}>
          {links.map(({ href, label, icon: Icon }) => {
            const active = path === href;
            return (
              <Link key={href} href={href} style={{
                display:'flex', alignItems:'center', gap:6,
                padding: '5px 12px',
                borderRadius: 7,
                fontSize: 13,
                fontWeight: active ? 500 : 400,
                color: active ? '#a5b4fc' : 'rgba(148,163,184,0.85)',
                background: active ? 'rgba(99,102,241,0.12)' : 'transparent',
                textDecoration: 'none',
                transition: 'all 0.13s',
              }}>
                <Icon size={13} />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Status pill */}
        <div style={{
          display:'flex', alignItems:'center', gap:6,
          fontSize: 11, fontFamily:'monospace',
          color: '#6ee7b7',
          background: 'rgba(16,185,129,0.08)',
          border: '1px solid rgba(16,185,129,0.18)',
          padding: '4px 10px', borderRadius: 20,
        }}>
          <span className="dot-live" />
          Engine Active
        </div>
      </div>
    </header>
  );
};
