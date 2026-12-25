import React, { useEffect, useState } from 'react';
import { Briefcase, Users, RefreshCw, TrendingUp, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';

export default function SalesPipelinePanel({ activeWorkspace }) {
  const sym = (activeWorkspace?.currency || 'INR') === 'INR' ? '₹' : '$';
  const [stages, setStages] = useState([]);
  const [deals, setDeals] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [report, setReport] = useState(null);
  const [form, setForm] = useState({ title: '', value: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      const [st, d, c, r] = await Promise.all([
        api.getPipelineStages(),
        api.getPipelineDeals(),
        api.getPipelineCustomers(),
        api.getPipelineConversionReport(),
      ]);
      if (st?.success) setStages(st.pipeline?.stages || []);
      if (d?.success) setDeals(d.deals || []);
      if (c?.success) setCustomers(c.customers || []);
      if (r?.success) setReport(r);
    } catch {
      setErr('Failed to load sales pipeline.');
    }
  };

  useEffect(() => { load(); }, [activeWorkspace?._id]);

  const handleCreateDeal = async (e) => {
    e.preventDefault(); setMsg(''); setErr('');
    const res = await api.createPipelineDeal({ title: form.title, value: Number(form.value) || 0, stageKey: 'OPPORTUNITY' });
    if (res?.success) {
      setMsg(`Created opportunity "${res.deal.title}" (${sym}${res.deal.value}).`);
      setForm({ title: '', value: '' });
      load();
    } else setErr(res?.message || 'Could not create deal.');
  };

  const handleMove = async (dealId, stageKey) => {
    setMsg(''); setErr('');
    const payload = { stageKey };
    if (stageKey === 'LOST') payload.lostReason = 'Budget / timing mismatch';
    const res = await api.moveDealStage(dealId, payload);
    if (res?.success) {
      setMsg(`Moved deal to ${stageKey}${res.customer ? ' & promoted to Customer!' : ''}.`);
      load();
    } else setErr(res?.message || 'Could not move stage.');
  };

  return (
    <div style={{ marginBottom: '20px', padding: '16px', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ fontWeight: 800, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Briefcase size={15} style={{ color: 'var(--vy-accent-primary)' }} /> Sales Pipeline & Customer Management
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
          <span>Pipeline: <strong>{sym}{(report?.summary?.totalPipelineValue ?? 0).toLocaleString()}</strong></span>
          <span>Expected: <strong>{sym}{(report?.summary?.totalExpectedRevenue ?? 0).toLocaleString()}</strong></span>
          <span>Win Rate: <strong>{report?.summary?.winRatePercent ?? 0}%</strong></span>
          <span><Users size={12} /> Customers: <strong>{customers.length}</strong></span>
          <button type="button" onClick={load} style={btnSecondary}><RefreshCw size={12} /></button>
        </div>
      </div>

      {msg && <div style={{ fontSize: '12px', color: 'var(--vy-status-live)' }}><CheckCircle2 size={13} /> {msg}</div>}
      {err && <div style={{ fontSize: '12px', color: 'var(--vy-status-danger)' }}><AlertCircle size={13} /> {err}</div>}

      <form onSubmit={handleCreateDeal} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: '8px' }}>
        <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="New opportunity / deal title" style={inputStyle} />
        <input type="number" required value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder={`Value (${sym})`} style={inputStyle} />
        <button type="submit" style={btnPrimary}><TrendingUp size={13} /> Create Deal</button>
      </form>

      {deals.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {deals.slice(0, 10).map((d) => (
            <div key={d._id} style={rowStyle}>
              <div>
                <strong>{d.title}</strong> • {sym}{Number(d.value || 0).toLocaleString()} <span style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>(Expected: {sym}{Number(d.expectedRevenue || 0).toLocaleString()} @ {d.probability}%)</span>
              </div>
              <select value={d.stageKey} onChange={(e) => handleMove(d._id, e.target.value)} style={{ ...inputStyle, width: '160px', padding: '5px 8px', fontSize: '11px' }}>
                {stages.map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const rowStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', padding: '8px 10px', borderRadius: '8px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)', fontSize: '12px' };
const inputStyle = { width: '100%', boxSizing: 'border-box', padding: '7px 10px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-input)', color: 'var(--vy-text-primary)', fontSize: '12px' };
const btnSecondary = { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 9px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)', color: 'var(--vy-text-primary)', fontSize: '11px', fontWeight: 600, cursor: 'pointer' };
const btnPrimary = { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 11px', borderRadius: '8px', border: 'none', background: 'var(--vy-accent-primary)', color: '#052217', fontSize: '11px', fontWeight: 700, cursor: 'pointer' };
