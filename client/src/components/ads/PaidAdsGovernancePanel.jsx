import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  BarChart3,
  Lightbulb,
  Play,
  Pause,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { api } from '../../services/api';

export default function PaidAdsGovernancePanel({ activeWorkspace }) {
  const currency = activeWorkspace?.currency || 'INR';
  const sym = currency === 'INR' ? '₹' : '$';
  const [tab, setTab] = useState('campaigns'); // accounts | campaigns | monitoring | recommendations
  const [accounts, setAccounts] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [monitoring, setMonitoring] = useState(null);
  const [recs, setRecs] = useState({ recommendations: [], executedActions: [] });
  const [acctForm, setAcctForm] = useState({ platform: 'META', accountId: '', accountName: '', accessToken: '' });
  const [campForm, setCampForm] = useState({ campaignName: '', platform: 'META', objective: 'LEAD_GENERATION', dailyBudget: 1000, headline: '', landingPageUrl: '', locations: 'Mumbai, Bengaluru' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      const [a, c, m, r] = await Promise.all([
        api.getPaidAdAccounts(),
        api.getPaidAdCampaigns(),
        api.getPaidAdMonitoring(),
        api.getPaidAdRecommendations(),
      ]);
      if (a?.success) setAccounts(a.accounts || []);
      if (c?.success) setCampaigns(c.campaigns || []);
      if (m?.success) setMonitoring(m);
      if (r?.success) setRecs({ recommendations: r.recommendations || [], executedActions: r.executedActions || [] });
    } catch {
      setErr('Failed to load paid ads governance data.');
    }
  };

  useEffect(() => { load(); }, [activeWorkspace?._id]);

  const handleConnect = async (e) => {
    e.preventDefault(); setMsg(''); setErr('');
    const res = await api.connectPaidAdAccount({ ...acctForm, accountType: 'SANDBOX_TEST' });
    if (res?.success) {
      setMsg(`Connected ${acctForm.platform} sandbox ad account (token encrypted & masked).`);
      setAcctForm({ platform: 'META', accountId: '', accountName: '', accessToken: '' });
      load();
    } else setErr(res?.message || 'Connection failed.');
  };

  const handleCreateCampaign = async (e) => {
    e.preventDefault(); setMsg(''); setErr('');
    const res = await api.createPaidAdCampaign({
      campaignName: campForm.campaignName,
      platform: campForm.platform,
      objective: campForm.objective,
      dailyBudget: Number(campForm.dailyBudget),
      targeting: { locations: campForm.locations.split(',').map((s) => s.trim()).filter(Boolean) },
      adCopy: { headline: campForm.headline },
      landingPageUrl: campForm.landingPageUrl,
    });
    if (res?.success) {
      setMsg('Draft campaign created. Explicit budget approval & launch authorization required before spend.');
      setCampForm({ ...campForm, campaignName: '', headline: '', landingPageUrl: '' });
      load();
    } else setErr(res?.message || 'Failed to create draft campaign.');
  };

  return (
    <div style={{ marginBottom: '22px', padding: '16px', borderRadius: '14px', border: '1px solid var(--vy-border-accent)', background: 'var(--vy-bg-surface)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '13px' }}>
          <ShieldCheck size={16} style={{ color: 'var(--vy-accent-primary)' }} /> Paid Ads Authorization & Optimization Console
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {[
            { id: 'accounts', label: 'Ad Accounts' },
            { id: 'campaigns', label: 'Drafts & Approvals' },
            { id: 'monitoring', label: 'KPI Monitoring' },
            { id: 'recommendations', label: 'Recommendations vs Executed' },
          ].map((t) => (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} style={tab === t.id ? btnPrimary : btnSecondary}>
              {t.label}
            </button>
          ))}
          <button type="button" onClick={load} style={btnSecondary}><RefreshCw size={12} /></button>
        </div>
      </div>

      {msg && <div style={{ ...bannerStyle, color: 'var(--vy-status-live)', borderColor: 'var(--vy-border-accent)', background: 'var(--vy-accent-soft)' }}><CheckCircle2 size={14} /> {msg}</div>}
      {err && <div style={{ ...bannerStyle, color: 'var(--vy-status-danger)', borderColor: 'rgba(229,72,77,0.35)', background: 'rgba(229,72,77,0.12)' }}><AlertCircle size={14} /> {err}</div>}

      {tab === 'accounts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <form onSubmit={handleConnect} style={{ display: 'grid', gridTemplateColumns: '0.8fr 1fr 1fr 1.4fr auto', gap: '8px' }}>
            <select value={acctForm.platform} onChange={(e) => setAcctForm({ ...acctForm, platform: e.target.value })} style={inputStyle}>
              <option value="META">META ADS</option>
              <option value="GOOGLE">GOOGLE ADS</option>
            </select>
            <input required value={acctForm.accountId} onChange={(e) => setAcctForm({ ...acctForm, accountId: e.target.value })} placeholder="Account ID" style={inputStyle} />
            <input value={acctForm.accountName} onChange={(e) => setAcctForm({ ...acctForm, accountName: e.target.value })} placeholder="Account name" style={inputStyle} />
            <input type="password" required value={acctForm.accessToken} onChange={(e) => setAcctForm({ ...acctForm, accessToken: e.target.value })} placeholder="Encrypted OAuth token" style={inputStyle} />
            <button type="submit" style={btnPrimary}>Connect Sandbox</button>
          </form>
          {accounts.map((a) => (
            <div key={a._id} style={rowStyle}>
              <span><strong>{a.platform}</strong> • {a.accountName} ({a.accountId}) • <em>{a.healthStatus}</em></span>
              <button type="button" onClick={async () => { await api.disconnectPaidAdAccount(a._id); load(); }} style={btnSecondary}>Disconnect</button>
            </div>
          ))}
        </div>
      )}

      {tab === 'campaigns' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <form onSubmit={handleCreateCampaign} style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.8fr 0.8fr 1.2fr auto', gap: '8px' }}>
            <input required value={campForm.campaignName} onChange={(e) => setCampForm({ ...campForm, campaignName: e.target.value })} placeholder="Campaign name" style={inputStyle} />
            <select value={campForm.platform} onChange={(e) => setCampForm({ ...campForm, platform: e.target.value })} style={inputStyle}>
              <option value="META">META</option>
              <option value="GOOGLE">GOOGLE</option>
            </select>
            <input type="number" required value={campForm.dailyBudget} onChange={(e) => setCampForm({ ...campForm, dailyBudget: e.target.value })} placeholder={`Daily (${sym})`} style={inputStyle} />
            <input value={campForm.headline} onChange={(e) => setCampForm({ ...campForm, headline: e.target.value })} placeholder="Ad headline" style={inputStyle} />
            <button type="submit" style={btnPrimary}>Create Draft</button>
          </form>
          {campaigns.map((c) => (
            <div key={c._id} style={rowStyle}>
              <div>
                <strong>{c.campaignName}</strong> [{c.platform} • {c.status} • {c.executionMode || 'DRAFT'}]
                <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
                  Budget: {sym}{c.dailyBudget}/day • Approved: {c.budgetApproval?.approvedBudget > 0 ? `${sym}${c.budgetApproval.approvedBudget}` : 'PENDING'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {!(c.budgetApproval?.approvedBudget > 0) && (
                  <button type="button" onClick={async () => { const r = await api.approvePaidAdBudget(c._id, c.dailyBudget); if (r?.success) { setMsg('Budget approved.'); load(); } }} style={btnSecondary}>
                    Approve Budget
                  </button>
                )}
                {c.status === 'DRAFT' && c.budgetApproval?.approvedBudget > 0 && (
                  <button type="button" onClick={async () => { const r = await api.authorizePaidAdLaunch(c._id, 'SANDBOX_TEST'); if (r?.success) { setMsg('Sandbox campaign launched.'); load(); } }} style={btnPrimary}>
                    <Play size={12} /> Launch Sandbox
                  </button>
                )}
                {c.status === 'ACTIVE' && (
                  <button type="button" onClick={async () => { await api.pausePaidAdCampaign(c._id); load(); }} style={btnSecondary}><Pause size={12} /> Pause</button>
                )}
                {c.status === 'PAUSED' && c.approvalDetails?.isApprovedByClient && (
                  <button type="button" onClick={async () => { await api.resumePaidAdCampaign(c._id); load(); }} style={btnPrimary}><Play size={12} /> Resume</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'monitoring' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '8px' }}>
          {[
            ['Spend', `${sym}${monitoring?.summary?.spend ?? 0}`],
            ['Impressions', monitoring?.summary?.impressions ?? 0],
            ['Reach', monitoring?.summary?.reach ?? 0],
            ['Clicks', monitoring?.summary?.clicks ?? 0],
            ['CPC', `${sym}${monitoring?.summary?.cpc ?? 0}`],
            ['CPM', `${sym}${monitoring?.summary?.cpm ?? 0}`],
            ['CTR', `${monitoring?.summary?.ctr ?? 0}%`],
            ['Leads', monitoring?.summary?.leads ?? 0],
            ['CPL', `${sym}${monitoring?.summary?.cpl ?? 0}`],
            ['Conversions', monitoring?.summary?.conversions ?? 0],
            ['CPA', `${sym}${monitoring?.summary?.cpa ?? 0}`],
            ['ROAS', `${monitoring?.summary?.roas ?? 0}x`],
          ].map(([label, val]) => (
            <div key={label} style={{ padding: '10px', borderRadius: '8px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)' }}>
              <div style={{ fontSize: '10px', color: 'var(--vy-text-secondary)' }}>{label}</div>
              <div style={{ fontSize: '1rem', fontWeight: 800 }}>{val}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'recommendations' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: '12px', color: 'var(--vy-text-secondary)' }}>
              <Lightbulb size={13} style={{ marginRight: '4px' }} /> Recommendations NEVER execute automatically without explicit approval.
            </div>
            <button type="button" onClick={async () => { await api.generatePaidAdRecommendations(); load(); }} style={btnSecondary}>Generate Recommendations</button>
          </div>
          <div style={{ fontWeight: 700, fontSize: '12px' }}>Pending Recommendations ({recs.recommendations.length})</div>
          {recs.recommendations.map((r) => (
            <div key={r._id} style={rowStyle}>
              <div><strong>{r.title}</strong> [{r.type}]<div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>{r.rationale}</div></div>
              <div style={{ display: 'flex', gap: '6px' }}>
                {r.status !== 'REJECTED' && (
                  <>
                    <button type="button" onClick={async () => { await api.executePaidAdRecommendation(r._id); setMsg('Recommendation approved & executed.'); load(); }} style={btnPrimary}>Approve & Execute</button>
                    <button type="button" onClick={async () => { await api.rejectPaidAdRecommendation(r._id); load(); }} style={btnSecondary}>Reject</button>
                  </>
                )}
              </div>
            </div>
          ))}
          <div style={{ fontWeight: 700, fontSize: '12px' }}>Executed Actions ({recs.executedActions.length})</div>
          {recs.executedActions.map((r) => (
            <div key={r._id} style={rowStyle}>
              <span><strong>{r.title}</strong> (Executed by {r.executedBy})</span>
              <span style={{ color: 'var(--vy-status-live)', fontWeight: 700, fontSize: '11px' }}>EXECUTED</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const rowStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '9px 11px', borderRadius: '8px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)', fontSize: '12px' };
const bannerStyle = { display: 'flex', alignItems: 'center', gap: '8px', padding: '9px 12px', borderRadius: '8px', border: '1px solid', fontSize: '12px' };
const inputStyle = { width: '100%', boxSizing: 'border-box', padding: '7px 10px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-input)', color: 'var(--vy-text-primary)', fontSize: '12px' };
const btnSecondary = { display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 10px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)', color: 'var(--vy-text-primary)', fontSize: '11px', fontWeight: 600, cursor: 'pointer' };
const btnPrimary = { display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 11px', borderRadius: '8px', border: 'none', background: 'var(--vy-accent-primary)', color: '#052217', fontSize: '11px', fontWeight: 700, cursor: 'pointer' };
