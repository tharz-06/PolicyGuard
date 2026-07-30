'use client';
import { useEffect, useState } from 'react';
import { Play, Sparkles, Clock } from 'lucide-react';
import { Badge } from '@/components/Badge';
import type { Policy, EvaluationDecision } from '@/types/engine';

const FIELD: React.CSSProperties = { display:'flex', flexDirection:'column' as const, gap:5 };
const LABEL: React.CSSProperties = { fontSize:11, fontFamily:'monospace', color:'#64748b', textTransform:'uppercase' as const, letterSpacing:'0.07em' };

/**
 * Convert a datetime-local string ("2026-07-30T11:13") to a full ISO 8601 string.
 * Returns null if the input is empty or unparseable.
 */
function localToISO(localStr: string): string | null {
  if (!localStr || localStr.trim() === '') return null;
  const d = new Date(localStr);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

/**
 * Convert an ISO 8601 string to the format required by <input type="datetime-local">.
 * Slices to "YYYY-MM-DDTHH:mm" (16 chars).
 */
function isoToLocal(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  // Build a local-time string padded to HH:mm
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    d.getFullYear() + '-' +
    pad(d.getMonth() + 1) + '-' +
    pad(d.getDate()) + 'T' +
    pad(d.getHours()) + ':' +
    pad(d.getMinutes())
  );
}

