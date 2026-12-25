import React, { useEffect, useState } from 'react';
import {
  Share2,
  Calendar,
  CheckCircle2,
  BarChart3,
  RefreshCw,
  AlertCircle,
  Sparkles,
  Unlink,
} from 'lucide-react';
import { api } from '../../services/api';

const PLATFORMS = ['instagram', 'linkedin', 'twitter', 'facebook', 'youtube', 'tiktok'];

export default function SocialManagerOpsPanel() {
  const [section, setSection] = useState('accounts'); // accounts | calendar | analytics
  const [accounts, setAccounts] = useState({});
  const [capabilities, setCapabilities] = useState({});
  const [health, setHealth] = useState(null);
  const [calendarView, setCalendarView] = useState('month');
  const [posts, setPosts] = useState([]);
  const [pillars, setPillars] = useState({});
  const [analytics, setAnalytics] = useState(null);
  const [connectForm, setConnectForm] = useState({ platform: 'linkedin', companyName: '', accessToken: '', expiresInDays: 60, accountType: 'SANDBOX_TEST' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadAll = async () => {
    try {
      const [accRes, hRes, calRes, anRes] = await Promise.all([
        api.getSocialAccounts(),
        api.getSocialAccountsHealth(),
        api.getSocialCalendar(calendarView),
        api.getSocialAnalytics(),
      ]);
      if (accRes?.success) {
        setAccounts(accRes.accounts || {});
        setCapabilities(accRes.capabilities || {});
      }
      if (hRes?.success) setHealth(hRes);
      if (calRes?.success) {
        setPosts(calRes.posts || []);
        setPillars(calRes.pillars || {});
      }
      if (anRes?.success) setAnalytics(anRes);
    } catch {
      setErr('Failed to load social manager data.');
    }
  };

  useEffect(() => {
    loadAll();
  }, [calendarView]);

  const handleConnect = async (e) => {
    e.preventDefault();
    setMsg(''); setErr('');
    const res = await api.connectSocialAccount(connectForm.platform, {
      companyName: connectForm.companyName,
      username: connectForm.companyName,
      pageName: connectForm.companyName,
      channelName: connectForm.companyName,
      handle: connectForm.companyName,
      accessToken: connectForm.accessToken,
      expiresInDays: Number(connectForm.expiresInDays) || 60,
      accountType: connectForm.accountType,
    });
    if (res?.success) {
      setMsg(`Connected ${connectForm.platform} (${connectForm.accountType}). Token encrypted & masked.`);
      setConnectForm({ ...connectForm, accessToken: '' });
      loadAll();
    } else setErr(res?.message || 'Connection failed.');
  };

  const handleDisconnect = async (platform) => {
    const res = await api.disconnectSocialAccount(platform);
    if (res?.success) { setMsg(`Disconnected ${platform}.`); loadAll(); }
    else setErr(res?.message || 'Disconnect failed.');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', gap: '6px' }}>
          {[
            { id: 'accounts', label: 'Accounts & Token Health', icon: Share2 },
            { id: 'calendar', label: 'Calendar & Approvals', icon: Calendar },
            { id: 'analytics', label: 'Organic Analytics', icon: BarChart3 },
          ].map((t) => {
            const Icon = t.icon;
            const active = section === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSection(t.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 13px',
                  borderRadius: '8px',
                  border: active ? '1px solid var(--vy-accent-primary)' : '1px solid var(--vy-border-subtle)',
                  background: active ? 'var(--vy-accent-soft)' : 'var(--vy-bg-surface)',
                  color: active ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={loadAll} style={btnSecondary}><RefreshCw size={13} /> Refresh</button>
      </div>

      {msg && <div style={{ ...bannerStyle, color: 'var(--vy-status-live)', borderColor: 'var(--vy-border-accent)', background: 'var(--vy-accent-soft)' }}><CheckCircle2 size={14} /> {msg}</div>}
      {err && <div style={{ ...bannerStyle, color: 'var(--vy-status-danger)', borderColor: 'rgba(229,72,77,0.35)', background: 'rgba(229,72,77,0.12)' }}><AlertCircle size={14} /> {err}</div>}

      {section === 'accounts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}>
            <Stat label="Connected" value={health?.summary?.connectedCount ?? 0} />
            <Stat label="Expiring (<7d)" value={health?.summary?.expiringCount ?? 0} />
            <Stat label="Expired" value={health?.summary?.expiredCount ?? 0} />
          </div>

          <form onSubmit={handleConnect} style={{ ...cardStyle, display: 'grid', gridTemplateColumns: '1fr 1.2fr 1.6fr 0.7fr auto', gap: '8px', alignItems: 'end' }}>
            <div>
              <label style={labelStyle}>Platform</label>
              <select value={connectForm.platform} onChange={(e) => setConnectForm({ ...connectForm, platform: e.target.value })} style={inputStyle}>
                {PLATFORMS.map((p) => <option key={p} value={p}>{p.toUpperCase()}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Handle / Page Name</label>
              <input required value={connectForm.companyName} onChange={(e) => setConnectForm({ ...connectForm, companyName: e.target.value })} placeholder="@yourbrand" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>OAuth Access Token (AES-256 Encrypted)</label>
              <input type="password" required value={connectForm.accessToken} onChange={(e) => setConnectForm({ ...connectForm, accessToken: e.target.value })} placeholder="Paste token" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Expiry Days</label>
              <input type="number" value={connectForm.expiresInDays} onChange={(e) => setConnectForm({ ...connectForm, expiresInDays: e.target.value })} style={inputStyle} />
            </div>
            <button type="submit" style={btnPrimary}>Connect</button>
          </form>

          <div style={cardStyle}>
            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '10px' }}>Supported Platforms & Official API Capabilities</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {PLATFORMS.map((p) => {
                const a = accounts[p] || {};
                const cap = capabilities[p] || {};
                return (
                  <div key={p} style={rowStyle}>
                    <div>
                      <strong style={{ textTransform: 'uppercase' }}>{p}</strong>{' '}
                      <span style={{ fontSize: '11px', color: a.healthStatus === 'CONNECTED' ? 'var(--vy-status-live)' : a.healthStatus === 'EXPIRED' ? 'var(--vy-status-danger)' : 'var(--vy-text-secondary)', fontWeight: 700 }}>
                        [{a.healthStatus || 'DISCONNECTED'}]
                      </span>
                      <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
                        API: {cap.officialApi || '—'} • {cap.notes || ''}
                      </div>
                    </div>
                    {a.connected && (
                      <button type="button" onClick={() => handleDisconnect(p)} style={btnSecondary}>
                        <Unlink size={12} /> Disconnect
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {section === 'calendar' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', gap: '6px' }}>
              {['month', 'week', 'day'].map((v) => (
                <button key={v} type="button" onClick={() => setCalendarView(v)} style={calendarView === v ? btnPrimary : btnSecondary}>
                  {v.toUpperCase()}
                </button>
              ))}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
              Pillars: {Object.entries(pillars).map(([k, v]) => `${k}: ${v}`).join(' • ') || 'None yet'}
            </div>
          </div>

          <div style={cardStyle}>
            {posts.length === 0 ? (
              <div style={{ fontSize: '12px', color: 'var(--vy-text-secondary)' }}>No posts in this {calendarView} window.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {posts.map((p) => (
                  <div key={p._id} style={rowStyle}>
                    <div>
                      <strong>{p.title}</strong> <span style={{ fontSize: '11px', color: 'var(--vy-accent-hi)' }}>[{p.platform} • {p.status} • {p.reviewStatus || 'DRAFT'}]</span>
                      <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
                        Pillar: {p.contentPillar || 'General'} • Theme: {p.campaignTheme || 'Standard'} • Scheduled: {p.scheduledAt ? new Date(p.scheduledAt).toLocaleString() : 'Unscheduled'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {p.reviewStatus === 'DRAFT' && (
                        <button type="button" onClick={async () => { await api.submitSocialPostReview(p._id); loadAll(); }} style={btnSecondary}>Submit Review</button>
                      )}
                      {['DRAFT', 'IN_REVIEW', 'CHANGES_REQUESTED'].includes(p.reviewStatus || 'DRAFT') && (
                        <button type="button" onClick={async () => { await api.approveSocialPost(p._id); loadAll(); }} style={btnPrimary}>Approve</button>
                      )}
                      <button type="button" onClick={async () => { await api.generateSocialVariations(p._id); setMsg('Generated platform variations.'); loadAll(); }} style={btnSecondary}>
                        <Sparkles size={12} /> Variations
                      </button>
                      {p.status === 'FAILED' && (
                        <button type="button" onClick={async () => { await api.retrySocialPost(p._id); loadAll(); }} style={btnSecondary}>Retry</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {section === 'analytics' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
            <Stat label="Reach" value={analytics?.totals?.reach ?? 0} />
            <Stat label="Impressions" value={analytics?.totals?.impressions ?? 0} />
            <Stat label="Engagement" value={analytics?.totals?.engagement ?? 0} />
            <Stat label="Eng. Rate" value={`${analytics?.totals?.engagementRate ?? 0}%`} />
            <Stat label="Clicks" value={analytics?.totals?.clicks ?? 0} />
            <Stat label="Followers" value={analytics?.totals?.followers ?? 0} />
          </div>
          <div style={cardStyle}>
            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '10px' }}>Platform Breakdown (Live DB Telemetry)</div>
            {(analytics?.byPlatform || []).length === 0 ? (
              <div style={{ fontSize: '12px', color: 'var(--vy-text-secondary)' }}>No post metrics recorded yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {analytics.byPlatform.map((b) => (
                  <div key={b.platform} style={rowStyle}>
                    <strong>{b.platform}</strong>
                    <span style={{ fontSize: '12px', color: 'var(--vy-text-secondary)' }}>
                      Posts: {b.posts} • Reach: {b.reach} • Impr: {b.impressions} • Eng: {b.engagement} • Clicks: {b.clicks}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div style={{ ...cardStyle, padding: '12px 14px' }}>
      <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>{label}</div>
      <div style={{ fontSize: '1.2rem', fontWeight: 800, marginTop: '3px', color: 'var(--vy-text-primary)' }}>{value}</div>
    </div>
  );
}

const cardStyle = { padding: '16px', borderRadius: '12px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)' };
const rowStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '8px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)', fontSize: '12px' };
const bannerStyle = { display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '10px', border: '1px solid', fontSize: '12px' };
const labelStyle = { display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--vy-text-secondary)', marginBottom: '4px' };
const inputStyle = { width: '100%', boxSizing: 'border-box', padding: '7px 10px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-input)', color: 'var(--vy-text-primary)', fontSize: '12px' };
const btnSecondary = { display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 11px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)', color: 'var(--vy-text-primary)', fontSize: '11px', fontWeight: 600, cursor: 'pointer' };
const btnPrimary = { display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 12px', borderRadius: '8px', border: 'none', background: 'var(--vy-accent-primary)', color: '#052217', fontSize: '11px', fontWeight: 700, cursor: 'pointer' };
