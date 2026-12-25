import React, { useEffect, useState } from 'react';
import {
  Activity,
  Users,
  Building2,
  Shield,
  Sliders,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  Webhook,
  CreditCard,
  FileText,
  BarChart3,
  Plus,
} from 'lucide-react';
import { api } from '../../services/api';

const SUB_TABS = [
  { id: 'health', label: 'Health & Alerts', icon: Activity },
  { id: 'users', label: 'Users & Clients', icon: Users },
  { id: 'usage', label: 'Subscriptions & Usage', icon: BarChart3 },
  { id: 'flags', label: 'Feature Controls', icon: Sliders },
  { id: 'monitoring', label: 'Jobs, Webhooks & Billing', icon: Webhook },
  { id: 'monetization', label: 'Discounts, Commissions & Refunds', icon: CreditCard },
  { id: 'audit', label: 'Audit Logs', icon: FileText },
];

export default function PlatformOperationsPanel({ showToast }) {
  const [subTab, setSubTab] = useState('health');
  const [loading, setLoading] = useState(false);

  const [health, setHealth] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [users, setUsers] = useState([]);
  const [callerIsPrimary, setCallerIsPrimary] = useState(false);
  const [workspaces, setWorkspaces] = useState([]);
  const [subscriptions, setSubscriptions] = useState(null);
  const [usage, setUsage] = useState(null);
  const [featureFlags, setFeatureFlags] = useState({});
  const [failedJobs, setFailedJobs] = useState([]);
  const [webhooks, setWebhooks] = useState(null);
  const [billingExceptions, setBillingExceptions] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditFilter, setAuditFilter] = useState('');

  const [newAdmin, setNewAdmin] = useState({ name: '', email: '', password: '' });
  const [newAlert, setNewAlert] = useState({ severity: 'WARNING', category: 'HEALTH', title: '', message: '' });
  const [discounts, setDiscounts] = useState([]);
  const [commissions, setCommissions] = useState({ rules: [], ledger: [] });
  const [monetizationOrders, setMonetizationOrders] = useState([]);
  const [newDiscount, setNewDiscount] = useState({ code: '', type: 'PERCENT', percentOff: 10, amountOffINR: 0, amountOffUSD: 0 });
  const [newCommission, setNewCommission] = useState({ name: '', partnerType: 'AFFILIATE', planCode: 'ALL', percentage: 10 });

  const toast = (msg, type = 'success') => {
    if (showToast) showToast(msg, type);
  };

  const loadSection = async (tab = subTab) => {
    setLoading(true);
    try {
      if (tab === 'health') {
        const [h, a] = await Promise.all([api.getAdminHealth(), api.getAdminAlerts()]);
        if (h?.success) setHealth(h);
        if (a?.success) setAlerts(a.alerts || []);
      } else if (tab === 'users') {
        const [u, w] = await Promise.all([api.getAdminUsers(), api.getAdminWorkspaces()]);
        if (u?.success) {
          setUsers(u.users || []);
          setCallerIsPrimary(Boolean(u.callerIsPrimarySuperAdmin));
        }
        if (w?.success) setWorkspaces(w.workspaces || []);
      } else if (tab === 'usage') {
        const [s, u] = await Promise.all([api.getAdminSubscriptions(), api.getAdminUsage(30)]);
        if (s?.success) setSubscriptions(s);
        if (u?.success) setUsage(u);
      } else if (tab === 'flags') {
        const f = await api.getAdminFeatureFlags();
        if (f?.success) setFeatureFlags(f.featureFlags || {});
      } else if (tab === 'monitoring') {
        const [j, wh, be] = await Promise.all([
          api.getAdminFailedJobs(),
          api.getAdminWebhooks(),
          api.getAdminBillingExceptions(),
        ]);
        if (j?.success) setFailedJobs(j.jobs || []);
        if (wh?.success) setWebhooks(wh);
        if (be?.success) setBillingExceptions(be);
      } else if (tab === 'monetization') {
        const [d, c, t] = await Promise.all([
          api.getAdminDiscounts(),
          api.getAdminCommissions(),
          api.getAdminMonetizationTransactions(),
        ]);
        if (d?.success) setDiscounts(d.discounts || []);
        if (c?.success) setCommissions({ rules: c.rules || [], ledger: c.ledger || [] });
        if (t?.success) setMonetizationOrders(t.orders || []);
      } else if (tab === 'audit') {
        const l = await api.getAdminAuditLogs(auditFilter ? { actionType: auditFilter } : {});
        if (l?.success) setAuditLogs(l.logs || []);
      }
    } catch {
      toast('Failed to load operational telemetry.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSection(subTab);
  }, [subTab]);

  const handleToggleUserStatus = async (user) => {
    const res = await api.updateAdminUserStatus(user._id, !user.isActive);
    if (res?.success) {
      toast(`${user.email} marked ${!user.isActive ? 'ACTIVE' : 'SUSPENDED'}.`);
      loadSection('users');
    } else {
      toast(res?.message || 'Unable to update user status.', 'error');
    }
  };

  const handleToggleWorkspaceStatus = async (ws) => {
    const nextStatus = ws.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    const res = await api.updateAdminWorkspaceStatus(ws._id, nextStatus, nextStatus === 'SUSPENDED' ? 'Admin console suspension' : '');
    if (res?.success) {
      toast(`Workspace "${ws.name}" set to ${nextStatus}.`);
      loadSection('users');
    } else {
      toast(res?.message || 'Unable to update workspace status.', 'error');
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    const res = await api.createAdminUser({ ...newAdmin, role: 'superadmin' });
    if (res?.success) {
      toast(`Created admin account ${res.user.email}.`);
      setNewAdmin({ name: '', email: '', password: '' });
      loadSection('users');
    } else {
      toast(res?.message || 'Failed to create admin user.', 'error');
    }
  };

  const handleToggleFlag = async (key) => {
    const nextVal = !featureFlags[key];
    const res = await api.updateAdminFeatureFlags({ [key]: nextVal });
    if (res?.success) {
      setFeatureFlags(res.featureFlags || {});
      toast(`Feature "${key}" turned ${nextVal ? 'ON' : 'OFF'}.`);
    } else {
      toast(res?.message || 'Failed to update feature flag.', 'error');
    }
  };

  const handleCreateAlert = async (e) => {
    e.preventDefault();
    const res = await api.createAdminAlert(newAlert);
    if (res?.success) {
      toast('Operational alert logged.');
      setNewAlert({ severity: 'WARNING', category: 'HEALTH', title: '', message: '' });
      loadSection('health');
    } else {
      toast(res?.message || 'Failed to create alert.', 'error');
    }
  };

  const handleAlertStatus = async (id, status) => {
    const res = await api.updateAdminAlertStatus(id, status);
    if (res?.success) {
      toast(`Alert marked ${status}.`);
      loadSection('health');
    } else {
      toast(res?.message || 'Failed to update alert.', 'error');
    }
  };

  const handleRetryJob = async (job) => {
    const res = await api.retryAdminFailedJob(job.source, job.id);
    if (res?.success) {
      toast('Job re-queued for execution.');
      loadSection('monitoring');
    } else {
      toast(res?.message || 'Job retry failed.', 'error');
    }
  };

  const handleReconcile = async (eventId) => {
    const res = await api.reconcileAdminBillingException(eventId, 'Reviewed in Super Admin Operations Console');
    if (res?.success) {
      toast('Billing exception marked reconciled.');
      loadSection('monitoring');
    } else {
      toast(res?.message || 'Reconciliation failed.', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Header + Sub-nav */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {SUB_TABS.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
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
        <button type="button" onClick={() => loadSection(subTab)} style={btnSecondary}>
          <RefreshCw size={13} /> {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* HEALTH & ALERTS */}
      {subTab === 'health' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {health && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              <MetricCard label="Platform Status" value={health.status} accent={health.status === 'HEALTHY'} />
              <MetricCard label="MongoDB Ping" value={health.database?.pingMs != null ? `${health.database.pingMs} ms` : 'Disconnected'} />
              <MetricCard label="Heap Memory" value={`${health.memory?.heapUsedMB ?? 0} MB`} />
              <MetricCard label="Live Sockets" value={health.realtime?.connectedSockets ?? 0} />
              <MetricCard label="Open Alerts" value={health.counters?.openAlertsCount ?? 0} />
              <MetricCard label="Failed Jobs" value={(health.counters?.failedOutboxCount ?? 0) + (health.counters?.failedPlaybooksCount ?? 0)} />
              <MetricCard label="Billing Exceptions" value={health.counters?.billingExceptionsCount ?? 0} />
              <MetricCard label="Suspended Workspaces" value={health.counters?.suspendedWorkspacesCount ?? 0} />
            </div>
          )}

          <div style={cardStyle}>
            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={15} style={{ color: 'var(--vy-accent-gold)' }} /> Create Operational Alert
            </div>
            <form onSubmit={handleCreateAlert} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 2fr auto', gap: '8px', alignItems: 'end' }}>
              <select value={newAlert.severity} onChange={(e) => setNewAlert({ ...newAlert, severity: e.target.value })} style={inputStyle}>
                <option value="INFO">INFO</option>
                <option value="WARNING">WARNING</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
              <input required value={newAlert.title} onChange={(e) => setNewAlert({ ...newAlert, title: e.target.value })} placeholder="Alert title" style={inputStyle} />
              <input required value={newAlert.message} onChange={(e) => setNewAlert({ ...newAlert, message: e.target.value })} placeholder="Alert details" style={inputStyle} />
              <button type="submit" style={btnPrimary}><Plus size={14} /> Log Alert</button>
            </form>
          </div>

          <div style={cardStyle}>
            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '12px' }}>Operational Alerts ({alerts.length})</div>
            {alerts.length === 0 ? (
              <div style={{ fontSize: '12px', color: 'var(--vy-text-secondary)' }}>No operational alerts recorded.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {alerts.map((a) => (
                  <div key={a._id} style={rowStyle}>
                    <div>
                      <span style={{ fontWeight: 700, marginRight: '8px', color: a.severity === 'CRITICAL' ? 'var(--vy-status-danger)' : 'var(--vy-accent-hi)' }}>[{a.severity}]</span>
                      <strong>{a.title}</strong>
                      <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>{a.message}</div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <span style={{ fontSize: '11px', fontWeight: 700 }}>{a.status}</span>
                      {a.status === 'OPEN' && (
                        <button type="button" onClick={() => handleAlertStatus(a._id, 'ACKNOWLEDGED')} style={btnSecondary}>Acknowledge</button>
                      )}
                      {a.status !== 'RESOLVED' && (
                        <button type="button" onClick={() => handleAlertStatus(a._id, 'RESOLVED')} style={btnPrimary}>Resolve</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* USERS & WORKSPACES */}
      {subTab === 'users' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {callerIsPrimary && (
            <div style={cardStyle}>
              <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Shield size={15} style={{ color: 'var(--vy-accent-primary)' }} /> Provision Secondary Super Admin (Primary Only)
              </div>
              <form onSubmit={handleCreateAdmin} style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr 1fr auto', gap: '8px' }}>
                <input required value={newAdmin.name} onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })} placeholder="Full name" style={inputStyle} />
                <input type="email" required value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} placeholder="admin@company.com" style={inputStyle} />
                <input type="password" required value={newAdmin.password} onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })} placeholder="Min 10 char password" style={inputStyle} />
                <button type="submit" style={btnPrimary}>Create Admin</button>
              </form>
            </div>
          )}

          <div style={cardStyle}>
            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '10px' }}>Platform Users ({users.length})</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {users.map((u) => (
                <div key={u._id} style={rowStyle}>
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {u.name} <span style={{ color: 'var(--vy-text-secondary)', fontWeight: 400 }}>({u.email})</span>
                      {u.isPrimarySuperAdmin && (
                        <span style={{ marginLeft: '8px', padding: '2px 7px', borderRadius: '6px', background: 'var(--vy-accent-soft)', color: 'var(--vy-accent-hi)', fontSize: '10px', fontWeight: 700 }}>
                          PRIMARY PROTECTED
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
                      Role: {u.role} • Workspace: {u.workspace?.name || 'Platform'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: u.isActive ? 'var(--vy-status-live)' : 'var(--vy-status-danger)' }}>
                      {u.isActive ? 'ACTIVE' : 'SUSPENDED'}
                    </span>
                    {!u.isPrimarySuperAdmin && (
                      <button type="button" onClick={() => handleToggleUserStatus(u)} style={btnSecondary}>
                        {u.isActive ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={cardStyle}>
            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Building2 size={15} style={{ color: 'var(--vy-accent-primary)' }} /> Tenant Workspaces ({workspaces.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {workspaces.map((ws) => (
                <div key={ws._id} style={rowStyle}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{ws.name}</div>
                    <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
                      {ws.ownerEmail} • {ws.billingRegion} ({ws.currency}) • Plan: {ws.subscription?.planTier || 'NONE'} • Leads: {ws.leadCount} • Members: {ws.memberCount}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: ws.status === 'SUSPENDED' ? 'var(--vy-status-danger)' : 'var(--vy-status-live)' }}>
                      {ws.status || 'ACTIVE'}
                    </span>
                    <button type="button" onClick={() => handleToggleWorkspaceStatus(ws)} style={btnSecondary}>
                      {ws.status === 'SUSPENDED' ? 'Activate' : 'Suspend'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBSCRIPTIONS & USAGE */}
      {subTab === 'usage' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
            <MetricCard label="Total Workspaces" value={subscriptions?.summary?.totalWorkspaces ?? 0} />
            <MetricCard label="Active MRR (INR)" value={`₹${(subscriptions?.summary?.activeMonthlyRecurringINR ?? 0).toLocaleString('en-IN')}`} />
            <MetricCard label="Active MRR (USD)" value={`$${(subscriptions?.summary?.activeMonthlyRecurringUSD ?? 0).toLocaleString()}`} />
            <MetricCard label="30d Leads Created" value={usage?.totals?.leadsCreated ?? 0} />
            <MetricCard label="30d Voice Calls" value={usage?.totals?.callsCount ?? 0} />
            <MetricCard label="30d Messages" value={usage?.totals?.messagesCount ?? 0} />
          </div>
          <div style={cardStyle}>
            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '10px' }}>LLM Usage by Provider (Last 30 Days)</div>
            {(usage?.llmByProvider || []).length === 0 ? (
              <div style={{ fontSize: '12px', color: 'var(--vy-text-secondary)' }}>No LLM usage logged in the last 30 days.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {usage.llmByProvider.map((p) => (
                  <div key={p._id || 'unknown'} style={rowStyle}>
                    <div style={{ fontWeight: 600 }}>{p._id || 'unknown'}</div>
                    <div style={{ fontSize: '12px', color: 'var(--vy-text-secondary)' }}>
                      Requests: {p.requests} • Tokens: {p.totalTokens} • Est. Cost: ${Number(p.estimatedCostUSD || 0).toFixed(4)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* FEATURE CONTROLS */}
      {subTab === 'flags' && (
        <div style={cardStyle}>
          <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '12px' }}>Platform Feature Availability Controls</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
            {Object.entries(featureFlags)
              .filter(([k]) => !['updatedAt', 'updatedBy'].includes(k))
              .map(([key, enabled]) => (
                <div key={key} style={rowStyle}>
                  <span style={{ fontSize: '12px', fontWeight: 600 }}>{key}</span>
                  <button
                    type="button"
                    onClick={() => handleToggleFlag(key)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '999px',
                      border: 'none',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: enabled ? 'var(--vy-accent-primary)' : 'var(--vy-bg-input)',
                      color: enabled ? '#052217' : 'var(--vy-text-secondary)',
                    }}
                  >
                    {enabled ? 'ENABLED' : 'DISABLED'}
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* JOBS, WEBHOOKS & BILLING EXCEPTIONS */}
      {subTab === 'monitoring' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={cardStyle}>
            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '10px' }}>Failed Jobs ({failedJobs.length})</div>
            {failedJobs.length === 0 ? (
              <div style={{ fontSize: '12px', color: 'var(--vy-status-live)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={14} /> Zero failed jobs.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {failedJobs.map((j) => (
                  <div key={j.id} style={rowStyle}>
                    <div>
                      <strong>{j.summary}</strong> <span style={{ color: 'var(--vy-status-danger)', fontSize: '11px' }}>[{j.status}]</span>
                      <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>{j.error}</div>
                    </div>
                    {j.retryable && (
                      <button type="button" onClick={() => handleRetryJob(j)} style={btnSecondary}>Retry</button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={cardStyle}>
            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <CreditCard size={15} style={{ color: 'var(--vy-accent-primary)' }} /> Billing Exceptions
            </div>
            <div style={{ fontSize: '12px', color: 'var(--vy-text-secondary)', marginBottom: '10px' }}>
              Unreconciled Events: <strong>{billingExceptions?.summary?.unreconciledEvents ?? 0}</strong> • Stuck/Failed Orders: <strong>{billingExceptions?.summary?.stuckOrFailedOrders ?? 0}</strong> • Negative Wallets: <strong>{billingExceptions?.summary?.negativeWallets ?? 0}</strong>
            </div>
            {(billingExceptions?.failedEvents || []).map((ev) => (
              <div key={ev._id} style={{ ...rowStyle, marginBottom: '6px' }}>
                <div>
                  <strong>{ev.provider} {ev.eventType}</strong> ({ev.gatewayEventId})
                  <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>{ev.errorMessage || ev.status}</div>
                </div>
                {ev.reconciled ? (
                  <span style={{ fontSize: '11px', color: 'var(--vy-status-live)', fontWeight: 700 }}>RECONCILED</span>
                ) : (
                  <button type="button" onClick={() => handleReconcile(ev._id)} style={btnPrimary}>Reconcile</button>
                )}
              </div>
            ))}
          </div>

          <div style={cardStyle}>
            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '10px' }}>Webhook Delivery Summary</div>
            <div style={{ fontSize: '12px', color: 'var(--vy-text-secondary)' }}>
              Payment Events: {(webhooks?.paymentSummary || []).map((x) => `${x._id.provider}:${x._id.status}=${x.count}`).join(' • ') || 'None'}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--vy-text-secondary)', marginTop: '6px' }}>
              Voice Outbox: {(webhooks?.voiceSummary || []).map((x) => `${x._id}=${x.count}`).join(' • ') || 'None'}
            </div>
          </div>
        </div>
      )}

      {/* MONETIZATION: DISCOUNTS, COMMISSIONS & REFUNDS */}
      {subTab === 'monetization' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={cardStyle}>
            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '10px' }}>Discount Coupons ({discounts.length})</div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await api.createAdminDiscount(newDiscount);
                if (res?.success) {
                  toast(`Coupon ${res.discount.code} created.`);
                  setNewDiscount({ code: '', type: 'PERCENT', percentOff: 10, amountOffINR: 0, amountOffUSD: 0 });
                  loadSection('monetization');
                } else toast(res?.message || 'Failed to create coupon.', 'error');
              }}
              style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '8px', marginBottom: '12px' }}
            >
              <input required value={newDiscount.code} onChange={(e) => setNewDiscount({ ...newDiscount, code: e.target.value })} placeholder="Code (e.g. LAUNCH20)" style={inputStyle} />
              <select value={newDiscount.type} onChange={(e) => setNewDiscount({ ...newDiscount, type: e.target.value })} style={inputStyle}>
                <option value="PERCENT">Percent Off</option>
                <option value="FIXED">Fixed INR/USD</option>
              </select>
              <input type="number" value={newDiscount.percentOff} onChange={(e) => setNewDiscount({ ...newDiscount, percentOff: Number(e.target.value) })} placeholder="% off" style={inputStyle} />
              <button type="submit" style={btnPrimary}>Add Coupon</button>
            </form>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {discounts.map((d) => (
                <div key={d._id} style={rowStyle}>
                  <span><strong>{d.code}</strong> • {d.type === 'PERCENT' ? `${d.percentOff}% off` : `₹${d.amountOffINR} / $${d.amountOffUSD} off`}</span>
                  <span style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>Used: {d.redemptionCount}{d.maxRedemptions > 0 ? `/${d.maxRedemptions}` : ''}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={cardStyle}>
            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '10px' }}>Commission Rules ({commissions.rules.length}) • Ledger Entries ({commissions.ledger.length})</div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await api.createAdminCommission(newCommission);
                if (res?.success) {
                  toast(`Commission rule "${res.rule.name}" added.`);
                  setNewCommission({ name: '', partnerType: 'AFFILIATE', planCode: 'ALL', percentage: 10 });
                  loadSection('monetization');
                } else toast(res?.message || 'Failed to add rule.', 'error');
              }}
              style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr auto', gap: '8px', marginBottom: '12px' }}
            >
              <input required value={newCommission.name} onChange={(e) => setNewCommission({ ...newCommission, name: e.target.value })} placeholder="Partner rule name" style={inputStyle} />
              <select value={newCommission.partnerType} onChange={(e) => setNewCommission({ ...newCommission, partnerType: e.target.value })} style={inputStyle}>
                <option value="AFFILIATE">AFFILIATE</option>
                <option value="AGENCY">AGENCY</option>
                <option value="RESELLER">RESELLER</option>
              </select>
              <input type="number" value={newCommission.percentage} onChange={(e) => setNewCommission({ ...newCommission, percentage: Number(e.target.value) })} placeholder="%" style={inputStyle} />
              <button type="submit" style={btnPrimary}>Add Rule</button>
            </form>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {commissions.rules.map((r) => (
                <div key={r._id} style={rowStyle}>
                  <span><strong>{r.name}</strong> ({r.partnerType}) • Plan: {r.planCode}</span>
                  <span>{r.percentage}%</span>
                </div>
              ))}
            </div>
          </div>

          <div style={cardStyle}>
            <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '10px' }}>Recent Orders & Refunds ({monetizationOrders.length})</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {monetizationOrders.slice(0, 20).map((o) => (
                <div key={o._id} style={rowStyle}>
                  <div>
                    <strong>{o.orderId}</strong> • {o.currency === 'INR' ? '₹' : '$'}{o.amountLocal} ({o.provider})
                    <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>{o.purpose} • Status: {o.status}</div>
                  </div>
                  {o.status === 'PAID' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await api.refundAdminOrder(o.orderId, { reason: 'Admin console refund', creditToWallet: true });
                        if (r?.success) { toast(`Refund processed for ${o.orderId}.`); loadSection('monetization'); }
                        else toast(r?.message || 'Refund failed.', 'error');
                      }}
                      style={btnSecondary}
                    >
                      Refund to Wallet
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* AUDIT LOGS */}
      {subTab === 'audit' && (
        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ fontWeight: 700, fontSize: '13px' }}>Audit Trail ({auditLogs.length})</div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input value={auditFilter} onChange={(e) => setAuditFilter(e.target.value)} placeholder="Filter by actionType" style={{ ...inputStyle, width: '220px' }} />
              <button type="button" onClick={() => loadSection('audit')} style={btnSecondary}>Filter</button>
            </div>
          </div>
          {auditLogs.length === 0 ? (
            <div style={{ fontSize: '12px', color: 'var(--vy-text-secondary)' }}>No audit entries found.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {auditLogs.map((l) => (
                <div key={l._id} style={rowStyle}>
                  <div>
                    <span style={{ fontWeight: 700, color: 'var(--vy-accent-hi)', marginRight: '8px' }}>{l.actionType}</span>
                    <span style={{ fontSize: '12px' }}>{l.details}</span>
                    <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
                      Actor: {l.adminEmail} • {new Date(l.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MetricCard({ label, value, accent = false }) {
  return (
    <div style={{ ...cardStyle, padding: '14px 16px' }}>
      <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)', fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: '1.25rem', fontWeight: 800, marginTop: '4px', color: accent ? 'var(--vy-status-live)' : 'var(--vy-text-primary)' }}>
        {value}
      </div>
    </div>
  );
}

const cardStyle = {
  padding: '16px',
  borderRadius: '12px',
  border: '1px solid var(--vy-border-subtle)',
  background: 'var(--vy-bg-surface)',
};

const rowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: '12px',
  padding: '10px 12px',
  borderRadius: '8px',
  background: 'var(--vy-bg-input)',
  border: '1px solid var(--vy-border-subtle)',
  fontSize: '12px',
};

const inputStyle = {
  padding: '8px 10px',
  borderRadius: '8px',
  border: '1px solid var(--vy-border-subtle)',
  background: 'var(--vy-bg-input)',
  color: 'var(--vy-text-primary)',
  fontSize: '12px',
  boxSizing: 'border-box',
  width: '100%',
};

const btnSecondary = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  padding: '7px 11px',
  borderRadius: '8px',
  border: '1px solid var(--vy-border-subtle)',
  background: 'var(--vy-bg-surface)',
  color: 'var(--vy-text-primary)',
  fontSize: '11px',
  fontWeight: 600,
  cursor: 'pointer',
};

const btnPrimary = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  padding: '7px 12px',
  borderRadius: '8px',
  border: 'none',
  background: 'var(--vy-accent-primary)',
  color: '#052217',
  fontSize: '11px',
  fontWeight: 700,
  cursor: 'pointer',
};
