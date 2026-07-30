import { DecisionAction } from '@/types/engine';

const CONF: Record<string, { color: string; bg: string; border: string; label: string }> = {
  allow:        { color:'#4ade80', bg:'rgba(74,222,128,0.08)',  border:'rgba(74,222,128,0.2)',  label:'Allow'       },
  block:        { color:'#f87171', bg:'rgba(248,113,113,0.08)', border:'rgba(248,113,113,0.2)', label:'Block'       },
  require_hitl: { color:'#fbbf24', bg:'rgba(251,191,36,0.08)',  border:'rgba(251,191,36,0.2)',  label:'Require HITL' },
  suspend:      { color:'#c084fc', bg:'rgba(192,132,252,0.08)', border:'rgba(192,132,252,0.2)', label:'Suspend'     },
  apply_policy: { color:'#38bdf8', bg:'rgba(56,189,248,0.08)',  border:'rgba(56,189,248,0.2)',  label:'Apply Policy' },
};

export const Badge = ({ decision, size = 'sm' }: { decision: DecisionAction; size?: 'sm'|'md' }) => {
  const c = CONF[decision] ?? { color:'#94a3b8', bg:'rgba(148,163,184,0.08)', border:'rgba(148,163,184,0.2)', label: decision };
  const pad = size === 'md' ? '4px 10px' : '2px 8px';
  const fs  = size === 'md' ? 12 : 11;
  return (
    <span style={{
      display:'inline-flex', alignItems:'center',
      padding: pad, borderRadius: 5,
      fontSize: fs, fontFamily:'monospace', fontWeight: 500,
      color: c.color, background: c.bg, border: `1px solid ${c.border}`,
      whiteSpace:'nowrap',
    }}>
      {c.label}
    </span>
  );
};
