'use client';
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Badge } from '@/components/Badge';
import type { AuditLog, DecisionAction } from '@/types/engine';

const FILTERS: (DecisionAction | 'ALL')[] = ['ALL','allow','require_hitl','block','suspend'];

export default function LogsPage() {
  const [logs,   setLogs]   = useState<AuditLog[]>([]);
  const [stats,  setStats]  = useState<{
    totalEvaluations: number;
    allowsCount: number;
    hitlCount: number;
    blocksCount: number;
    suspensionsCount: number;
  }>({
    totalEvaluations: 0,
    allowsCount: 0,
    hitlCount: 0,
    blocksCount: 0,
    suspensionsCount: 0,
  });
  const [search, setSearch] = useState('');
  const [dec,    setDec]    = useState<string>('ALL');

  useEffect(() => {
    fetch('/api/logs').then(r=>r.json()).then(d => {
      setLogs(d.logs ?? []);
      if (d.stats) setStats(d.stats);
    });
  }, []);

  const filtered = logs.filter(l => {
    const ok = dec === 'ALL' || l.decision === dec;
    const q  = search.toLowerCase();
    return ok && (
      l.session_id.toLowerCase().includes(q) ||
      l.agent_id.toLowerCase().includes(q) ||
      l.user_role.toLowerCase().includes(q) ||
      l.policy_id.toLowerCase().includes(q) ||
      l.action_type.toLowerCase().includes(q) ||
      l.data_classification.toLowerCase().includes(q) ||
      (l.matched_rule_name && l.matched_rule_name.toLowerCase().includes(q)) ||
      l.reason.toLowerCase().includes(q)
    );
  });

  const S: React.CSSProperties = { fontFamily:'monospace' };

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:32 }}>

      {/* Header */}
      <div>
        <h1 style={{ fontSize:22, fontWeight:700, color:'#f1f5f9', letterSpacing:'-0.02em' }}>Audit Logs</h1>
        <p style={{ fontSize:13, color:'#64748b', marginTop:4 }}>Complete enforcement decision history, violation tracking, and session audit trail.</p>
      </div>

      {/* Metrics Row: Automatically updates Total Evaluations, Allow, HITL, Block, Suspend */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:12 }}>
        {[
          { label:'Total Evaluations', value: stats.totalEvaluations, color:'#a5b4fc' },
          { label:'Allow',             value: stats.allowsCount,      color:'#4ade80' },
          { label:'HITL Required',     value: stats.hitlCount,        color:'#fbbf24' },
          { label:'Block',             value: stats.blocksCount,      color:'#f87171' },
          { label:'Suspend',           value: stats.suspensionsCount, color:'#c084fc' },
        ].map(({ label, value, color }) => (
          <div key={label} className="card" style={{ padding:'16px 18px' }}>
            <p style={{ fontSize:11, ...S, color:'#64748b', textTransform:'uppercase', letterSpacing:'0.07em', marginBottom:6 }}>{label}</p>
            <p style={{ fontSize:22, fontWeight:700, color, lineHeight:1 }}>{value}</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="card" style={{ padding:22 }}>
        {/* Controls */}
        <div style={{ display:'flex', itemsCenter:'between', gap:12, marginBottom:18, justifyContent:'space-between' }}>
          <div style={{ position:'relative', flex:1, maxWidth:380 }}>
            <Search size={13} style={{ position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', color:'#475569' }}/>
            <input className="input" placeholder="Search session, policy, agent, rule, reason…" value={search} onChange={e=>setSearch(e.target.value)} style={{ paddingLeft:30 }}/>
          </div>
          <div style={{ display:'flex', gap:2, background:'rgba(0,0,0,0.3)', borderRadius:8, border:'1px solid rgba(255,255,255,0.07)', padding:2 }}>
            {FILTERS.map(f => (
              <button key={f} onClick={()=>setDec(f)} style={{
                padding:'4px 12px', borderRadius:6, fontSize:11, fontFamily:'monospace',
                background: dec===f ? '#6366f1' : 'transparent',
                color: dec===f ? '#fff' : '#64748b',
                border:'none', cursor:'pointer', transition:'all 0.13s',
              }}>{f === 'ALL' ? 'All' : f.replace('_',' ').toUpperCase()}</button>
            ))}
          </div>
        </div>

        {/* Audit Log Table explicitly showing all 9 required fields */}
        <div style={{ overflowX:'auto' }}>
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
            <thead>
              <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
                {['Timestamp','Policy','Agent','Role','Action','Classification','Decision','Matched Rule','Reason'].map(h => (
                  <th key={h} style={{ textAlign:'left', padding:'10px 12px', fontSize:11, ...S, color:'#475569', textTransform:'uppercase', letterSpacing:'0.07em', whiteSpace:'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(l => (
                <tr key={l.id} style={{
                  borderBottom:'1px solid rgba(255,255,255,0.04)',
                  background: l.is_violation ? 'rgba(248,113,113,0.03)' : 'transparent',
                }}>
                  {/* 1. Timestamp */}
                  <td style={{ padding:'10px 12px', whiteSpace:'nowrap' }}>
                    <div style={{ color:'#e2e8f0', ...S, fontSize:11 }}>{new Date(l.timestamp).toLocaleTimeString()}</div>
                    <div style={{ color:'#475569', fontSize:10 }}>{new Date(l.timestamp).toLocaleDateString()}</div>
                  </td>

                  {/* 2. Policy */}
                  <td style={{ padding:'10px 12px', color:'#a5b4fc', ...S, fontSize:11 }}>
                    {l.policy_id}
                  </td>

                  {/* 3. Agent */}
                  <td style={{ padding:'10px 12px', color:'#cbd5e1', fontWeight:500 }}>
                    {l.agent_id}
                  </td>

                  {/* 4. Role */}
                  <td style={{ padding:'10px 12px', color:'#94a3b8', ...S, fontSize:11 }}>
                    {l.user_role}
                  </td>

                  {/* 5. Action */}
                  <td style={{ padding:'10px 12px', color:'#cbd5e1', ...S, textTransform:'uppercase', fontSize:11 }}>
                    {l.action_type}
                  </td>

                  {/* 6. Classification */}
                  <td style={{ padding:'10px 12px' }}>
                    <span style={{ fontSize:10, ...S, color:'#818cf8', background:'rgba(99,102,241,0.08)', border:'1px solid rgba(99,102,241,0.18)', padding:'2px 6px', borderRadius:4 }}>
                      {l.data_classification}
                    </span>
                  </td>

                  {/* 7. Decision */}
                  <td style={{ padding:'10px 12px' }}>
                    <Badge decision={l.decision}/>
                  </td>

                  {/* 8. Matched Rule */}
                  <td style={{ padding:'10px 12px', color:'#fbbf24', ...S, fontSize:11, maxWidth:180 }}>
                    <span style={{ display:'block', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                      {l.matched_rule_name || l.matched_rule_id || 'Default Allow'}
                    </span>
                  </td>

                  {/* 9. Reason */}
                  <td style={{ padding:'10px 12px', color:'#94a3b8', maxWidth:240 }}>
                    <p style={{ lineHeight:1.4, fontSize:11 }} className="line-clamp-2">{l.reason}</p>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} style={{ textAlign:'center', padding:40, color:'#475569', fontSize:13 }}>
                    No audit entries found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
