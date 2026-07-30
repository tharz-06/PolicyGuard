'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Shield, Zap, UserCheck, AlertTriangle, Play, ArrowRight, CheckCircle2, Ban, PauseCircle } from 'lucide-react';
import { Badge } from '@/components/Badge';
import type { Policy, AuditLog, EvaluationDecision } from '@/types/engine';

/* ── helpers ── */
const S: React.CSSProperties = { fontFamily: 'monospace' };

const MetricCard = ({ label, value, sub, color = '#f1f5f9' }: { label: string; value: string | number; sub: string; color?: string }) => (
  <div className="card" style={{ padding: '18px 20px' }}>
    <p style={{ fontSize: 11, fontFamily:'monospace', color:'#64748b', marginBottom: 6, textTransform:'uppercase', letterSpacing:'0.08em' }}>{label}</p>
    <p style={{ fontSize: 24, fontWeight: 700, color, lineHeight: 1 }}>{value}</p>
    <p style={{ fontSize: 11, color:'#475569', marginTop: 6 }}>{sub}</p>
  </div>
);

const scenarios = [
  {
    id: 's1', tag:'HITL', label:'After-Hours Write',
    desc: 'Data write at 10:30 PM — outside business hours.',
    ctx: { timestamp:'2026-07-29T22:30:00.000Z', action_type:'write', user_role:'developer', session_data_classification:'INTERNAL' },
  },
  {
    id: 's2', tag:'HIPAA', label:'PHI Data Access',
    desc: 'PHI classification auto-escalates to HIPAA policy.',
    ctx: { timestamp:'2026-07-29T14:00:00.000Z', session_data_classification:'PHI', user_role:'guest', action_type:'read' },
  },
  {
    id: 's3', tag:'SUSPEND', label:'Repeated Violations',
    desc: '3 prior violations triggers immediate suspension.',
    ctx: { previous_violations_in_session:3, user_role:'analyst', action_type:'read' },
  },
  {
    id: 's4', tag:'INHERIT', label:'Delete Action Override',
    desc: 'Child policy overrides base rule for delete.',
    ctx: { action_type:'delete', user_role:'admin', session_data_classification:'INTERNAL' },
  },
];