export default function SimulationPage() {
  const [policies, setPolicies]   = useState<Policy[]>([]);
  const [policyId, setPolicyId]   = useState('child-ai-agent-policy');

  // localTs drives the datetime-local picker; ctx.timestamp is the ISO string sent to the API.
  const [localTs, setLocalTs]     = useState<string>(() => isoToLocal(new Date().toISOString()));
  const [tsError, setTsError]     = useState<string>('');

  const [ctx, setCtx]             = useState({
    timestamp: new Date().toISOString(),   // will stay in sync via handleTimestampChange
    user_role: 'developer',
    session_data_classification: 'INTERNAL',
    agent_id: 'agent-copilot-01',
    action_type: 'write',
    data_scope_size: 15,
    previous_violations_in_session: 0,
  });
  const [result,  setResult]   = useState<EvaluationDecision|null>(null);
  const [suite,   setSuite]    = useState<any[]>([]);
  const [loading, setLoading]  = useState(false);
  const [running, setRunning]  = useState(false);

  useEffect(() => {
    fetch('/api/policies').then(r=>r.json()).then(d => setPolicies(d.policies ?? []));
  }, []);

  /** Called whenever the datetime-local picker changes. */
  const handleTimestampChange = (value: string) => {
    setLocalTs(value);
    setTsError('');
    const iso = localToISO(value);
    if (iso) {
      setCtx(p => ({ ...p, timestamp: iso }));
    }
  };

  /** Reset the picker and context timestamp to right now. */
  const useCurrentTime = () => {
    const now = new Date();
    setLocalTs(isoToLocal(now.toISOString()));
    setCtx(p => ({ ...p, timestamp: now.toISOString() }));
    setTsError('');
  };

  const evaluate = async () => {
    // Validate timestamp before sending to engine
    if (!localTs || localTs.trim() === '') {
      setTsError('Request time is required.');
      return;
    }
    const iso = localToISO(localTs);
    if (!iso) {
      setTsError('Invalid date/time. Please pick a valid date and time.');
      return;
    }
    setTsError('');
    setLoading(true); setResult(null);
    try {
      // Always send the freshly-converted ISO string to guarantee accuracy
      const r = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ context: { ...ctx, timestamp: iso }, policyId }),
      });
      setResult(await r.json());
    } finally { setLoading(false); }
  };

  const runSuite = async () => {
    setRunning(true); setSuite([]);
    try {
      const r = await fetch('/api/simulate', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ targetPolicyId: policyId }) });
      const d = await r.json();
      setSuite(d.results ?? []);
    } finally { setRunning(false); }
  };

  const upCtx = (k: string, v: any) => setCtx(p => ({ ...p, [k]: v }));

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:32 }}>

      {/* Header */}
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:12 }}>
        <div>
          <h1 style={{ fontSize:22, fontWeight:700, color:'#f1f5f9', letterSpacing:'-0.02em' }}>Simulation Harness</h1>
          <p style={{ fontSize:13, color:'#64748b', marginTop:4 }}>Build a runtime context, select a policy, and evaluate the engine's decision. Run the preset scenario suite to verify governance rules.</p>
        </div>
        <div style={{ display:'flex', gap:8, flexShrink:0 }}>
          <select value={policyId} onChange={e=>setPolicyId(e.target.value)} className="select" style={{ width:'auto', fontSize:12 }}>
            {policies.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button onClick={runSuite} disabled={running} className="btn btn-ghost"><Sparkles size={13}/>{running?'Running…':'Run Suite'}</button>
        </div>
      </div>

      {/* Suite results */}
      {suite.length > 0 && (
        <div className="card" style={{ padding:22 }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
            <span style={{ fontSize:13, fontWeight:600, color:'#e2e8f0' }}>Scenario Suite Results</span>
            <span style={{ fontSize:12, fontFamily:'monospace', color:'#4ade80', background:'rgba(74,222,128,0.08)', border:'1px solid rgba(74,222,128,0.18)', padding:'3px 10px', borderRadius:20 }}>
              {suite.filter(r=>r.passed).length}/{suite.length} Passed
            </span>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(2,1fr)', gap:10 }}>
            {suite.map((item, i) => (
              <div key={i} style={{
                padding:'14px 16px', borderRadius:9,
                background: item.passed ? 'rgba(74,222,128,0.04)' : 'rgba(248,113,113,0.04)',
                border: `1px solid ${item.passed ? 'rgba(74,222,128,0.15)' : 'rgba(248,113,113,0.15)'}`,
              }}>
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:8 }}>
                  <span style={{ fontSize:13, fontWeight:600, color:'#e2e8f0' }}>{item.scenario.title}</span>
                  <Badge decision={item.decision.decision}/>
                </div>
                <p style={{ fontSize:12, color:'#64748b', lineHeight:1.5 }}>{item.notes}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Context + Result */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>

        {/* Context builder */}
        <div className="card" style={{ padding:22 }}>
          <p style={{ fontSize:13, fontWeight:600, color:'#e2e8f0', marginBottom:18 }}>Runtime Context</p>
          <div style={{ display:'flex', flexDirection:'column', gap:14 }}>

            <div style={FIELD}>
              <label style={LABEL}>Request Time</label>

              {/* Picker row: datetime-local input + Use Current Time button */}
              <div style={{ display:'flex', gap:8 }}>
                <input
                  id="sim-timestamp-picker"
                  className="input"
                  type="datetime-local"
                  value={localTs}
                  onChange={e => handleTimestampChange(e.target.value)}
                  style={{
                    flex: 1,
                    colorScheme: 'dark',
                    borderColor: tsError ? 'rgba(248,113,113,0.5)' : undefined,
                  }}
                />
                <button
                  type="button"
                  onClick={useCurrentTime}
                  title="Reset to current local time"
                  className="btn btn-ghost"
                  style={{ flexShrink: 0, gap: 5, fontSize: 12, padding: '7px 11px' }}
                >
                  <Clock size={12} />
                  Now
                </button>
              </div>

              {/* Validation error */}
              {tsError && (
                <span style={{ fontSize:11, color:'#f87171' }}>{tsError}</span>
              )}

              {/* Help text: show ISO preview so users know what gets sent */}
              {!tsError && localTs && (
                <span style={{ fontSize:11, color:'#475569', fontFamily:'monospace' }}>
                  Sends: {localToISO(localTs) ?? '—'}
                </span>
              )}

              <span style={{ fontSize:11, color:'#334155' }}>
                Tip: 9 PM–6 AM triggers the after-hours HITL rule.
              </span>
            </div>

            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
              <div style={FIELD}>
                <label style={LABEL}>User Role</label>
                <select className="select" value={ctx.user_role} onChange={e=>upCtx('user_role',e.target.value)}>
                  {['developer','admin','analyst','guest','auditor'].map(v=><option key={v}>{v}</option>)}
                </select>
              </div>
              <div style={FIELD}>
                <label style={LABEL}>Action Type</label>
                <select className="select" value={ctx.action_type} onChange={e=>upCtx('action_type',e.target.value)}>
                  {['write','read','delete','execute','export'].map(v=><option key={v}>{v}</option>)}
                </select>
              </div>
            </div>

            <div style={FIELD}>
              <label style={LABEL}>Data Classification</label>
              <select className="select" value={ctx.session_data_classification} onChange={e=>upCtx('session_data_classification',e.target.value)}>
                {['PUBLIC','INTERNAL','CONFIDENTIAL','PHI','PII'].map(v=><option key={v}>{v}</option>)}
              </select>
            </div>

            <div style={FIELD}>
              <label style={LABEL}>Agent ID</label>
              <input className="input" value={ctx.agent_id} onChange={e=>upCtx('agent_id',e.target.value)} />
            </div>

            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
              <div style={FIELD}>
                <label style={LABEL}>Data Scope (records)</label>
                <input className="input" type="number" value={ctx.data_scope_size} onChange={e=>upCtx('data_scope_size',+e.target.value)} />
              </div>
              <div style={FIELD}>
                <label style={LABEL}>Prior Violations</label>
                <input className="input" type="number" value={ctx.previous_violations_in_session} onChange={e=>upCtx('previous_violations_in_session',+e.target.value)} />
                <span style={{ fontSize:11, color:'#475569' }}>&gt; 2 triggers suspension</span>
              </div>
            </div>

            <button onClick={evaluate} disabled={loading} className="btn btn-solid" style={{ justifyContent:'center', marginTop:6 }}>
              <Play size={13} fill="currentColor"/>{loading?'Evaluating…':'Evaluate Context'}
            </button>
          </div>
        </div>

        {/* Decision trace */}
        <div className="card" style={{ padding:22 }}>
          <p style={{ fontSize:13, fontWeight:600, color:'#e2e8f0', marginBottom:18 }}>Decision Trace</p>

          {!result ? (
            <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height:300, color:'#334155', fontSize:13, gap:8, textAlign:'center' }}>
              <Play size={28} strokeWidth={1}/>
              <span>Configure the context and click<br/>"Evaluate Context" to see results.</span>
            </div>
          ) : (
            <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
              <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 16px', borderRadius:9, background:'rgba(0,0,0,0.3)', border:'1px solid rgba(255,255,255,0.07)' }}>
                <span style={{ fontSize:13, color:'#94a3b8' }}>Decision</span>
                <Badge decision={result.decision} size="md"/>
              </div>

              {[
                ['Reason', result.reason],
                ['Matched Rule', result.matched_rule_name ?? 'Default Allow'],
                ['Policy Chain', result.applied_policies_chain.join(' → ')],
                ['Exec Time', `${result.execution_time_ms} ms`],
                ['Rules Evaluated', `${result.evaluated_rules_count}`],
              ].map(([k,v]) => (
                <div key={k} style={{ padding:'10px 14px', borderRadius:8, background:'rgba(255,255,255,0.025)', border:'1px solid rgba(255,255,255,0.05)' }}>
                  <p style={{ fontSize:11, fontFamily:'monospace', color:'#475569', marginBottom:3 }}>{k}</p>
                  <p style={{ fontSize:12, color:'#cbd5e1', lineHeight:1.5 }}>{v}</p>
                </div>
              ))}

              <div>
                <p style={{ fontSize:11, fontFamily:'monospace', color:'#475569', marginBottom:8 }}>RULE EVALUATIONS</p>
                <div style={{ display:'flex', flexDirection:'column', gap:5, maxHeight:180, overflowY:'auto' }}>
                  {result.rule_evaluations?.map((e,i) => (
                    <div key={i} style={{
                      display:'flex', alignItems:'center', justifyContent:'space-between',
                      padding:'7px 10px', borderRadius:7, fontSize:11, fontFamily:'monospace',
                      background: e.passed ? 'rgba(74,222,128,0.06)' : 'rgba(255,255,255,0.02)',
                      border: `1px solid ${e.passed ? 'rgba(74,222,128,0.15)' : 'rgba(255,255,255,0.04)'}`,
                      color: e.passed ? '#4ade80' : '#475569',
                    }}>
                      <span>{e.ruleName}</span>
                      <span>{e.passed ? 'MATCH' : 'skip'}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
