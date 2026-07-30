'use client';
import { useEffect, useState } from 'react';
import { Save, Plus, CheckCircle, AlertCircle } from 'lucide-react';
import { Badge } from '@/components/Badge';
import type { Policy } from '@/types/engine';

export default function PoliciesPage() {
  const [policies,    setPolicies]    = useState<Policy[]>([]);
  const [selId,       setSelId]       = useState('child-ai-agent-policy');
  const [activeId,    setActiveId]    = useState('child-ai-agent-policy');
  const [dsl,         setDsl]         = useState('');
  const [fmt,         setFmt]         = useState<'yaml'|'json'>('yaml');
  const [inherited,   setInherited]   = useState<any>(null);
  const [status,      setStatus]      = useState<{type:'ok'|'err'; msg:string}|null>(null);
  const [saving,      setSaving]      = useState(false);

  useEffect(() => {
    fetch('/api/policies').then(r=>r.json()).then(d => {
      setPolicies(d.policies ?? []);
      setActiveId(d.activePolicyId);
    });
  }, []);

  useEffect(() => {
    if (!selId) return;
    fetch(`/api/policies/${selId}`).then(r=>r.json()).then(d => {
      setInherited(d.inherited);
      setDsl(fmt === 'yaml' ? d.yaml : d.json);
    });
  }, [selId, fmt]);

  const save = async () => {
    setSaving(true); setStatus(null);
    try {
      const r = await fetch('/api/policies', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ dslContent:dsl, format:fmt }) });
      const d = await r.json();
      if (r.ok) { setStatus({ type:'ok', msg:'Policy saved and validated.' }); fetch('/api/policies').then(r=>r.json()).then(d=>{ setPolicies(d.policies??[]); setActiveId(d.activePolicyId); }); }
      else        setStatus({ type:'err', msg: d.error ?? 'Save failed.' });
    } catch(e:any) { setStatus({ type:'err', msg: e.message }); }
    finally { setSaving(false); }
  };

  const activate = async () => {
    const r = await fetch(`/api/policies/${selId}`, { method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ action:'activate' }) });
    if (r.ok) { setActiveId(selId); setStatus({ type:'ok', msg: `"${selId}" is now the active policy.` }); }
  };

  const newPolicy = () => {
    const id = `policy-${Date.now().toString().slice(-4)}`;
    setDsl(`id: ${id}\nname: Custom Policy\ndescription: New policy.\nversion: 1.0.0\nextends: base-corporate-policy\nis_active: true\nrules:\n  - id: rule-example\n    name: Example Rule\n    priority: 10\n    enabled: true\n    action: require_hitl\n    condition:\n      field: data_scope_size\n      operator: greater_than\n      value: 500\n`);
    setSelId(id);
    setStatus({ type:'ok', msg:'Edit the template and click Save.' });
  };

  const sel = policies.find(p => p.id === selId);

  const LBL: React.CSSProperties = { fontSize:11, color:'#475569', fontFamily:'monospace', textTransform:'uppercase', letterSpacing:'0.07em', marginBottom:6, display:'block' };
  const ROW: React.CSSProperties = { display:'grid', gridTemplateColumns:'1fr 2fr', gap:20 };

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:32 }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:12 }}>
        <div>
          <h1 style={{ fontSize:22, fontWeight:700, color:'#f1f5f9', letterSpacing:'-0.02em' }}>Policy Rules DSL</h1>
          <p style={{ fontSize:13, color:'#64748b', marginTop:4 }}>Define and manage declarative YAML/JSON governance policies with inheritance.</p>
        </div>
        <div style={{ display:'flex', gap:8, flexShrink:0 }}>
          <button onClick={newPolicy} className="btn btn-ghost"><Plus size={13}/>New</button>
          <button onClick={activate} disabled={selId===activeId} className="btn btn-solid">
            {selId===activeId ? '✓ Active' : 'Set Active'}
          </button>
        </div>
      </div>

      {/* Status bar */}
      {status && (
        <div style={{
          display:'flex', alignItems:'center', gap:8, padding:'9px 14px', borderRadius:8, fontSize:12,
          background: status.type==='ok' ? 'rgba(74,222,128,0.07)' : 'rgba(248,113,113,0.07)',
          border: `1px solid ${status.type==='ok' ? 'rgba(74,222,128,0.2)' : 'rgba(248,113,113,0.2)'}`,
          color: status.type==='ok' ? '#4ade80' : '#f87171',
        }}>
          {status.type==='ok' ? <CheckCircle size={13}/> : <AlertCircle size={13}/>}
          {status.msg}
        </div>
      )}

      {/* Body */}
      <div style={ROW}>
        {/* Left panel */}
        <div style={{ display:'flex', flexDirection:'column', gap:16 }}>

          {/* Policy list */}
          <div className="card" style={{ padding:18 }}>
            <span style={LBL}>Policies</span>
            <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
              {policies.map(p => {
                const sel2 = p.id===selId, act = p.id===activeId;
                return (
                  <button key={p.id} onClick={()=>setSelId(p.id)} style={{
                    width:'100%', textAlign:'left', padding:'9px 12px', borderRadius:7,
                    background: sel2 ? 'rgba(99,102,241,0.12)' : 'transparent',
                    border: sel2 ? '1px solid rgba(99,102,241,0.3)' : '1px solid transparent',
                    cursor:'pointer', transition:'all 0.13s',
                  }}>
                    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                      <span style={{ fontSize:13, fontWeight: sel2?600:400, color: sel2?'#e2e8f0':'#94a3b8' }}>{p.name}</span>
                      {act && <span style={{ fontSize:10, fontFamily:'monospace', color:'#4ade80', background:'rgba(74,222,128,0.08)', border:'1px solid rgba(74,222,128,0.18)', padding:'1px 6px', borderRadius:4 }}>ACTIVE</span>}
                    </div>
                    <span style={{ fontSize:11, color:'#475569', fontFamily:'monospace' }}>{p.id}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Inheritance chain */}
          {inherited?.inheritedChain?.length > 0 && (
            <div className="card" style={{ padding:18 }}>
              <span style={LBL}>Inheritance Chain</span>
              <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                {inherited.inheritedChain.map((id:string, i:number) => (
                  <div key={id} style={{ display:'flex', alignItems:'center', gap:8 }}>
                    <span style={{ fontSize:10, fontFamily:'monospace', color:'#6366f1', minWidth:14, textAlign:'right' }}>{i+1}</span>
                    <div style={{ flex:1, padding:'6px 10px', borderRadius:6, background:'rgba(255,255,255,0.03)', border:'1px solid rgba(255,255,255,0.06)' }}>
                      <span style={{ fontSize:12, color:'#cbd5e1', fontFamily:'monospace' }}>{id}</span>
                      <span style={{ fontSize:10, color:'#475569', marginLeft:8 }}>{i===0?'Root':'Child'}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right panel */}
        <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
          {/* Code editor */}
          <div className="card" style={{ padding:20 }}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:14 }}>
              <span style={{ fontSize:13, fontWeight:600, color:'#e2e8f0', fontFamily:'monospace' }}>{selId}.{fmt}</span>
              <div style={{ display:'flex', gap:8 }}>
                {/* format toggle */}
                <div style={{ display:'flex', background:'rgba(0,0,0,0.3)', borderRadius:6, border:'1px solid rgba(255,255,255,0.07)', overflow:'hidden' }}>
                  {(['yaml','json'] as const).map(f => (
                    <button key={f} onClick={()=>setFmt(f)} style={{
                      padding:'4px 12px', fontSize:11, fontFamily:'monospace', fontWeight:500, border:'none', cursor:'pointer',
                      background: fmt===f ? '#6366f1' : 'transparent',
                      color: fmt===f ? '#fff' : '#64748b',
                      transition:'all 0.13s',
                    }}>{f.toUpperCase()}</button>
                  ))}
                </div>
                <button onClick={save} disabled={saving} className="btn btn-solid" style={{ fontSize:12 }}>
                  <Save size={12}/>{saving?'Saving…':'Save'}
                </button>
              </div>
            </div>
            <textarea value={dsl} onChange={e=>setDsl(e.target.value)}
              style={{
                width:'100%', minHeight:320,
                background:'rgba(0,0,0,0.4)',
                border:'1px solid rgba(255,255,255,0.07)',
                borderRadius:8, padding:14,
                color:'#e2e8f0', fontFamily:'monospace', fontSize:12,
                lineHeight:1.7, outline:'none', resize:'vertical',
              }}
              spellCheck={false}
            />
          </div>

          {/* Resolved rules */}
          {inherited?.resolvedRules?.length > 0 && (
            <div className="card" style={{ padding:20 }}>
              <span style={{ fontSize:13, fontWeight:600, color:'#e2e8f0', display:'block', marginBottom:14 }}>Resolved Rules</span>
              <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                {inherited.resolvedRules.map((r:any) => (
                  <div key={r.id} style={{
                    display:'flex', alignItems:'center', justifyContent:'space-between',
                    padding:'10px 14px', borderRadius:8,
                    background:'rgba(255,255,255,0.025)', border:'1px solid rgba(255,255,255,0.05)',
                  }}>
                    <div>
                      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                        <span style={{ fontSize:13, fontWeight:500, color:'#cbd5e1' }}>{r.name}</span>
                        {r.isOverride && <span style={{ fontSize:9, fontFamily:'monospace', color:'#fbbf24', background:'rgba(251,191,36,0.08)', border:'1px solid rgba(251,191,36,0.18)', padding:'1px 5px', borderRadius:3 }}>OVERRIDE</span>}
                        {!r.isOverride && r.inheritedFrom && <span style={{ fontSize:9, fontFamily:'monospace', color:'#818cf8', background:'rgba(99,102,241,0.08)', border:'1px solid rgba(99,102,241,0.18)', padding:'1px 5px', borderRadius:3 }}>INHERITED</span>}
                      </div>
                      {r.description && <p style={{ fontSize:11, color:'#475569', marginTop:2 }}>{r.description}</p>}
                    </div>
                    <Badge decision={r.action}/>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
