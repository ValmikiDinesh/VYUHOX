import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  Clock,
  CheckCircle2,
  AlertTriangle,
  History,
  RefreshCw,
} from 'lucide-react';
import { api } from '../../services/api';

export default function CrmLifecyclePanel({ activeWorkspace }) {
  const [crmLeads, setCrmLeads] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [selectedLead, setSelectedLead] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', company: '', requirements: '', sourceChannel: 'MANUAL' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      const [l, a] = await Promise.all([api.getCrmLeads(), api.getCrmAnalytics()]);
      if (l?.success) setCrmLeads(l.leads || []);
      if (a?.success) setAnalytics(a);
    } catch {
      setErr('Failed to load CRM intelligence.');
    }
  };

  useEffect(() => { load(); }, [activeWorkspace?._id]);

  const handleCreate = async (e) => {
    e.preventDefault(); setMsg(''); setErr('');
    const res = await api.createCrmLead(form);
    if (res?.success) {
      setMsg(res.duplicate ? 'Duplicate detected & merged cleanly into existing lead.' : `Captured lead (Score: ${res.lead.score}/100, Intent: ${res.lead.customerIntent}).`);
      setForm({ name: '', email: '', phone: '', company: '', requirements: '', sourceChannel: 'MANUAL' });
      setSelectedLead(res.lead);
      load();
    } else setErr(res?.message || 'Failed to create lead.');
  };

  const handleRunEscalations = async () => {
    const res = await api.runCrmEscalations();
    if (res?.success) {
      setMsg(`Escalation check complete: ${res.escalatedCount} overdue follow-up(s) escalated.`);
      load();
    }
  };

  return (
    <div style={{ marginBottom: '20px', padding: '16px', borderRadius: '14px', border: '1px solid var(--vy-border-accent)', background: 'var(--vy-bg-surface)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ fontWeight: 800, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <UserPlus size={15} style={{ color: 'var(--vy-accent-primary)' }} /> CRM Capture, Qualification & Follow-Up Automation
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
          <span>Leads: <strong>{analytics?.totals?.totalLeads ?? 0}</strong></span>
          <span>Qualified: <strong>{analytics?.totals?.qualifiedCount ?? 0}</strong></span>
          <span>Conv: <strong>{analytics?.totals?.conversionRate ?? 0}%</strong></span>
          <span>Overdue: <strong style={{ color: (analytics?.totals?.overdueFollowUps ?? 0) > 0 ? 'var(--vy-status-danger)' : 'inherit' }}>{analytics?.totals?.overdueFollowUps ?? 0}</strong></span>
          <button type="button" onClick={handleRunEscalations} style={btnSecondary}><AlertTriangle size={12} /> Run Escalations</button>
          <button type="button" onClick={load} style={btnSecondary}><RefreshCw size={12} /></button>
        </div>
      </div>

      {msg && <div style={{ fontSize: '12px', color: 'var(--vy-status-live)' }}><CheckCircle2 size={13} /> {msg}</div>}
      {err && <div style={{ fontSize: '12px', color: 'var(--vy-status-danger)' }}>{err}</div>}

      <form onSubmit={handleCreate} style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr 1fr 1fr 1.2fr auto', gap: '8px' }}>
        <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Name" style={inputStyle} />
        <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Email" style={inputStyle} />
        <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" style={inputStyle} />
        <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="Company" style={inputStyle} />
        <input value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} placeholder="Requirements" style={inputStyle} />
        <button type="submit" style={btnPrimary}>Capture Lead</button>
      </form>

      {crmLeads.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '220px', overflowY: 'auto' }}>
          {crmLeads.slice(0, 8).map((l) => (
            <div key={l._id} style={rowStyle}>
              <div>
                <strong>{l.name}</strong> <span style={{ fontSize: '11px', color: 'var(--vy-accent-hi)' }}>[{l.sourceChannel || l.source} • Score {l.score} • {l.priority || 'MEDIUM'}]</span>
                <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
                  Stage: {l.stage} • Qual: {l.qualification?.status || 'UNQUALIFIED'} • Assignee: {l.assignedTo?.name || 'Unassigned'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button type="button" onClick={async () => { const r = await api.qualifyCrmLead(l._id, { status: 'QUALIFIED', need: l.requirements || 'Verified need' }); if (r?.success) { setSelectedLead(r.lead); load(); } }} style={btnSecondary}>Qualify</button>
                <button type="button" onClick={async () => { const r = await api.scheduleCrmFollowUp(l._id, { dueAt: new Date(Date.now() + 86400000).toISOString(), note: 'Discovery call follow-up' }); if (r?.success) { setSelectedLead(r.lead); load(); } }} style={btnSecondary}><Clock size={12} /> Follow-Up</button>
                <button type="button" onClick={() => setSelectedLead(l)} style={btnSecondary}><History size={12} /> Trace</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedLead && (
        <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)', fontSize: '11px' }}>
          <div style={{ fontWeight: 700, marginBottom: '6px' }}>Activity History — {selectedLead.name} ({selectedLead.activityHistory?.length || 0} events)</div>
          {(selectedLead.activityHistory || []).slice(-6).reverse().map((ev, idx) => (
            <div key={idx} style={{ color: 'var(--vy-text-secondary)', marginBottom: '2px' }}>
              <strong>[{ev.type}]</strong> {ev.message} <span style={{ opacity: 0.7 }}>({ev.actor})</span>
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
