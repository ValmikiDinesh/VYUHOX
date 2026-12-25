import React, { useEffect, useState } from 'react';
import { CreditCard, FileText, Tag, CheckCircle2, AlertCircle, RefreshCw, XCircle } from 'lucide-react';
import { api } from '../../services/api';

export default function SubscriptionBillingPanel({ activeWorkspace }) {
  const currency = activeWorkspace?.currency || 'INR';
  const sym = currency === 'INR' ? '₹' : '$';
  const [subscription, setSubscription] = useState(null);
  const [plans, setPlans] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [billingCycle, setBillingCycle] = useState('MONTHLY');
  const [couponCode, setCouponCode] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const [subRes, invRes] = await Promise.all([api.getMySubscription(), api.getMyInvoices()]);
      if (subRes?.success) {
        setSubscription(subRes.subscription || null);
        setPlans(subRes.plans || []);
      }
      if (invRes?.success) {
        setInvoices(invRes.invoices || []);
      }
    } catch {
      setErr('Unable to load subscription billing details.');
    }
  };

  useEffect(() => {
    load();
  }, [activeWorkspace?._id]);

  const handleTrial = async (planCode) => {
    setBusy(true); setMsg(''); setErr('');
    const res = await api.startSubscriptionTrial(planCode, 14);
    if (res?.success) { setMsg(`14-day free trial activated for ${planCode}.`); load(); }
    else setErr(res?.message || 'Could not start trial.');
    setBusy(false);
  };

  const handleCheckout = async (planCode) => {
    setBusy(true); setMsg(''); setErr('');
    const res = await api.checkoutSubscription({ planCode, billingCycle, couponCode });
    if (res?.success) {
      setMsg(`Order ${res.order.orderId} created (${sym}${res.order.amountLocal} ${res.order.currency}). Complete settlement via ${res.order.provider}.`);
      load();
    } else setErr(res?.message || 'Checkout failed.');
    setBusy(false);
  };

  const handleCancel = async () => {
    setBusy(true); setMsg(''); setErr('');
    const res = await api.cancelSubscription(false, 'Cancelled via billing settings');
    if (res?.success) { setMsg('Subscription scheduled for cancellation at period end.'); load(); }
    else setErr(res?.message || 'Cancellation failed.');
    setBusy(false);
  };

  const priceFor = (plan) => {
    const bucket = currency === 'INR' ? plan.priceINR : plan.priceUSD;
    return billingCycle === 'ANNUAL' ? (bucket?.annualMonthly ?? bucket?.monthly ?? 0) : (bucket?.monthly ?? 0);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {msg && <div style={{ ...bannerStyle, color: 'var(--vy-status-live)', borderColor: 'var(--vy-border-accent)', background: 'var(--vy-accent-soft)' }}><CheckCircle2 size={14} /> {msg}</div>}
      {err && <div style={{ ...bannerStyle, color: 'var(--vy-status-danger)', borderColor: 'rgba(229,72,77,0.35)', background: 'rgba(229,72,77,0.12)' }}><AlertCircle size={14} /> {err}</div>}

      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--vy-text-secondary)' }}>Active Subscription ({currency})</div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>
              {subscription ? `${subscription.planName} • ${subscription.status}` : 'Free Audit (No Paid Plan)'}
            </div>
            {subscription?.currentPeriodEnd && (
              <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
                Current period ends: {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
                {subscription.cancelAtPeriodEnd ? ' (Cancellation scheduled)' : ''}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" onClick={load} style={btnSecondary}><RefreshCw size={13} /> Refresh</button>
            {subscription && ['ACTIVE', 'TRIALING'].includes(subscription.status) && !subscription.cancelAtPeriodEnd && (
              <button type="button" disabled={busy} onClick={handleCancel} style={{ ...btnSecondary, color: 'var(--vy-status-danger)' }}>
                <XCircle size={13} /> Cancel at Period End
              </button>
            )}
          </div>
        </div>
      </div>

      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <div style={{ fontWeight: 700, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <CreditCard size={15} style={{ color: 'var(--vy-accent-primary)' }} /> Independent {currency} Plans
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <Tag size={13} style={{ color: 'var(--vy-text-secondary)' }} />
            <input value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="Coupon code" style={{ ...inputStyle, width: '140px' }} />
            <button type="button" onClick={() => setBillingCycle(billingCycle === 'MONTHLY' ? 'ANNUAL' : 'MONTHLY')} style={btnSecondary}>
              {billingCycle === 'MONTHLY' ? 'Monthly' : 'Annual'}
            </button>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          {plans.map((p) => (
            <div key={p._id} style={{ padding: '14px', borderRadius: '10px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontWeight: 700 }}>{p.name}</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--vy-accent-hi)' }}>{sym}{priceFor(p).toLocaleString()} / mo</div>
              <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>
                {p.limits?.leadsPerMonth ?? 0} leads • {p.limits?.voiceMinutesPerMonth ?? 0} voice min
              </div>
              <div style={{ display: 'flex', gap: '6px', marginTop: 'auto' }}>
                {!subscription?.hasUsedTrial && (
                  <button type="button" disabled={busy} onClick={() => handleTrial(p.planId)} style={btnSecondary}>Free Trial</button>
                )}
                <button type="button" disabled={busy} onClick={() => handleCheckout(p.planId)} style={btnPrimary}>Checkout</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={cardStyle}>
        <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <FileText size={15} style={{ color: 'var(--vy-accent-primary)' }} /> Invoices ({invoices.length})
        </div>
        {invoices.length === 0 ? (
          <div style={{ fontSize: '12px', color: 'var(--vy-text-secondary)' }}>No invoices issued yet.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {invoices.map((inv) => (
              <div key={inv._id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 12px', borderRadius: '8px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)', fontSize: '12px' }}>
                <div>
                  <strong>{inv.invoiceNumber}</strong> • {inv.currency === 'INR' ? '₹' : '$'}{inv.totalAmount}
                  <div style={{ fontSize: '11px', color: 'var(--vy-text-secondary)' }}>{new Date(inv.issuedAt).toLocaleDateString()} • Order: {inv.orderId}</div>
                </div>
                <span style={{ fontWeight: 700, color: inv.status === 'PAID' ? 'var(--vy-status-live)' : 'var(--vy-accent-gold)' }}>{inv.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const cardStyle = { padding: '16px', borderRadius: '12px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)' };
const bannerStyle = { display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '10px', border: '1px solid', fontSize: '12px' };
const inputStyle = { padding: '7px 10px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-input)', color: 'var(--vy-text-primary)', fontSize: '12px' };
const btnSecondary = { display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 11px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)', color: 'var(--vy-text-primary)', fontSize: '11px', fontWeight: 600, cursor: 'pointer' };
const btnPrimary = { display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 12px', borderRadius: '8px', border: 'none', background: 'var(--vy-accent-primary)', color: '#052217', fontSize: '11px', fontWeight: 700, cursor: 'pointer' };
