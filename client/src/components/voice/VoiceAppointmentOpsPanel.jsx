import React, { useEffect, useState } from 'react';
import { PhoneCall, Calendar, Bell, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';

export default function VoiceAppointmentOpsPanel({ activeWorkspace }) {
  const [calls, setCalls] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [callForm, setCallForm] = useState({ toNumber: '', provider: 'SANDBOX_TEST', recordingConsent: true });
  const [apptForm, setApptForm] = useState({ title: '', attendeeName: '', attendeeEmail: '', startTime: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      const [c, a] = await Promise.all([api.getVoiceOpsCalls(), api.getVoiceOpsAppointments()]);
      if (c?.success) setCalls(c.calls || []);
      if (a?.success) setAppointments(a.appointments || []);
    } catch {
      setErr('Failed to load voice & appointment operations.');
    }
  };

  useEffect(() => { load(); }, [activeWorkspace?._id]);

  const handleCall = async (e) => {
    e.preventDefault(); setMsg(''); setErr('');
    const res = await api.initiateVoiceOpsCall(callForm);
    if (res?.success) {
      setMsg(`Test call ${res.call.callId} queued (${res.call.provider}).`);
      setCallForm({ ...callForm, toNumber: '' });
      load();
    } else setErr(res?.message || 'Call initiation failed.');
  };

  const handleBook = async (e) => {
    e.preventDefault(); setMsg(''); setErr('');
    const res = await api.bookVoiceOpsAppointment({
      ...apptForm,
      startTime: new Date(apptForm.startTime).toISOString(),
    });
    if (res?.success) {
      setMsg(`Appointment "${res.appointment.title}" confirmed.`);
      setApptForm({ title: '', attendeeName: '', attendeeEmail: '', startTime: '' });
      load();
    } else setErr(res?.message || 'Booking conflict or invalid slot.');
  };

  return (
    <div style={{ marginBottom: '20px', padding: '16px', borderRadius: '14px', border: '1px solid var(--vy-border-accent)', background: 'var(--vy-bg-surface)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ fontWeight: 800, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <PhoneCall size={15} style={{ color: 'var(--vy-accent-primary)' }} /> Voice & Appointment Operations
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button type="button" onClick={async () => { const r = await api.dispatchVoiceOpsReminders(); if (r?.success) { setMsg(`Dispatched ${r.dispatchedCount} reminder(s).`); load(); } }} style={btnSecondary}>
            <Bell size={12} /> Dispatch Due Reminders
          </button>
          <button type="button" onClick={load} style={btnSecondary}><RefreshCw size={12} /></button>
        </div>
      </div>

      {msg && <div style={{ fontSize: '12px', color: 'var(--vy-status-live)' }}><CheckCircle2 size={13} /> {msg}</div>}
      {err && <div style={{ fontSize: '12px', color: 'var(--vy-status-danger)' }}><AlertCircle size={13} /> {err}</div>}

      <form onSubmit={handleCall} style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr auto auto', gap: '8px', alignItems: 'center' }}>
        <input required value={callForm.toNumber} onChange={(e) => setCallForm({ ...callForm, toNumber: e.target.value })} placeholder="Phone (+91... / +1...)" style={inputStyle} />
        <select value={callForm.provider} onChange={(e) => setCallForm({ ...callForm, provider: e.target.value })} style={inputStyle}>
          <option value="SANDBOX_TEST">SANDBOX_TEST</option>
          <option value="EXOTEL">EXOTEL</option>
          <option value="TELNYX">TELNYX</option>
          <option value="BLAND_AI">BLAND_AI</option>
        </select>
        <label style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--vy-text-secondary)' }}>
          <input type="checkbox" checked={callForm.recordingConsent} onChange={(e) => setCallForm({ ...callForm, recordingConsent: e.target.checked })} /> Consent
        </label>
        <button type="submit" style={btnPrimary}>Queue Call</button>
      </form>

      <form onSubmit={handleBook} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1.2fr 1.2fr auto', gap: '8px' }}>
        <input required value={apptForm.title} onChange={(e) => setApptForm({ ...apptForm, title: e.target.value })} placeholder="Meeting title" style={inputStyle} />
        <input required value={apptForm.attendeeName} onChange={(e) => setApptForm({ ...apptForm, attendeeName: e.target.value })} placeholder="Attendee name" style={inputStyle} />
        <input required type="email" value={apptForm.attendeeEmail} onChange={(e) => setApptForm({ ...apptForm, attendeeEmail: e.target.value })} placeholder="Attendee email" style={inputStyle} />
        <input required type="datetime-local" value={apptForm.startTime} onChange={(e) => setApptForm({ ...apptForm, startTime: e.target.value })} style={inputStyle} />
        <button type="submit" style={btnPrimary}><Calendar size={12} /> Book</button>
      </form>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <div>
          <div style={{ fontSize: '11px', fontWeight: 700, marginBottom: '6px' }}>Recent Calls ({calls.length})</div>
          {calls.slice(0, 5).map((c) => (
            <div key={c._id} style={{ ...rowStyle, marginBottom: '5px' }}>
              <span>{c.toNumber} • <em>{c.outcome}</em></span>
              <div style={{ display: 'flex', gap: '4px' }}>
                {c.outcome === 'PENDING' && (
                  <button type="button" onClick={async () => { await api.recordVoiceOpsOutcome(c.callId, { outcome: 'INTERESTED', summary: 'Follow-up requested' }); load(); }} style={btnSecondary}>Log Outcome</button>
                )}
                {!c.escalatedToHuman && (
                  <button type="button" onClick={async () => { await api.escalateVoiceOpsCall(c.callId, 'Manual takeover'); load(); }} style={btnSecondary}>Escalate</button>
                )}
              </div>
            </div>
          ))}
        </div>
        <div>
          <div style={{ fontSize: '11px', fontWeight: 700, marginBottom: '6px' }}>Appointments ({appointments.length})</div>
          {appointments.slice(0, 5).map((a) => (
            <div key={a._id} style={{ ...rowStyle, marginBottom: '5px' }}>
              <span><strong>{a.title}</strong> [{a.status}]</span>
              {a.status !== 'CANCELLED' && (
                <button type="button" onClick={async () => { await api.cancelVoiceOpsAppointment(a._id, 'Cancelled from dashboard'); load(); }} style={btnSecondary}>Cancel</button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const rowStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', padding: '7px 9px', borderRadius: '8px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)', fontSize: '11px' };
const inputStyle = { width: '100%', boxSizing: 'border-box', padding: '7px 10px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-input)', color: 'var(--vy-text-primary)', fontSize: '12px' };
const btnSecondary = { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 9px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)', color: 'var(--vy-text-primary)', fontSize: '11px', fontWeight: 600, cursor: 'pointer' };
const btnPrimary = { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 11px', borderRadius: '8px', border: 'none', background: 'var(--vy-accent-primary)', color: '#052217', fontSize: '11px', fontWeight: 700, cursor: 'pointer' };
