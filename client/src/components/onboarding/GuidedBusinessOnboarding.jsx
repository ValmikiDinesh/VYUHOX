import React, { useEffect, useState } from 'react';
import {
  Building2,
  Package,
  Target,
  Globe,
  Megaphone,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  AlertCircle,
  Brain,
} from 'lucide-react';
import { api } from '../../services/api';

const STEPS = [
  { id: 1, title: 'Business Identity', icon: Building2 },
  { id: 2, title: 'Offerings & Pricing', icon: Package },
  { id: 3, title: 'Target Audience', icon: Target },
  { id: 4, title: 'Website & Social', icon: Globe },
  { id: 5, title: 'Goals & Marketing', icon: Megaphone },
];

const MODEL_TYPES = ['B2B_SERVICES', 'SAAS', 'B2B', 'B2C', 'D2C', 'AGENCY', 'MARKETPLACE', 'ONLINE', 'OFFLINE', 'HYBRID', 'OTHER'];

function splitList(str) {
  return String(str || '')
    .split(/,(?![^(]*\))/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function GuidedBusinessOnboarding({ activeWorkspace, onComplete, onResumeDismissed }) {
  const workspaceId = activeWorkspace?._id;
  const currency = activeWorkspace?.currency || 'INR';

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [progress, setProgress] = useState({ status: 'NOT_STARTED', completionPercent: 0, stepsCompleted: [] });
  const [resumedBanner, setResumedBanner] = useState(false);

  const [form, setForm] = useState({
    businessName: activeWorkspace?.name || '',
    industry: '',
    businessCategory: '',
    tagline: '',
    location: {
      country: activeWorkspace?.baseCountry || 'IN',
      state: '',
      city: '',
      targetTerritoriesText: '',
    },
    businessModel: {
      type: 'B2B_SERVICES',
      description: '',
    },
    productsAndServices: [{ name: '', category: 'Core Offering', price: '', description: '' }],
    pricing: {
      averageDealValue: '',
      summary: '',
    },
    targetAudience: {
      icpTitlesText: '',
      segmentsText: '',
      painPointsText: '',
      buyingTriggersText: '',
      summary: '',
    },
    website: activeWorkspace?.businessUrl || '',
    socialMediaAccounts: {
      linkedin: '',
      instagram: '',
      facebook: '',
      youtube: '',
      x: '',
      tiktok: '',
    },
    businessObjectives: {
      primaryGoal: '',
      target30Day: '',
      target90Day: '',
      monthlyLeadTarget: '',
    },
    marketingRequirements: {
      channelsText: '',
      monthlyBudget: '',
      brandTone: '',
      languagesText: 'English',
      notes: '',
    },
  });

  useEffect(() => {
    if (!workspaceId) {
      setLoading(false);
      return;
    }
    let mounted = true;
    (async () => {
      try {
        const res = await api.getBusinessProfile(workspaceId);
        if (!mounted || !res?.success || !res.profile) return;
        const p = res.profile;
        setForm({
          businessName: p.businessName || activeWorkspace?.name || '',
          industry: p.industry || '',
          businessCategory: p.businessCategory || '',
          tagline: p.tagline || '',
          location: {
            country: p.location?.country || activeWorkspace?.baseCountry || 'IN',
            state: p.location?.state || '',
            city: p.location?.city || '',
            targetTerritoriesText: (p.location?.targetTerritories || []).join(', '),
          },
          businessModel: {
            type: p.businessModel?.type || 'B2B_SERVICES',
            description: p.businessModel?.description || '',
          },
          productsAndServices:
            Array.isArray(p.productsAndServices) && p.productsAndServices.length > 0
              ? p.productsAndServices.map((x) => ({
                  name: x.name || '',
                  category: x.category || 'Core Offering',
                  price: x.price || '',
                  description: x.description || '',
                }))
              : [{ name: '', category: 'Core Offering', price: '', description: '' }],
          pricing: {
            averageDealValue: p.pricing?.averageDealValue || '',
            summary: p.pricing?.summary || '',
          },
          targetAudience: {
            icpTitlesText: (p.targetAudience?.icpTitles || []).join(', '),
            segmentsText: (p.targetAudience?.segments || []).join(', '),
            painPointsText: (p.targetAudience?.painPoints || []).join(', '),
            buyingTriggersText: (p.targetAudience?.buyingTriggers || []).join(', '),
            summary: p.targetAudience?.summary || '',
          },
          website: p.website || activeWorkspace?.businessUrl || '',
          socialMediaAccounts: {
            linkedin: p.socialMediaAccounts?.linkedin || '',
            instagram: p.socialMediaAccounts?.instagram || '',
            facebook: p.socialMediaAccounts?.facebook || '',
            youtube: p.socialMediaAccounts?.youtube || '',
            x: p.socialMediaAccounts?.x || '',
            tiktok: p.socialMediaAccounts?.tiktok || '',
          },
          businessObjectives: {
            primaryGoal: p.businessObjectives?.primaryGoal || '',
            target30Day: p.businessObjectives?.target30Day || '',
            target90Day: p.businessObjectives?.target90Day || '',
            monthlyLeadTarget: p.businessObjectives?.monthlyLeadTarget || '',
          },
          marketingRequirements: {
            channelsText: (p.marketingRequirements?.channels || []).join(', '),
            monthlyBudget: p.marketingRequirements?.monthlyBudget || '',
            brandTone: p.marketingRequirements?.brandTone || '',
            languagesText: (p.marketingRequirements?.languages || ['English']).join(', '),
            notes: p.marketingRequirements?.notes || '',
          },
        });
        const prog = p.onboardingProgress || { status: 'NOT_STARTED', currentStep: 1, completionPercent: 0, stepsCompleted: [] };
        setProgress(prog);
        if (prog.status === 'IN_PROGRESS' && prog.currentStep > 1) {
          setStep(prog.currentStep);
          setResumedBanner(true);
        }
      } catch {
        // leave empty form
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [workspaceId]);

  const buildPayload = () => ({
    businessName: form.businessName.trim(),
    industry: form.industry.trim(),
    businessCategory: form.businessCategory.trim(),
    tagline: form.tagline.trim(),
    location: {
      country: form.location.country.trim().toUpperCase() || 'IN',
      state: form.location.state.trim(),
      city: form.location.city.trim(),
      targetTerritories: splitList(form.location.targetTerritoriesText),
    },
    businessModel: {
      type: form.businessModel.type,
      description: form.businessModel.description.trim(),
    },
    productsAndServices: form.productsAndServices.filter((p) => p.name.trim()),
    pricing: {
      averageDealValue: Number(form.pricing.averageDealValue) || 0,
      summary: form.pricing.summary.trim(),
    },
    targetAudience: {
      icpTitles: splitList(form.targetAudience.icpTitlesText),
      segments: splitList(form.targetAudience.segmentsText),
      painPoints: splitList(form.targetAudience.painPointsText),
      buyingTriggers: splitList(form.targetAudience.buyingTriggersText),
      summary: form.targetAudience.summary.trim(),
    },
    website: form.website.trim(),
    socialMediaAccounts: { ...form.socialMediaAccounts },
    businessObjectives: {
      primaryGoal: form.businessObjectives.primaryGoal.trim(),
      target30Day: form.businessObjectives.target30Day.trim(),
      target90Day: form.businessObjectives.target90Day.trim(),
      monthlyLeadTarget: Number(form.businessObjectives.monthlyLeadTarget) || 0,
    },
    marketingRequirements: {
      channels: splitList(form.marketingRequirements.channelsText),
      monthlyBudget: Number(form.marketingRequirements.monthlyBudget) || 0,
      brandTone: form.marketingRequirements.brandTone.trim(),
      languages: splitList(form.marketingRequirements.languagesText),
      notes: form.marketingRequirements.notes.trim(),
    },
  });

  const saveStep = async (nextStep = step) => {
    setError('');
    setStatusMsg('');
    setSaving(true);
    try {
      const res = await api.saveOnboardingStep(step, buildPayload(), workspaceId);
      if (res.success) {
        if (res.progress) setProgress(res.progress);
        setStatusMsg(`Draft saved (${res.progress?.completionPercent ?? progress.completionPercent}% complete)`);
        if (nextStep !== step) setStep(nextStep);
      } else {
        setError(res.message || 'Could not save draft.');
      }
    } catch {
      setError('Network error while saving progress.');
    } finally {
      setSaving(false);
    }
  };

  const handleFinish = async () => {
    setError('');
    setStatusMsg('');
    if (!form.businessName.trim() || !form.industry.trim()) {
      setError('Business Name and Industry are required to finish onboarding.');
      setStep(1);
      return;
    }
    setSaving(true);
    try {
      const res = await api.completeBusinessOnboarding(buildPayload(), workspaceId);
      if (res.success) {
        setStatusMsg('Onboarding completed & synced to your Business Brain!');
        if (onComplete) onComplete(res);
      } else {
        setError(res.message || 'Could not complete onboarding.');
      }
    } catch {
      setError('Network error completing onboarding.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div style={{ padding: '24px', color: 'var(--vy-text-secondary)', fontSize: '13px' }}>Loading business profile...</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {resumedBanner && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderRadius: '10px', background: 'var(--vy-accent-soft)', border: '1px solid var(--vy-border-accent)', fontSize: '12px', color: 'var(--vy-text-primary)' }}>
          <span>Resumed your saved onboarding draft at Step {step} ({progress.completionPercent}% complete).</span>
          <button
            type="button"
            onClick={() => { setResumedBanner(false); onResumeDismissed?.(); }}
            style={{ background: 'transparent', border: 'none', color: 'var(--vy-accent-hi)', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Stepper + Progress Bar */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
          <span>Guided Business Profile Setup</span>
          <span style={{ fontWeight: 700, color: 'var(--vy-accent-hi)' }}>{progress.completionPercent || 0}% Complete</span>
        </div>
        <div style={{ height: '6px', borderRadius: '999px', background: 'var(--vy-bg-subtle)', overflow: 'hidden', marginBottom: '12px' }}>
          <div style={{ width: `${Math.max(progress.completionPercent || 0, step * 10)}%`, height: '100%', background: 'var(--vy-accent-primary)', transition: 'width 200ms ease' }} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '8px' }}>
          {STEPS.map((s) => {
            const Icon = s.icon;
            const active = step === s.id;
            const done = (progress.stepsCompleted || []).includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                style={{
                  padding: '8px 10px',
                  borderRadius: '10px',
                  border: active ? '1px solid var(--vy-accent-primary)' : done ? '1px solid var(--vy-border-accent)' : '1px solid var(--vy-border-subtle)',
                  background: active ? 'var(--vy-accent-soft)' : 'var(--vy-bg-input)',
                  color: active ? 'var(--vy-accent-hi)' : done ? 'var(--vy-status-live)' : 'var(--vy-text-secondary)',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  textAlign: 'left',
                }}
              >
                {done ? <CheckCircle2 size={14} /> : <Icon size={14} />}
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '10px', background: 'rgba(229,72,77,0.12)', border: '1px solid rgba(229,72,77,0.35)', color: 'var(--vy-status-danger)', fontSize: '12px' }}>
          <AlertCircle size={15} /> <span>{error}</span>
        </div>
      )}
      {statusMsg && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '10px', background: 'var(--vy-accent-soft)', border: '1px solid var(--vy-border-accent)', color: 'var(--vy-status-live)', fontSize: '12px' }}>
          <CheckCircle2 size={15} /> <span>{statusMsg}</span>
        </div>
      )}

      {/* Step Content */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '18px', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)' }}>
        {step === 1 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Business Name *</label>
              <input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} placeholder="e.g. Vanguard Logistics" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Industry *</label>
              <input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} placeholder="e.g. B2B Logistics / SaaS" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Business Model</label>
              <select value={form.businessModel.type} onChange={(e) => setForm({ ...form, businessModel: { ...form.businessModel, type: e.target.value } })} style={inputStyle}>
                {MODEL_TYPES.map((m) => <option key={m} value={m}>{m.replace('_', ' ')}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>City / HQ Location</label>
              <input value={form.location.city} onChange={(e) => setForm({ ...form, location: { ...form.location, city: e.target.value } })} placeholder="e.g. Mumbai" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Target Territories (comma-separated)</label>
              <input value={form.location.targetTerritoriesText} onChange={(e) => setForm({ ...form, location: { ...form.location, targetTerritoriesText: e.target.value } })} placeholder="e.g. Mumbai, Bengaluru, Delhi NCR" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Country Code</label>
              <input value={form.location.country} onChange={(e) => setForm({ ...form, location: { ...form.location, country: e.target.value } })} placeholder="IN or US" style={inputStyle} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={labelStyle}>Business Model Description</label>
              <textarea rows={2} value={form.businessModel.description} onChange={(e) => setForm({ ...form, businessModel: { ...form.businessModel, description: e.target.value } })} placeholder="Briefly describe how your business creates and captures value..." style={inputStyle} />
            </div>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {form.productsAndServices.map((item, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '8px', alignItems: 'center' }}>
                <input
                  value={item.name}
                  placeholder="Product or service name"
                  onChange={(e) => {
                    const next = [...form.productsAndServices];
                    next[idx] = { ...next[idx], name: e.target.value };
                    setForm({ ...form, productsAndServices: next });
                  }}
                  style={inputStyle}
                />
                <input
                  value={item.category}
                  placeholder="Category"
                  onChange={(e) => {
                    const next = [...form.productsAndServices];
                    next[idx] = { ...next[idx], category: e.target.value };
                    setForm({ ...form, productsAndServices: next });
                  }}
                  style={inputStyle}
                />
                <input
                  value={item.price}
                  placeholder={`Price (${currency})`}
                  onChange={(e) => {
                    const next = [...form.productsAndServices];
                    next[idx] = { ...next[idx], price: e.target.value };
                    setForm({ ...form, productsAndServices: next });
                  }}
                  style={inputStyle}
                />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, productsAndServices: form.productsAndServices.filter((_, i) => i !== idx) })}
                  style={{ padding: '8px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)', background: 'transparent', color: 'var(--vy-text-secondary)', cursor: 'pointer' }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setForm({ ...form, productsAndServices: [...form.productsAndServices, { name: '', category: 'Core Offering', price: '', description: '' }] })}
              style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '8px', border: '1px solid var(--vy-border-accent)', background: 'var(--vy-accent-soft)', color: 'var(--vy-accent-hi)', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
            >
              <Plus size={14} /> Add Product / Service
            </button>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '12px', marginTop: '6px' }}>
              <div>
                <label style={labelStyle}>Average Deal Value ({currency})</label>
                <input type="number" value={form.pricing.averageDealValue} onChange={(e) => setForm({ ...form, pricing: { ...form.pricing, averageDealValue: e.target.value } })} placeholder="e.g. 50000" style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Pricing Summary</label>
                <input value={form.pricing.summary} onChange={(e) => setForm({ ...form, pricing: { ...form.pricing, summary: e.target.value } })} placeholder="e.g. Monthly retainers starting at ₹25,000 + onboarding" style={inputStyle} />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>Buyer Job Titles (comma-separated)</label>
              <input value={form.targetAudience.icpTitlesText} onChange={(e) => setForm({ ...form, targetAudience: { ...form.targetAudience, icpTitlesText: e.target.value } })} placeholder="e.g. Founder, VP Sales, CMO" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Target Segments (comma-separated)</label>
              <input value={form.targetAudience.segmentsText} onChange={(e) => setForm({ ...form, targetAudience: { ...form.targetAudience, segmentsText: e.target.value } })} placeholder="e.g. Mid-market SaaS, D2C Brands" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Key Pain Points (comma-separated)</label>
              <input value={form.targetAudience.painPointsText} onChange={(e) => setForm({ ...form, targetAudience: { ...form.targetAudience, painPointsText: e.target.value } })} placeholder="e.g. High CAC, low lead response rate" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Buying Triggers (comma-separated)</label>
              <input value={form.targetAudience.buyingTriggersText} onChange={(e) => setForm({ ...form, targetAudience: { ...form.targetAudience, buyingTriggersText: e.target.value } })} placeholder="e.g. New funding, launching new product" style={inputStyle} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={labelStyle}>Target Audience Summary</label>
              <textarea rows={2} value={form.targetAudience.summary} onChange={(e) => setForm({ ...form, targetAudience: { ...form.targetAudience, summary: e.target.value } })} placeholder="Describe your ideal customer profile..." style={inputStyle} />
            </div>
          </div>
        )}

        {step === 4 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={labelStyle}>Website URL</label>
              <input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://yourcompany.com" style={inputStyle} />
            </div>
            {['linkedin', 'instagram', 'facebook', 'youtube', 'x', 'tiktok'].map((key) => (
              <div key={key}>
                <label style={{ ...labelStyle, textTransform: 'capitalize' }}>{key === 'x' ? 'X (Twitter)' : key}</label>
                <input
                  value={form.socialMediaAccounts[key]}
                  onChange={(e) => setForm({ ...form, socialMediaAccounts: { ...form.socialMediaAccounts, [key]: e.target.value } })}
                  placeholder={`https://${key}.com/yourhandle`}
                  style={inputStyle}
                />
              </div>
            ))}
          </div>
        )}

        {step === 5 && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={labelStyle}>Primary Business Objective</label>
              <input value={form.businessObjectives.primaryGoal} onChange={(e) => setForm({ ...form, businessObjectives: { ...form.businessObjectives, primaryGoal: e.target.value } })} placeholder="e.g. Generate 60 qualified B2B demos per month" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>30-Day Target</label>
              <input value={form.businessObjectives.target30Day} onChange={(e) => setForm({ ...form, businessObjectives: { ...form.businessObjectives, target30Day: e.target.value } })} placeholder="e.g. Launch outbound & book 15 demos" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>90-Day Target</label>
              <input value={form.businessObjectives.target90Day} onChange={(e) => setForm({ ...form, businessObjectives: { ...form.businessObjectives, target90Day: e.target.value } })} placeholder="e.g. Close 10 recurring accounts" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Marketing Channels (comma-separated)</label>
              <input value={form.marketingRequirements.channelsText} onChange={(e) => setForm({ ...form, marketingRequirements: { ...form.marketingRequirements, channelsText: e.target.value } })} placeholder="e.g. LinkedIn, WhatsApp, Cold Email, Meta Ads" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Monthly Marketing Budget ({currency})</label>
              <input type="number" value={form.marketingRequirements.monthlyBudget} onChange={(e) => setForm({ ...form, marketingRequirements: { ...form.marketingRequirements, monthlyBudget: e.target.value } })} placeholder="e.g. 100000" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Preferred Brand Tone</label>
              <input value={form.marketingRequirements.brandTone} onChange={(e) => setForm({ ...form, marketingRequirements: { ...form.marketingRequirements, brandTone: e.target.value } })} placeholder="e.g. Executive, crisp, consultative" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>Languages (comma-separated)</label>
              <input value={form.marketingRequirements.languagesText} onChange={(e) => setForm({ ...form, marketingRequirements: { ...form.marketingRequirements, languagesText: e.target.value } })} placeholder="e.g. English, Hindi" style={inputStyle} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={labelStyle}>Additional Marketing Notes</label>
              <textarea rows={2} value={form.marketingRequirements.notes} onChange={(e) => setForm({ ...form, marketingRequirements: { ...form.marketingRequirements, notes: e.target.value } })} placeholder="Any compliance requirements, seasonal priorities, or competitors..." style={inputStyle} />
            </div>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            disabled={step <= 1 || saving}
            onClick={() => setStep(step - 1)}
            style={secondaryBtnStyle}
          >
            <ArrowLeft size={14} /> Previous
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => saveStep(step)}
            style={secondaryBtnStyle}
          >
            <Save size={14} /> Save Draft
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '11px', color: 'var(--vy-text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <Brain size={13} style={{ color: 'var(--vy-accent-primary)' }} /> Syncs to Business Brain
          </span>
          {step < 5 ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => saveStep(step + 1)}
              style={primaryBtnStyle}
            >
              Save & Next <ArrowRight size={14} />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleFinish}
              style={primaryBtnStyle}
            >
              <CheckCircle2 size={14} /> {saving ? 'Saving...' : 'Complete Onboarding'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const labelStyle = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 600,
  color: 'var(--vy-text-secondary)',
  marginBottom: '5px',
};

const inputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '9px 11px',
  borderRadius: '8px',
  border: '1px solid var(--vy-border-subtle)',
  background: 'var(--vy-bg-input)',
  color: 'var(--vy-text-primary)',
  fontSize: '13px',
};

const secondaryBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '9px 14px',
  borderRadius: '8px',
  border: '1px solid var(--vy-border-subtle)',
  background: 'var(--vy-bg-surface)',
  color: 'var(--vy-text-primary)',
  fontSize: '12px',
  fontWeight: 600,
  cursor: 'pointer',
};

const primaryBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '9px 16px',
  borderRadius: '8px',
  border: 'none',
  background: 'var(--vy-accent-primary)',
  color: '#052217',
  fontSize: '12px',
  fontWeight: 700,
  cursor: 'pointer',
};
