import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { notifyToast } from '../utils/safeFormat';
import {
  Sparkles,
  Wrench,
  Bot,
  CheckCircle2,
  Zap,
  ArrowRight,
  Shield,
  DollarSign,
  X,
  Users,
  Flame,
} from 'lucide-react';

export default function ModeSwitchModal({
  isOpen,
  onClose,
  currentMode,
  onSwitchMode,
  onOpenAgentStore,
  currency = 'USD',
  exchangeRate = null,
}) {
  const [selectedMode, setSelectedMode] = useState(currentMode || 'TOOL');
  const [billingCycle, setBillingCycle] = useState('MONTHLY'); // 'MONTHLY' | 'ANNUAL'
  const [switching, setSwitching] = useState(false);
  const [resolvedExchangeRate, setResolvedExchangeRate] = useState(
    Number(exchangeRate) > 1 ? Number(exchangeRate) : null
  );
  const [pricingBook, setPricingBook] = useState(null);
  const [pricingError, setPricingError] = useState(false);

  const isINR = currency === 'INR';
  const isAnnual = billingCycle === 'ANNUAL';

  useEffect(() => {
    if (Number(exchangeRate) > 1) {
      setResolvedExchangeRate(Number(exchangeRate));
    }
  }, [exchangeRate]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setPricingError(false);
    if (isINR && !(Number(exchangeRate) > 1)) {
      api.getExchangeRate()
        .then((data) => {
          if (active && Number(data?.exchangeRate) > 1) {
            setResolvedExchangeRate(Number(data.exchangeRate));
          }
        })
        .catch(() => {});
    }
    api.getPublicPricing(isINR ? 'IN' : 'US')
      .then((res) => {
        if (!active) return;
        if (res?.success && Array.isArray(res.plans) && res.plans.length > 0) {
          setPricingBook(res);
        } else {
          setPricingError(true);
        }
      })
      .catch(() => {
        if (active) setPricingError(true);
      });
    return () => { active = false; };
  }, [isOpen, isINR, exchangeRate]);

  if (!isOpen) return null;

  const hasValidRate = typeof resolvedExchangeRate === 'number' && Number.isFinite(resolvedExchangeRate) && resolvedExchangeRate > 1;
  const pricingSym = pricingBook?.symbol || (isINR ? '₹' : '$');
  const locale = isINR ? 'en-IN' : 'en-US';
  const plans = Array.isArray(pricingBook?.plans) ? pricingBook.plans : [];

  const getPlanPrice = (plan) => {
    if (!plan) return null;
    const raw = isAnnual
      ? (plan.priceAnnualMonthly ?? plan.annualMonthly ?? plan.priceMonthly ?? plan.monthlyPrice)
      : (plan.priceMonthly ?? plan.monthlyPrice ?? plan.price);
    const num = Number(raw);
    if (!Number.isFinite(num) || num <= 0) return null;
    return `${pricingSym}${Math.round(num).toLocaleString(locale)}`;
  };

  const getAnnualSavings = (plan) => {
    if (!plan) return null;
    const mo = Number(plan.priceMonthly ?? plan.monthlyPrice ?? 0);
    const an = Number(plan.priceAnnualMonthly ?? plan.annualMonthly ?? mo);
    if (!Number.isFinite(mo) || !Number.isFinite(an) || mo <= an) return null;
    return `${pricingSym}${Math.round(mo - an).toLocaleString(locale)}/mo`;
  };

  const starterPlan = plans.find((p) => p.id === 'STARTER' || p.id === 'TOOL_MODE') || plans[0] || null;
  const growthPlan = plans.find((p) => p.id === 'GROWTH' || p.id === 'AI_COMPANY') || plans[1] || null;
  const scalePlan = plans.find((p) => p.id === 'SCALE' || p.id === 'ENTERPRISE') || plans[2] || null;

  const starterFeeDisplay = getPlanPrice(starterPlan) || (pricingError ? 'Pricing unavailable' : 'Loading…');
  const growthFeeDisplay = getPlanPrice(growthPlan) || (pricingError ? 'Pricing unavailable' : 'Loading…');
  const growthSavings = isAnnual ? getAnnualSavings(growthPlan) : null;
  const scaleFeeDisplay = getPlanPrice(scalePlan);
  const taxNote = isINR
    ? (pricingBook?.isGstInclusive
        ? `Incl. ${pricingBook?.gstRatePercent ?? 18}% GST`
        : `+ ${pricingBook?.gstRatePercent ?? 18}% GST`)
    : (pricingBook?.taxRatePercent ? `+ ${pricingBook.taxRatePercent}% Tax` : 'USD via Stripe');

  const handleConfirmSwitch = async () => {
    if (selectedMode === currentMode) {
      onClose();
      return;
    }
    setSwitching(true);
    try {
      await onSwitchMode(selectedMode);
      onClose();
    } catch (err) {
      notifyToast('Failed to switch mode: ' + err.message, 'error');
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0, 0, 0, 0.75)',
      backdropFilter: 'blur(10px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 100,
    }}>
      <div className="glass-panel" style={{
        width: '840px',
        maxWidth: '92vw',
        padding: '32px',
        borderRadius: '16px',
        border: '1px solid var(--vy-border-accent)',
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>
                Phase 10 Engine
              </span>
              <span className="badge badge-green" style={{ fontSize: '0.7rem' }}>
                Dual-Mode Architecture
              </span>
            </div>
            <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.45rem', fontWeight: '800', color: 'var(--vy-text-primary)', marginTop: '6px' }}>
              Operating Mode & Autonomous Team Switchboard
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)', marginTop: '2px' }}>
              Select how your GTM platform operates. Toggle instantly between hands-on manual control and a 24/7 autonomous C-Suite.
            </p>
          </div>

          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: 'var(--vy-text-secondary)', cursor: 'pointer' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Billing Interval Toggle (driven by regional price book) */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '16px', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'inline-flex', background: 'var(--vy-bg-input)', borderRadius: '8px', padding: '3px', border: '1px solid var(--vy-border-subtle)' }}>
            {['MONTHLY', 'ANNUAL'].map((cycle) => {
              const active = billingCycle === cycle;
              return (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setBillingCycle(cycle)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    background: active ? 'var(--vy-accent-soft)' : 'transparent',
                    color: active ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                  }}
                >
                  {cycle === 'MONTHLY' ? 'Monthly Billing' : 'Annual Billing (Save)'}
                </button>
              );
            })}
          </div>
          <span style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)' }}>
            {isINR ? 'India (INR)' : 'Global (USD)'} • {taxNote}
            {isINR && hasValidRate ? ` • Live FX ₹${resolvedExchangeRate.toFixed(2)}/$` : ''}
          </span>
        </div>

        {/* 2-Column Mode Selector Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', margin: '24px 0' }}>
          {/* Option A: Self-Serve Tool Mode */}
          <div
            onClick={() => setSelectedMode('TOOL')}
            style={{
              padding: '24px',
              borderRadius: '14px',
              background: selectedMode === 'TOOL'
                ? 'var(--vy-accent-soft)'
                : 'var(--vy-bg-glass)',
              border: selectedMode === 'TOOL'
                ? '2px solid var(--vy-accent-primary)'
                : '1px solid var(--vy-border-subtle)',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '16px',
              transition: 'all 0.2s',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  background: 'var(--vy-accent-soft)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <Wrench size={20} color='var(--vy-accent-hi)' />
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.35rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                    {starterFeeDisplay}<span style={{ fontSize: '0.8rem', color: 'var(--text-dim)', fontWeight: '500' }}>/mo</span>
                  </div>
                  <div style={{ fontSize: '0.675rem', color: 'var(--vy-accent-hi)', fontWeight: '700' }}>+ Usage Wallet</div>
                </div>
              </div>

              <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)', marginTop: '12px' }}>
                Mode A: AI Starter Engine
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '4px', lineHeight: '1.4' }}>
                Autonomous AI Multi-Agent starter plan with lead scraping, waterfall enrichment, and omnichannel outreach.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '14px' }}>
                {[
                  'Autonomous Lead Finder & Waterfall Enrichment',
                  'In-browser WebRTC Phone Dialer',
                  'Omnichannel WhatsApp, Telegram & Email AI Hub',
                  'Meta & Google Ads Campaign Manager',
                  'Modular "Hire As You Grow" Agent option',
                ].map((feat, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.725rem', color: 'var(--vy-text-secondary)' }}>
                    <CheckCircle2 size={13} color='var(--vy-accent-primary)' style={{ flexShrink: 0 }} />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <div style={{
              paddingTop: '12px',
              borderTop: '1px solid var(--vy-border-subtle)',
              fontSize: '0.7rem',
              color: 'var(--text-dim)',
            }}>
              {currentMode === 'TOOL' ? '● Currently Active Mode' : 'Click to select AI Starter'}
            </div>
          </div>

          {/* Option B: Autonomous AI Company */}
          <div
            onClick={() => setSelectedMode('AI_COMPANY')}
            style={{
              padding: '24px',
              borderRadius: '14px',
              background: selectedMode === 'AI_COMPANY'
                ? 'rgba(16, 185, 129, 0.08)'
                : 'var(--vy-bg-glass)',
              border: selectedMode === 'AI_COMPANY'
                ? '2px solid #10B981'
                : '1px solid var(--vy-border-subtle)',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '16px',
              transition: 'all 0.2s',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  background: 'rgba(16, 185, 129, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <Bot size={20} color="#10B981" />
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.35rem', fontWeight: '800', color: '#10B981' }}>
                    {growthFeeDisplay}<span style={{ fontSize: '0.8rem', color: 'var(--text-dim)', fontWeight: '500' }}>/mo</span>
                  </div>
                  <div style={{ fontSize: '0.675rem', color: '#10B981', fontWeight: '700' }}>
                    {growthSavings ? `Save ${growthSavings} annually` : (isAnnual ? 'Billed annually' : 'Full C-Suite included')}
                  </div>
                </div>
              </div>

              <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)', marginTop: '12px' }}>
                Mode B: {growthPlan?.name || 'Autonomous AI Company'}
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '4px', lineHeight: '1.4' }}>
                Hands-off autonomous execution. The full AI C-Suite (CEO, CMO, SDR, Closer, CFO, CS) coordinates 24/7.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '14px' }}>
                {[
                  'All 5 AI Executives (CMO, SDR, Closer, CFO, CS) Active',
                  'Central AI CEO 9:00 AM WhatsApp Morning Briefing',
                  '1-Click Strategic Proposal Approvals',
                  'Sub-45s Speed-to-Lead Inbound Voice Dialing',
                  'Autonomous Cross-Agent Feedback Loop',
                ].map((feat, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.725rem', color: 'var(--vy-text-secondary)' }}>
                    <CheckCircle2 size={13} color="#10B981" style={{ flexShrink: 0 }} />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <div style={{
              paddingTop: '12px',
              borderTop: '1px solid var(--vy-border-subtle)',
              fontSize: '0.7rem',
              color: 'var(--text-dim)',
            }}>
              {currentMode === 'AI_COMPANY' ? '● Currently Active Mode' : 'Click to select AI Company Mode'}
            </div>
          </div>
        </div>

        {/* Enterprise / Scale Tier Reference from Live Regional Price Book */}
        {scalePlan && scaleFeeDisplay && (
          <div style={{
            marginBottom: '16px',
            padding: '10px 14px',
            borderRadius: '10px',
            background: 'var(--vy-bg-subtle)',
            border: '1px solid var(--vy-border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            fontSize: '0.75rem',
          }}>
            <span style={{ color: 'var(--vy-text-secondary)' }}>
              <strong style={{ color: 'var(--vy-text-primary)' }}>{scalePlan.name || 'Enterprise Scale'}:</strong>{' '}
              {scalePlan.description || 'Dedicated telecom trunks, custom video production & high-scale quotas.'}
            </span>
            <span style={{ fontWeight: 800, color: 'var(--vy-accent-hi)' }}>
              {scaleFeeDisplay}/mo {isAnnual ? '(annual)' : '(monthly)'}
            </span>
          </div>
        )}

        {/* Footer: Modular Switchboard link & Action Buttons */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderTop: '1px solid var(--vy-border-subtle)',
          paddingTop: '18px',
          flexWrap: 'wrap',
          gap: '12px',
        }}>
          <button
            onClick={() => {
              onClose();
              if (onOpenAgentStore) onOpenAgentStore();
            }}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--vy-accent-hi)',
              fontSize: '0.775rem',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <Users size={14} /> Prefer to hire individual AI employees? Open AI Employee Store →
          </button>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button onClick={onClose} className="btn-secondary" style={{ fontSize: '0.8rem' }}>
              Cancel
            </button>
            <button
              onClick={handleConfirmSwitch}
              disabled={switching}
              className="btn-primary"
              style={{
                fontSize: '0.8rem',
                background: selectedMode === 'AI_COMPANY'
                  ? 'linear-gradient(135deg, #10B981 0%, #059669 100%)'
                  : 'var(--vy-cta-gradient)',
              }}
            >
              {switching
                ? 'Updating Mode...'
                : `Confirm Switch to ${selectedMode === 'AI_COMPANY' ? 'Autonomous AI Company Mode' : 'AI Starter Tool Mode'}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
