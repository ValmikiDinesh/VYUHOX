import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  Save,
  RefreshCw,
  Sliders,
  Sparkles,
  Zap,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Percent,
  Layers,
} from 'lucide-react';
import { api } from '../../services/api';

export default function DualRegionalPriceBookEditor({ showToast = () => {} }) {
  const [activeRegion, setActiveRegion] = useState('IN'); // 'IN' | 'GLOBAL'
  const [pricingData, setPricingData] = useState(null);
  const [draftPricing, setDraftPricing] = useState(null);
  const [draftMeta, setDraftMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [draftBusy, setDraftBusy] = useState(false);

  const loadPricing = async () => {
    try {
      setLoading(true);
      const res = await api.getRegionalPricing();
      if (res?.success && res.regionalPricing) {
        setPricingData(res.regionalPricing);
        setDraftPricing(res.draftRegionalPricing || null);
        setDraftMeta(res.draftPricingMeta || null);
      }
    } catch {
      showToast('Failed to load Regional Pricing Books', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPricing();
  }, []);

  const handleCarrierRateChange = (region, key, value) => {
    const num = parseFloat(value) || 0;
    setPricingData((prev) => ({
      ...prev,
      [region]: {
        ...prev[region],
        carrierRates: {
          ...prev[region]?.carrierRates,
          [key]: num,
        },
      },
    }));
  };

  const handlePlanPriceChange = (region, planIdx, field, value) => {
    const num = parseFloat(value) || 0;
    setPricingData((prev) => {
      const updatedPlans = [...(prev[region]?.plans || [])];
      if (updatedPlans[planIdx]) {
        updatedPlans[planIdx] = {
          ...updatedPlans[planIdx],
          [field]: num,
        };
      }
      return {
        ...prev,
        [region]: {
          ...prev[region],
          plans: updatedPlans,
        },
      };
    });
  };

  const handleTopUpPacksChange = (region, strVal) => {
    const packs = strVal
      .split(',')
      .map((s) => parseFloat(s.trim()))
      .filter((n) => !isNaN(n) && n > 0);
    setPricingData((prev) => ({
      ...prev,
      [region]: {
        ...prev[region],
        topUpPacks: packs,
      },
    }));
  };

  const toggleGstInclusive = () => {
    setPricingData((prev) => ({
      ...prev,
      IN: {
        ...prev.IN,
        isGstInclusive: !prev.IN?.isGstInclusive,
      },
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const res = await api.updateRegionalPricing({ regionalPricing: pricingData });
      if (res?.success) {
        showToast('Dual Regional Price Books saved successfully to MongoDB', 'success');
        if (res.regionalPricing) setPricingData(res.regionalPricing);
      } else {
        showToast(res?.message || 'Failed to save price books', 'error');
      }
    } catch {
      showToast('Error saving regional price books', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDraft = async () => {
    try {
      setDraftBusy(true);
      const res = await api.saveDraftRegionalPricing({ regionalPricing: pricingData, notes: 'Staged from Super Admin' });
      if (res?.success) {
        setDraftPricing(res.draftRegionalPricing || pricingData);
        setDraftMeta(res.draftPricingMeta || null);
        showToast('Draft pricing staged (live pricing unchanged until published)', 'success');
      } else {
        showToast(res?.message || 'Failed to stage pricing draft', 'error');
      }
    } catch {
      showToast('Error staging pricing draft', 'error');
    } finally {
      setDraftBusy(false);
    }
  };

  const handlePublishDraft = async () => {
    try {
      setDraftBusy(true);
      const res = await api.publishDraftRegionalPricing();
      if (res?.success) {
        if (res.regionalPricing) setPricingData(res.regionalPricing);
        setDraftPricing(null);
        setDraftMeta(null);
        showToast('Staged draft published live across Public & Client pricing!', 'success');
      } else {
        showToast(res?.message || 'Failed to publish pricing draft', 'error');
      }
    } catch {
      showToast('Error publishing pricing draft', 'error');
    } finally {
      setDraftBusy(false);
    }
  };

  const handleDiscardDraft = async () => {
    try {
      setDraftBusy(true);
      const res = await api.discardDraftRegionalPricing();
      if (res?.success) {
        setDraftPricing(null);
        setDraftMeta(null);
        showToast('Staged pricing draft discarded', 'success');
      } else {
        showToast(res?.message || 'Failed to discard draft', 'error');
      }
    } catch {
      showToast('Error discarding draft', 'error');
    } finally {
      setDraftBusy(false);
    }
  };

  const inData = pricingData?.IN || {};
  const globalData = pricingData?.GLOBAL || {};
  const currentRegionData = activeRegion === 'IN' ? inData : globalData;
  const currSymbol = activeRegion === 'IN' ? '₹' : '$';

  return (
    <div
      style={{
        background: 'var(--vy-bg-surface)',
        border: '1px solid var(--vy-accent-soft)',
        borderRadius: '16px',
        padding: '24px',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
        marginBottom: '24px',
      }}
    >
      {/* Top Header & Region Toggle */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <DollarSign size={22} color='var(--vy-accent-primary)' />
            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
              Dual Regional Price Book Editor
            </h3>
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: '800',
                padding: '2px 8px',
                borderRadius: '4px',
                background: 'var(--vy-accent-soft)',
                color: 'var(--vy-accent-primary)',
                border: '1px solid var(--vy-border-accent)',
              }}
            >
              Strict Regional Lock
            </span>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
            Independent Unit Economics for India (Razorpay • INR ₹) and Global (Stripe • USD $)
          </div>
        </div>

        {/* Region Selector & Save Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              display: 'flex',
              background: 'var(--vy-bg-input)',
              padding: '4px',
              borderRadius: '10px',
              border: '1px solid var(--vy-border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => setActiveRegion('IN')}
              style={{
                padding: '6px 14px',
                borderRadius: '8px',
                background: activeRegion === 'IN' ? 'var(--vy-accent-soft)' : 'transparent',
                border: activeRegion === 'IN' ? '1px solid var(--vy-accent-primary)' : 'none',
                color: activeRegion === 'IN' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                fontSize: '0.78rem',
                fontWeight: '700',
                cursor: 'pointer',
              }}
            >
              India (INR ₹ &bull; Razorpay)
            </button>
            <button
              type="button"
              onClick={() => setActiveRegion('GLOBAL')}
              style={{
                padding: '6px 14px',
                borderRadius: '8px',
                background: activeRegion === 'GLOBAL' ? 'var(--vy-accent-soft)' : 'transparent',
                border: activeRegion === 'GLOBAL' ? '1px solid var(--vy-accent-primary)' : 'none',
                color: activeRegion === 'GLOBAL' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                fontSize: '0.78rem',
                fontWeight: '700',
                cursor: 'pointer',
              }}
            >
              Global (USD $ &bull; Stripe)
            </button>
          </div>

          <button
            type="button"
            onClick={loadPricing}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 12px',
              borderRadius: '8px',
              background: 'var(--vy-bg-elevated)',
              border: '1px solid var(--vy-border-subtle)',
              color: 'var(--vy-text-secondary)',
              fontSize: '0.8rem',
              fontWeight: '600',
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
          </button>

          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={draftBusy || saving}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '8px',
              background: 'var(--vy-bg-elevated)',
              border: '1px solid var(--vy-border-accent)',
              color: 'var(--vy-accent-hi)',
              fontSize: '0.8rem',
              fontWeight: '700',
              cursor: draftBusy ? 'not-allowed' : 'pointer',
            }}
          >
            <Layers size={14} />
            {draftBusy ? 'Staging...' : 'Save Draft'}
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 18px',
              borderRadius: '8px',
              background: 'var(--vy-cta-gradient)',
              border: 'none',
              color: 'var(--vy-on-accent)',
              fontSize: '0.8rem',
              fontWeight: '800',
              cursor: saving ? 'not-allowed' : 'pointer',
            }}
          >
            <Save size={14} />
            {saving ? 'Saving...' : 'Save Price Book'}
          </button>
        </div>
      </div>

      {draftPricing && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            padding: '12px 16px',
            borderRadius: '10px',
            background: 'var(--vy-accent-soft)',
            border: '1px solid var(--vy-border-accent)',
          }}
        >
          <div style={{ fontSize: '0.78rem', color: 'var(--vy-text-primary)' }}>
            <strong>Staged Price Book Draft Ready</strong>
            {draftMeta?.updatedAt && (
              <span style={{ color: 'var(--vy-text-secondary)', marginLeft: '8px' }}>
                Updated {new Date(draftMeta.updatedAt).toLocaleString()}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setPricingData(draftPricing)}
              disabled={draftBusy}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                background: 'var(--vy-bg-elevated)',
                border: '1px solid var(--vy-border-subtle)',
                color: 'var(--vy-text-primary)',
                fontSize: '0.75rem',
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Load Draft Into Editor
            </button>
            <button
              type="button"
              onClick={handlePublishDraft}
              disabled={draftBusy}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                background: 'var(--vy-accent-primary)',
                border: 'none',
                color: 'var(--vy-accent-fg)',
                fontSize: '0.75rem',
                fontWeight: '700',
                cursor: 'pointer',
              }}
            >
              Publish Draft Live
            </button>
            <button
              type="button"
              onClick={handleDiscardDraft}
              disabled={draftBusy}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                background: 'rgba(239,68,68,0.12)',
                border: '1px solid rgba(239,68,68,0.3)',
                color: '#F87171',
                fontSize: '0.75rem',
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* India GST Notice / Switch */}
      {activeRegion === 'IN' && (
        <div
          style={{
            background: 'var(--vy-accent-soft)',
            border: '1px solid var(--vy-accent-soft)',
            borderRadius: '10px',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Percent size={18} color='var(--vy-accent-primary)' />
            <div>
              <div style={{ fontSize: '0.82rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                India 18% Goods &amp; Services Tax (GST) Compliance
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)' }}>
                HSN 998311 &bull; Reverse Charge / Tax Invoicing automatically generated via Razorpay
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', fontWeight: '600' }}>
              {inData.isGstInclusive ? '18% GST Inclusive' : '18% GST Exclusive (+18% added at checkout)'}
            </span>
            <button
              type="button"
              onClick={toggleGstInclusive}
              style={{
                padding: '4px 12px',
                borderRadius: '6px',
                background: inData.isGstInclusive ? '#22C58B' : 'var(--vy-bg-elevated)',
                border: inData.isGstInclusive ? '1px solid #22C58B' : '1px solid var(--vy-border-subtle)',
                color: inData.isGstInclusive ? 'var(--vy-bg-canvas)' : 'var(--vy-text-secondary)',
                fontSize: '0.7rem',
                fontWeight: '800',
                cursor: 'pointer',
              }}
            >
              {inData.isGstInclusive ? 'INCLUSIVE' : 'EXCLUSIVE'}
            </button>
          </div>
        </div>
      )}

      {/* Subscription Tiers Grid */}
      <div style={{ marginBottom: '20px' }}>
        <h4 style={{ margin: '0 0 10px', fontSize: '0.95rem', fontWeight: '700', color: 'var(--vy-accent-hi)' }}>
          Autonomous Subscription Tiers ({currSymbol})
        </h4>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '12px',
          }}
        >
          {(currentRegionData.plans || []).map((plan, idx) => (
            <div
              key={plan.id || idx}
              style={{
                background: 'var(--vy-bg-input)',
                border: '1px solid var(--vy-border-subtle)',
                borderRadius: '10px',
                padding: '14px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                  {plan.name}
                </span>
                <span
                  style={{
                    fontSize: '0.65rem',
                    fontWeight: '700',
                    color: 'var(--vy-accent-primary)',
                    background: 'var(--vy-accent-soft)',
                    padding: '2px 6px',
                    borderRadius: '4px',
                  }}
                >
                  {plan.badge || plan.id}
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
                <div>
                  <div style={{ fontSize: '0.65rem', color: 'var(--vy-text-tertiary)', fontWeight: '700' }}>MONTHLY PRICE</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--vy-accent-primary)', fontWeight: '800' }}>{currSymbol}</span>
                    <input
                      type="number"
                      value={plan.priceMonthly ?? 0}
                      onChange={(e) => handlePlanPriceChange(activeRegion, idx, 'priceMonthly', e.target.value)}
                      style={{
                        width: '100%',
                        background: 'var(--vy-bg-elevated)',
                        border: '1px solid var(--vy-border-subtle)',
                        borderRadius: '6px',
                        padding: '4px 8px',
                        color: 'var(--vy-text-primary)',
                        fontSize: '0.85rem',
                        fontWeight: '700',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.65rem', color: 'var(--vy-text-tertiary)', fontWeight: '700' }}>ANNUAL/MO PRICE</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--vy-accent-hi)', fontWeight: '800' }}>{currSymbol}</span>
                    <input
                      type="number"
                      value={plan.priceAnnualMonthly ?? 0}
                      onChange={(e) => handlePlanPriceChange(activeRegion, idx, 'priceAnnualMonthly', e.target.value)}
                      style={{
                        width: '100%',
                        background: 'var(--vy-bg-elevated)',
                        border: '1px solid var(--vy-border-subtle)',
                        borderRadius: '6px',
                        padding: '4px 8px',
                        color: 'var(--vy-text-primary)',
                        fontSize: '0.85rem',
                        fontWeight: '700',
                      }}
                    />
                  </div>
                </div>
              </div>

              <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>{plan.description}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Per-Unit Carrier & AI Utility Rates */}
      <div style={{ marginBottom: '20px' }}>
        <h4 style={{ margin: '0 0 10px', fontSize: '0.95rem', fontWeight: '700', color: 'var(--vy-accent-hi)' }}>
          Per-Unit Carrier &amp; AI Utility Rates ({currSymbol})
        </h4>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '10px',
          }}
        >
          {[
            { key: 'verifiedLead', label: 'Verified Lead', desc: 'Direct corporate decision-maker' },
            { key: 'voiceMinute', label: 'Voice Minute', desc: 'Maya Vance WebRTC closer' },
            { key: 'whatsappMsg', label: 'WhatsApp Msg', desc: 'Meta Cloud API direct' },
            { key: 'aiImage', label: 'AI Image (HD)', desc: 'Recraft/Flux/DALL-E 3' },
            { key: 'aiVideo', label: 'AI Video Reel', desc: 'Runway/Kling motion scene' },
            { key: 'aiVoiceover', label: 'AI Voiceover', desc: 'ElevenLabs neural audio' },
          ].map((item) => {
            const val = currentRegionData.carrierRates?.[item.key] ?? 0;
            return (
              <div
                key={item.key}
                style={{
                  background: 'var(--vy-bg-input)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '10px',
                  padding: '10px 12px',
                }}
              >
                <div style={{ fontSize: '0.72rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                  {item.label}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', margin: '4px 0' }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--vy-accent-primary)', fontWeight: '800' }}>{currSymbol}</span>
                  <input
                    type="number"
                    step="0.01"
                    value={val}
                    onChange={(e) => handleCarrierRateChange(activeRegion, item.key, e.target.value)}
                    style={{
                      width: '100%',
                      background: 'var(--vy-bg-elevated)',
                      border: '1px solid var(--vy-border-subtle)',
                      borderRadius: '6px',
                      padding: '4px 6px',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.85rem',
                      fontWeight: '700',
                    }}
                  />
                </div>
                <div style={{ fontSize: '0.62rem', color: 'var(--vy-text-tertiary)' }}>{item.desc}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Wallet Top-Up Packs */}
      <div>
        <h4 style={{ margin: '0 0 8px', fontSize: '0.95rem', fontWeight: '700', color: 'var(--vy-accent-hi)' }}>
          Wallet Top-Up Packs ({currSymbol})
        </h4>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <input
            type="text"
            value={(currentRegionData.topUpPacks || []).join(', ')}
            onChange={(e) => handleTopUpPacksChange(activeRegion, e.target.value)}
            style={{
              flex: 1,
              background: 'var(--vy-bg-input)',
              border: '1px solid var(--vy-border-subtle)',
              borderRadius: '8px',
              padding: '8px 12px',
              color: 'var(--vy-text-primary)',
              fontSize: '0.82rem',
              fontFamily: 'monospace',
            }}
          />
          <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)' }}>
            Comma-delimited pack amounts (e.g. {activeRegion === 'IN' ? '1000, 5000, 15000, 50000' : '25, 100, 300, 1000'})
          </div>
        </div>
      </div>
    </div>
  );
}
