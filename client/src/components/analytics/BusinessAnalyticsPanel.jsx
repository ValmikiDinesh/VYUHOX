import React, { useEffect, useState } from 'react';
import { BarChart3, RefreshCw, Info } from 'lucide-react';
import { api } from '../../services/api';

export default function BusinessAnalyticsPanel({ activeWorkspace }) {
  const [days, setDays] = useState(30);
  const [report, setReport] = useState(null);
  const [showDefs, setShowDefs] = useState(false);

  const load = async (winDays = days) => {
    try {
      const res = await api.getAnalyticsOverview(winDays);
      if (res?.success) setReport(res.report);
    } catch {
      // silent
    }
  };

  useEffect(() => {
    load(days);
  }, [activeWorkspace?._id, days]);

  if (!report) return null;
  const sym = (report.workspace?.currency || 'INR') === 'INR' ? '₹' : '$';

  return (
    <div style={{ padding: '16px', borderRadius: '14px', border: '1px solid var(--vy-border-accent)', background: 'var(--vy-bg-surface)', display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ fontWeight: 800, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <BarChart3 size={15} style={{ color: 'var(--vy-accent-primary)' }} /> Unified Business Analytics ({report.workspace?.currency})
        </div>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          {[7, 30, 90].map((d) => (
            <button key={d} type="button" onClick={() => setDays(d)} style={days === d ? btnPrimary : btnSecondary}>
              {d}d
            </button>
          ))}
          <button type="button" onClick={() => setShowDefs(!showDefs)} style={btnSecondary}><Info size={12} /> Definitions</button>
          <button type="button" onClick={() => load(days)} style={btnSecondary}><RefreshCw size={12} /></button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '8px' }}>
        <Tile label="Invoiced Revenue" tag="ACTUAL" value={`${sym}${(report.overview.actual.invoicedRevenue || 0).toLocaleString()}`} />
        <Tile label="Won Deal Value" tag="ACTUAL" value={`${sym}${(report.overview.actual.closedWonDealValue || 0).toLocaleString()}`} />
        <Tile label="Expected Pipeline" tag="ESTIMATE" value={`${sym}${(report.overview.estimates.expectedPipelineRevenue || 0).toLocaleString()}`} />
        <Tile label="CRM Leads" tag="ACTUAL" value={report.crm.totalLeads} />
        <Tile label="Lead Conv. Rate" tag="ACTUAL" value={`${report.crm.conversionRate}%`} />
        <Tile label="Sales Win Rate" tag="ACTUAL" value={`${report.sales.winRate}%`} />
        <Tile label="Ad Spend / ROAS" tag="ACTUAL" value={`${sym}${report.paidAds.spend} • ${report.paidAds.roas}x`} />
        <Tile label="Organic Reach" tag="ACTUAL" value={report.organic.reach} />
        <Tile label="Voice Calls / Bookings" tag="ACTUAL" value={`${report.voice.totalCalls} / ${report.voice.totalAppointments}`} />
      </div>

      <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
        <strong>End-to-End Funnel:</strong>{' '}
        {report.overview.funnel.map((f) => `${f.stage}: ${f.count}`).join(' → ')}
      </div>

      {showDefs && (
        <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)', fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
          <div style={{ marginBottom: '6px', color: 'var(--vy-text-primary)', fontWeight: 700 }}>{report.overview.dataIntegrityNote}</div>
          {Object.entries(report.definitions || {}).map(([k, v]) => (
            <div key={k}><strong>{k}</strong> [{v.dataType} • {v.source}]: {v.definition}</div>
          ))}
        </div>
      )}
    </div>
  );
}

function Tile({ label, value, tag }) {
  return (
    <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--vy-text-secondary)' }}>
        <span>{label}</span>
        <span style={{ fontWeight: 700, color: tag === 'ESTIMATE' ? 'var(--vy-accent-gold)' : 'var(--vy-status-live)' }}>{tag}</span>
      </div>
      <div style={{ fontSize: '1.05rem', fontWeight: 800, marginTop: '3px' }}>{value}</div>
    </div>
  );
}

const btnSecondary = { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 9px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)', color: 'var(--vy-text-primary)', fontSize: '11px', fontWeight: 600, cursor: 'pointer' };
const btnPrimary = { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 9px', borderRadius: '8px', border: 'none', background: 'var(--vy-accent-primary)', color: '#052217', fontSize: '11px', fontWeight: 700, cursor: 'pointer' };
