'use client';
import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { Badge } from '@/components/Badge';
import type { Policy, ReplayDiffItem } from '@/types/engine';

const SEV: Record<string, { color: string; bg: string }> = {
  NONE:     { color:'#475569', bg:'transparent'                   },
  LOW:      { color:'#94a3b8', bg:'rgba(148,163,184,0.08)'         },
  MEDIUM:   { color:'#fbbf24', bg:'rgba(251,191,36,0.08)'          },
  HIGH:     { color:'#fb923c', bg:'rgba(251,146,60,0.08)'          },
  CRITICAL: { color:'#f87171', bg:'rgba(248,113,113,0.08)'         },
};

export default function ReplayPage() {
  const [policies,   setPolicies]   = useState<Policy[]>([]);
  const [baseId,     setBaseId]     = useState('child-ai-agent-policy');
  const [proposed,   setProposed]   = useState('hipaa-strict');
  const [summary,    setSummary]    = useState<any>(null);
  const [loading,    setLoading]    = useState(false);
  const [changedOnly,setChangedOnly]= useState(true);

  useEffect(() => {
    fetch('/api/policies').then(r=>r.json()).then(d => setPolicies(d.policies ?? []));
  }, []);

  const run = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/replay', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ proposedPolicyId: proposed, baselinePolicyId: baseId }) });
      setSummary(await r.json());
    } finally { setLoading(false); }
  };

  const items: ReplayDiffItem[] = (summary?.items ?? []).filter((i:ReplayDiffItem) => changedOnly ? i.decision_changed : true);

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:32 }}>

      {/* Header */}
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:12 }}>
        <div>
          <h1 style={{ fontSize:22, fontWeight:700, color:'#f1f5f9', letterSpacing:'-0.02em' }}>Policy Replay & Diff</h1>
          <p style={{ fontSize:13, color:'#64748b', marginTop:4 }}>Replay historical sessions against a proposed policy to surface decision changes before deployment.</p>
        </div>
        <button onClick={run} disabled={loading} className="btn btn-solid" style={{ flexShrink:0 }}>
          <Play size={13} fill="currentColor"/>{loading?'Replaying…':'Run Replay'}
        </button>
      </div>

      {/* Config */}
      <div className="card" style={{ padding:22 }}>
        <p style={{ fontSize:13, fontWeight:600, color:'#e2e8f0', marginBottom:16 }}>Comparison Parameters</p>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
          <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
            <label style={{ fontSize:11, fontFamily:'monospace', color:'#64748b', textTransform:'uppercase', letterSpacing:'0.07em' }}>Baseline (current)</label>
            <select className="select" value={baseId} onChange={e=>setBaseId(e.target.value)}>
              {policies.map(p => <option key={p.id} value={p.id}>{p.name} ({p.id})</option>)}
            </select>
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
            <label style={{ fontSize:11, fontFamily:'monospace', color:'#64748b', textTransform:'uppercase', letterSpacing:'0.07em' }}>Proposed (target)</label>
            <select className="select" value={proposed} onChange={e=>setProposed(e.target.value)}>
              {policies.map(p => <option key={p.id} value={p.id}>{p.name} ({p.id})</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Summary cards */}
      {summary && (
        <>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12 }}>
            {[
              { label:'Sessions Replayed',   value: summary.totalSessions,          color:'#f1f5f9' },
              { label:'Decisions Changed',   value: `${summary.changedDecisionsCount} (${summary.changedPercentage}%)`, color:'#fbbf24' },
              { label:'Critical Impact',     value: summary.severityCounts.CRITICAL, color:'#f87171' },
              { label:'High Severity',       value: summary.severityCounts.HIGH,     color:'#fb923c' },
            ].map(({ label, value, color }) => (
              <div key={label} className="card" style={{ padding:'18px 20px' }}>
                <p style={{ fontSize:11, fontFamily:'monospace', color:'#64748b', textTransform:'uppercase', letterSpacing:'0.07em', marginBottom:8 }}>{label}</p>
                <p style={{ fontSize:24, fontWeight:700, color, lineHeight:1 }}>{value}</p>
              </div>
            ))}
          </div>

          {/* Diff Table */}
          <div className="card" style={{ padding:22 }}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
              <p style={{ fontSize:13, fontWeight:600, color:'#e2e8f0' }}>Session Decision Diff</p>
              <label style={{ display:'flex', alignItems:'center', gap:8, cursor:'pointer', fontSize:12, color:'#94a3b8' }}>
                <input type="checkbox" checked={changedOnly} onChange={e=>setChangedOnly(e.target.checked)}
                  style={{ accentColor:'#6366f1' }}/>
                Show changes only ({summary.changedDecisionsCount})
              </label>
            </div>

            <div style={{ overflowX:'auto' }}>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
                <thead>
                  <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
                    {['Session','Agent / Role','Classification','Decision Change','Reason for Change','Impact'].map(h => (
                      <th key={h} style={{ textAlign:'left', padding:'8px 12px', fontSize:11, fontFamily:'monospace', color:'#475569', textTransform:'uppercase', letterSpacing:'0.07em', whiteSpace:'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, i) => (
                    <tr
                      key={i}
                      style={{
                        borderBottom: '1px solid rgba(255,255,255,0.04)',
                        background: item.decision_changed ? 'rgba(251,191,36,0.05)' : 'transparent',
                        borderLeft: item.decision_changed ? '3px solid rgba(251,191,36,0.55)' : '3px solid transparent',
                      }}
                    >
                      {/* Session */}
                      <td style={{ padding:'10px 12px' }}>
                        <div style={{ color:'#e2e8f0', fontFamily:'monospace', fontSize:11 }}>{item.session_id}</div>
                        <div style={{ color:'#475569', fontSize:11 }}>{new Date(item.timestamp).toLocaleTimeString()}</div>
                      </td>

                      {/* Agent / Role */}
                      <td style={{ padding:'10px 12px' }}>
                        <div style={{ color:'#cbd5e1' }}>{item.agent_id}</div>
                        <div style={{ color:'#475569' }}>{item.user_role}</div>
                      </td>

                      {/* Classification */}
                      <td style={{ padding:'10px 12px' }}>
                        <span style={{ fontSize:11, fontFamily:'monospace', color:'#818cf8', background:'rgba(99,102,241,0.1)', border:'1px solid rgba(99,102,241,0.2)', padding:'1px 6px', borderRadius:4 }}>
                          {item.data_classification}
                        </span>
                      </td>

                      {/* Decision Change column — vertical flow: Current ↓ New */}
                      <td style={{ padding:'10px 12px' }}>
                        {item.decision_changed ? (
                          <div style={{ display:'flex', flexDirection:'column', alignItems:'flex-start', gap:4 }}>
                            {/* Current (baseline) decision */}
                            <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                              <span style={{ fontSize:9, fontFamily:'monospace', color:'#64748b', minWidth:28 }}>WAS</span>
                              <Badge decision={item.old_decision}/>
                            </div>
                            {/* Arrow */}
                            <span style={{ fontSize:14, color:'#475569', lineHeight:1, paddingLeft:34 }}>↓</span>
                            {/* New (proposed) decision */}
                            <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                              <span style={{ fontSize:9, fontFamily:'monospace', color:'#a5b4fc', minWidth:28 }}>NOW</span>
                              <Badge decision={item.new_decision}/>
                            </div>
                          </div>
                        ) : (
                          /* Unchanged: single decision, muted */
                          <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                            <Badge decision={item.old_decision}/>
                            <span style={{ fontSize:10, color:'#334155', fontFamily:'monospace' }}>unchanged</span>
                          </div>
                        )}
                      </td>

                      {/* Reason for Change — populated only when decision changed */}
                      <td style={{ padding:'10px 12px', maxWidth:260 }}>
                        {item.decision_changed ? (
                          <p style={{ fontSize:11, color:'#94a3b8', lineHeight:1.5, margin:0 }}>
                            {item.new_reason}
                          </p>
                        ) : (
                          <span style={{ fontSize:11, color:'#334155', fontFamily:'monospace' }}>—</span>
                        )}
                      </td>

                      {/* Impact severity */}
                      <td style={{ padding:'10px 12px' }}>
                        <span style={{
                          fontSize:10, fontFamily:'monospace', fontWeight:600,
                          padding:'2px 7px', borderRadius:4,
                          color: SEV[item.diff_severity].color,
                          background: SEV[item.diff_severity].bg,
                          border: `1px solid ${SEV[item.diff_severity].color}30`,
                        }}>{item.diff_severity}</span>
                      </td>
                    </tr>
                  ))}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ textAlign:'center', padding:40, color:'#475569', fontSize:13 }}>
                        No changes detected — decisions are identical across all sessions.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