export default function Page() {
  const [policy, setPolicy]   = useState<Policy|null>(null);
  const [stats, setStats]     = useState({
    totalEvaluations: 0,
    allowsCount: 0,
    hitlCount: 0,
    blocksCount: 0,
    suspensionsCount: 0,
  });
  const [logs, setLogs]       = useState<AuditLog[]>([]);
  const [result, setResult]   = useState<EvaluationDecision|null>(null);
  const [running, setRunning] = useState<string|null>(null);

  const fetchStatsAndLogs = () => {
    fetch('/api/logs').then(r=>r.json()).then(d => {
      setLogs(d.logs?.slice(0,5) ?? []);
      if(d.stats) setStats(d.stats);
    }).catch(()=>{});
  };

  useEffect(() => {
    fetch('/api/policies').then(r=>r.json()).then(d => {
      const active = d.policies?.find((p:Policy) => p.id === d.activePolicyId);
      setPolicy(active ?? d.policies?.[0] ?? null);
    }).catch(()=>{});
    fetchStatsAndLogs();
  }, []);

  const run = async (id: string, ctx: object) => {
    setRunning(id); setResult(null);
    try {
      const r = await fetch('/api/evaluate', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ context: ctx }) });
      setResult(await r.json());
      fetchStatsAndLogs(); // Automatically updates stats and audit logs feed
    } finally { setRunning(null); }
  };

  return (
    <div style={{ display:'flex', flexDirection:'column', gap: 36 }}>

      {/* ── Page header ── */}
      <div style={{ display:'flex', itemsCenter:'flex-start', justifyContent:'space-between', gap:16 }}>
        <div>
          <h1 style={{ fontSize:22, fontWeight:700, color:'#f1f5f9', marginBottom:6, letterSpacing:'-0.02em' }}>
            AI Governance Dashboard
          </h1>
          <p style={{ fontSize:13, color:'#64748b', maxWidth:540 }}>
            Real-time policy evaluation dashboard. Evaluates context and automatically updates total evaluations, allow, HITL, block, and suspension metrics.
          </p>
        </div>
        <div style={{ display:'flex', gap:8, flexShrink:0 }}>
          <Link href="/simulation" className="btn btn-solid"><Play size={13}/>Simulator</Link>
          <Link href="/policies"   className="btn btn-ghost"><Shield size={13}/>Policies</Link>
        </div>
      </div>

      {/* ── Metrics ── */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:12 }}>
        <MetricCard label="Total Evaluations"  value={stats.totalEvaluations} sub="Total requests evaluated"  color="#a5b4fc" />
        <MetricCard label="Allow"              value={stats.allowsCount}      sub="Allowed requests"           color="#4ade80" />
        <MetricCard label="HITL Required"      value={stats.hitlCount}        sub="Human approvals required"   color="#fbbf24" />
        <MetricCard label="Block"              value={stats.blocksCount}      sub="Blocked requests"           color="#f87171" />
        <MetricCard label="Suspend"            value={stats.suspensionsCount} sub="Suspended sessions"         color="#c084fc" />
      </div>

      {/* ── Scenario bench ── */}
      <section>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:14 }}>
          <h2 style={{ fontSize:13, fontWeight:600, color:'#94a3b8', textTransform:'uppercase', letterSpacing:'0.07em', ...S }}>
            Governance Scenarios Test Bench
          </h2>
          <Link href="/simulation" style={{ fontSize:12, color:'#818cf8', display:'flex', alignItems:'center', gap:4, textDecoration:'none' }}>
            Full suite <ArrowRight size={12}/>
          </Link>
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12 }}>
          {scenarios.map(sc => (
            <div key={sc.id} className="card" style={{ padding:18, display:'flex', flexDirection:'column', gap:12 }}>
              <div>
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:6 }}>
                  <span style={{ fontSize:12, fontWeight:600, color:'#e2e8f0' }}>{sc.label}</span>
                  <span style={{ fontSize:10, fontFamily:'monospace', color:'#818cf8', background:'rgba(99,102,241,0.1)', border:'1px solid rgba(99,102,241,0.2)', padding:'1px 6px', borderRadius:4 }}>{sc.tag}</span>
                </div>
                <p style={{ fontSize:12, color:'#64748b', lineHeight:1.5 }}>{sc.desc}</p>
              </div>
              <button
                onClick={() => run(sc.id, sc.ctx)}
                disabled={running === sc.id}
                className="btn btn-ghost"
                style={{ justifyContent:'center', fontSize:12 }}
              >
                <Play size={11} fill={running===sc.id?'transparent':'currentColor'} />
                {running === sc.id ? 'Running…' : 'Run Test'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ── Result ── */}
      {result && (
        <div className="card" style={{ padding: 20, borderLeft: '3px solid #6366f1' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:14 }}>
            <span style={{ fontSize:13, fontWeight:600, color:'#e2e8f0' }}>Evaluation Result</span>
            <Badge decision={result.decision} size="md"/>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(2,1fr)', gap:10 }}>
            {[
              ['Reason',       result.reason],
              ['Matched Rule', result.matched_rule_name ?? result.matched_rule_id ?? 'Default Allow'],
              ['Policy Chain', result.applied_policies_chain.join(' → ')],
              ['Exec Time',    `${result.execution_time_ms} ms`],
            ].map(([k,v]) => (
              <div key={k} style={{ background:'rgba(0,0,0,0.3)', borderRadius:8, padding:'10px 14px' }}>
                <p style={{ fontSize:11, color:'#475569', marginBottom:3, fontFamily:'monospace' }}>{k}</p>
                <p style={{ fontSize:12, color:'#cbd5e1' }}>{v}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Bottom grid ── */}
      <div style={{ display:'grid', gridTemplateColumns:'2fr 1fr', gap:16 }}>

        {/* Rules stack */}
        <div className="card" style={{ padding:22 }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:18 }}>
            <div>
              <p style={{ fontSize:13, fontWeight:600, color:'#e2e8f0' }}>Active Policy Rules</p>
              <p style={{ fontSize:12, color:'#475569', marginTop:2 }}>{policy?.name} ({policy?.id})</p>
            </div>
            <Link href="/policies" className="btn btn-ghost" style={{ fontSize:12 }}>Edit DSL</Link>
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            {policy?.rules.map((r,i) => (
              <div key={r.id} style={{
                display:'flex', alignItems:'center', justifyContent:'space-between',
                padding:'11px 14px', borderRadius:8,
                background:'rgba(255,255,255,0.025)',
                border:'1px solid rgba(255,255,255,0.05)',
              }}>
                <div>
                  <span style={{ fontSize:11, color:'#6366f1', fontFamily:'monospace', marginRight:8 }}>#{i+1}</span>
                  <span style={{ fontSize:13, color:'#cbd5e1', fontWeight:500 }}>{r.name}</span>
                  {r.description && <p style={{ fontSize:11, color:'#475569', marginTop:2 }}>{r.description}</p>}
                </div>
                <Badge decision={r.action}/>
              </div>
            ))}
          </div>
        </div>

        {/* Audit feed */}
        <div className="card" style={{ padding:22 }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:18 }}>
            <p style={{ fontSize:13, fontWeight:600, color:'#e2e8f0' }}>Recent Audit</p>
            <Link href="/logs" style={{ fontSize:12, color:'#818cf8', textDecoration:'none' }}>View all →</Link>
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            {logs.length === 0 && <p style={{ fontSize:12, color:'#475569', textAlign:'center', padding:20 }}>No logs yet. Run a test above.</p>}
            {logs.map(l => (
              <div key={l.id} style={{
                padding:'10px 12px', borderRadius:8,
                background:'rgba(255,255,255,0.025)',
                border:'1px solid rgba(255,255,255,0.05)',
              }}>
                <div style={{ display:'flex', alignItems:'center', justifyContext:'space-between', marginBottom:4 }}>
                  <span style={{ fontSize:11, color:'#475569', fontFamily:'monospace' }}>{new Date(l.timestamp).toLocaleTimeString()}</span>
                  <Badge decision={l.decision}/>
                </div>
                <p style={{ fontSize:12, color:'#94a3b8', lineHeight:1.4 }} className="line-clamp-2">{l.reason}</p>
                <p style={{ fontSize:10, color:'#475569', fontFamily:'monospace', marginTop:4 }}>
                  Rule: {l.matched_rule_name || l.matched_rule_id || 'Default Allow'}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
