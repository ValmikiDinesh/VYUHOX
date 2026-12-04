import React, { useState } from 'react';
import {
  Sparkles,
  LogIn,
  UserPlus,
  Mail,
  Lock,
  User,
  Building,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Globe,
} from 'lucide-react';
import { api } from '../services/api';
import { authStorage } from '../services/authStorage';
import PhoneInputWithCountry from '../components/common/PhoneInputWithCountry';
import { SovereignShaderBackdrop } from '../components/visuals/SovereignShaderBackdrop';
import { VyuhaFormation3D } from '../components/visuals/VyuhaFormation3D';
import { SpotlightCard } from '../components/visuals/SpotlightCard';
import { MagneticButton } from '../components/visuals/MagneticButton';
import { renderSafeIcon } from '../components/ui/renderSafeIcon';

/**
 * ClientAuthPage
 * Luxury Option A Split-Screen Sovereign Authentication Portal.
 * 
 * Features:
 * - Left Pane: SovereignShaderBackdrop + VyuhaFormation3D + Burnished Gold Monogram + 3 Executive Pillars.
 * - Right Pane: Machined SpotlightCard Monolith + Autofill-proof dark inputs + Regional Currency Lock + 1:1 Tenancy Notice.
 */
export default function ClientAuthPage({
  initialMode = 'signin',
  onAuthSuccess,
  defaultCurrency = 'INR',
  onBackToLanding,
}) {
  const [mode, setMode] = useState(initialMode); // 'signin' | 'signup'

  const [prefilledUrl] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        const queryUrl = params.get('url');
        if (queryUrl) return queryUrl;
      } catch {}
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem('vyuhox_prefill_url') || '';
    }
    return '';
  });

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    companyName: '',
    businessUrl: prefilledUrl || '',
    mobileNumber: '',
    password: '',
    baseCountry: defaultCurrency === 'INR' ? 'IN' : 'US',
    currency: defaultCurrency,
  });

  React.useEffect(() => {
    if (prefilledUrl) {
      try {
        const domain = prefilledUrl.replace(/^https?:\/\//i, '').split('/')[0].replace(/^www\./i, '');
        const autoName = domain.split('.')[0];
        if (autoName && !formData.companyName) {
          const capitalized = autoName.charAt(0).toUpperCase() + autoName.slice(1);
          setFormData((prev) => ({ ...prev, companyName: capitalized, businessUrl: prefilledUrl }));
        }
      } catch {}
    }
  }, [prefilledUrl]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const isIndia = formData.baseCountry === 'IN';

  const handleCountryToggle = (country) => {
    setFormData((prev) => ({
      ...prev,
      baseCountry: country,
      currency: country === 'IN' ? 'INR' : 'USD',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === 'signup') {
        if (!formData.name.trim()) {
          setError('Full Name is required.');
          setLoading(false);
          return;
        }
        if (!formData.email.trim()) {
          setError('Corporate Email is required.');
          setLoading(false);
          return;
        }
        if (!formData.companyName.trim()) {
          setError('Company / Enterprise Name is required.');
          setLoading(false);
          return;
        }
        if (!formData.mobileNumber.trim()) {
          setError('Mobile Number is required.');
          setLoading(false);
          return;
        }
        if (!formData.password || formData.password.length < 6) {
          setError('Password must be at least 6 characters.');
          setLoading(false);
          return;
        }

        const res = await api.register({
          name: formData.name.trim(),
          email: formData.email.trim(),
          companyName: formData.companyName.trim(),
          mobileNumber: formData.mobileNumber.trim(),
          baseCountry: formData.baseCountry,
          password: formData.password,
        });

        if (res.success && res.token) {
          authStorage.setSession(res.token, res.user, res.workspace, 'client');
          const isAiCompanyPaid =
            res.workspace?.operatingMode === 'AI_COMPANY' &&
            res.workspace?.subscription?.planTier &&
            res.workspace?.subscription?.planTier !== 'NONE';
          const signupPersona = isAiCompanyPaid ? 'client_ai' : 'client_tool';
          if (onAuthSuccess) {
            onAuthSuccess(res.user, res.workspace, formData.currency, signupPersona, res.token);
          }
        } else {
          setError(res.message || 'Registration failed. Please try again.');
        }
      } else {
        // Sign In
        const res = await api.login({
          email: formData.email.trim(),
          password: formData.password,
        });

        if (res.success && res.token) {
          const targetPortal = res.user?.role === 'superadmin' ? 'admin' : 'client';
          authStorage.setSession(res.token, res.user, res.workspace, targetPortal);
          const isAiCompanyPaid =
            res.workspace?.operatingMode === 'AI_COMPANY' &&
            res.workspace?.subscription?.planTier &&
            res.workspace?.subscription?.planTier !== 'NONE';
          const persona =
            res.user.role === 'superadmin' ? 'superadmin' : isAiCompanyPaid ? 'client_ai' : 'client_tool';
          if (onAuthSuccess) {
            onAuthSuccess(res.user, res.workspace, formData.currency, persona, res.token);
          }
        } else {
          setError(res.message || 'Invalid email or password. Please verify your credentials.');
        }
      }
    } catch (err) {
      console.error('Client auth error:', err);
      setError(err.message || 'Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#09090B',
        display: 'flex',
        position: 'relative',
        overflow: 'hidden',
        color: '#F4F1EA',
      }}
    >
      {/* Top Header Back Navigation */}
      <div
        style={{
          position: 'absolute',
          top: '20px',
          left: '28px',
          zIndex: 50,
        }}
      >
        <button
          type="button"
          onClick={onBackToLanding}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            background: 'rgba(17, 17, 20, 0.75)',
            border: '1px solid rgba(244, 241, 234, 0.12)',
            borderRadius: '10px',
            padding: '8px 14px',
            color: '#A1A1AA',
            fontSize: '13px',
            cursor: 'pointer',
            backdropFilter: 'blur(10px)',
            transition: 'all 160ms ease',
          }}
        >
          {renderSafeIcon(ArrowLeft, { size: 14 })}
          <span>Public Portal</span>
        </button>
      </div>

      {/* LEFT SHOWCASE PANE (Hidden on Small Screens) */}
      <div
        style={{
          flex: 1.1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '60px 48px',
          position: 'relative',
          background: 'linear-gradient(135deg, #09090B 0%, #111114 100%)',
          borderRight: '1px solid rgba(244, 241, 234, 0.08)',
        }}
      >
        {/* WebGL2 GLSL Fluid Waves Backdrop */}
        <SovereignShaderBackdrop />

        {/* Brand Header */}
        <div style={{ position: 'relative', zIndex: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '24px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #ECC986 0%, #DAAE62 60%, #9A7230 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: '900',
                color: '#09090B',
                fontSize: '1.25rem',
                boxShadow: '0 0 24px rgba(218, 174, 98, 0.45)',
              }}
            >
              V
            </div>
            <div>
              <span
                style={{
                  fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)',
                  fontSize: '1.35rem',
                  fontWeight: '800',
                  color: '#F4F1EA',
                  letterSpacing: '0.04em',
                }}
              >
                VYUHOX
              </span>
              <span
                style={{
                  display: 'block',
                  fontSize: '10px',
                  fontFamily: 'var(--font-mono, monospace)',
                  color: '#DAAE62',
                  letterSpacing: '0.12em',
                }}
              >
                SOVEREIGN REVENUE OS
              </span>
            </div>
          </div>

          <h2
            style={{
              fontSize: '2.1rem',
              fontWeight: 800,
              lineHeight: 1.2,
              background: 'linear-gradient(135deg, #F4F1EA 0%, #ECC986 60%, #DAAE62 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              maxWidth: '460px',
              margin: '0 0 12px 0',
            }}
          >
            Autonomous Full-Funnel Go-To-Market Execution.
          </h2>
          <p
            style={{
              fontSize: '14px',
              lineHeight: 1.6,
              color: '#A1A1AA',
              maxWidth: '440px',
              margin: 0,
            }}
          >
            Sanjaya 360° AI Co-Founder orchestrates speed-to-lead, missed-call text-backs, regional quotes, and verified local authority with zero manual drag.
          </p>
        </div>

        {/* 3D Formation Visual */}
        <div style={{ position: 'relative', zIndex: 10, margin: '20px 0', minHeight: '180px' }}>
          <VyuhaFormation3D interactive={false} height={200} />
        </div>

        {/* 3 Executive Pillars */}
        <div
          style={{
            position: 'relative',
            zIndex: 10,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '16px',
            paddingTop: '24px',
            borderTop: '1px solid rgba(244, 241, 234, 0.08)',
          }}
        >
          <div>
            <div style={{ color: '#ECC986', marginBottom: '6px' }}>
              {renderSafeIcon(ShieldCheck, { size: 18 })}
            </div>
            <h5 style={{ fontSize: '13px', fontWeight: 600, color: '#F4F1EA', margin: '0 0 4px 0' }}>
              1:1 Business Lock
            </h5>
            <p style={{ fontSize: '11px', color: '#A1A1AA', margin: 0, lineHeight: 1.4 }}>
              Strict multi-tenant cryptographic isolation.
            </p>
          </div>

          <div>
            <div style={{ color: '#DAAE62', marginBottom: '6px' }}>
              {renderSafeIcon(Globe, { size: 18 })}
            </div>
            <h5 style={{ fontSize: '13px', fontWeight: 600, color: '#F4F1EA', margin: '0 0 4px 0' }}>
              Dual Price Books
            </h5>
            <p style={{ fontSize: '11px', color: '#A1A1AA', margin: 0, lineHeight: 1.4 }}>
              INR ₹ Razorpay + GST or USD $ Stripe.
            </p>
          </div>

          <div>
            <div style={{ color: '#22C58B', marginBottom: '6px' }}>
              {renderSafeIcon(Sparkles, { size: 18 })}
            </div>
            <h5 style={{ fontSize: '13px', fontWeight: 600, color: '#F4F1EA', margin: '0 0 4px 0' }}>
              Zero-Silent Fallbacks
            </h5>
            <p style={{ fontSize: '11px', color: '#A1A1AA', margin: 0, lineHeight: 1.4 }}>
              Always dynamic AI intelligence. Never canned spam.
            </p>
          </div>
        </div>
      </div>

      {/* RIGHT AUTH MONOLITH PANE */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '48px 24px',
          position: 'relative',
          zIndex: 10,
        }}
      >
        <SpotlightCard
          tilt={false}
          style={{
            width: '100%',
            maxWidth: '460px',
            padding: '36px',
            borderRadius: '20px',
            background: 'var(--vy-bg-surface, #111114)',
            border: '1px solid rgba(244, 241, 234, 0.1)',
            boxShadow: '0 24px 60px -12px rgba(0, 0, 0, 0.85)',
          }}
        >
          {/* Header Mode Switcher */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
            <div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#F4F1EA', margin: '0 0 4px 0' }}>
                {mode === 'signin' ? 'Sign In to Workspace' : 'Create New Business'}
              </h3>
              <p style={{ fontSize: '12px', color: '#A1A1AA', margin: 0 }}>
                {mode === 'signin'
                  ? 'Access your autonomous GTM growth suite'
                  : '1 Account binds strictly to 1 Enterprise Workspace'}
              </p>
            </div>

            <div
              style={{
                display: 'inline-flex',
                background: 'var(--vy-bg-input, #0C0C0F)',
                padding: '4px',
                borderRadius: '10px',
                border: '1px solid rgba(244, 241, 234, 0.08)',
              }}
            >
              <button
                type="button"
                onClick={() => { setMode('signin'); setError(null); }}
                style={{
                  padding: '6px 12px',
                  borderRadius: '7px',
                  fontSize: '11px',
                  fontFamily: 'inherit',
                  fontWeight: 600,
                  border: 'none',
                  background: mode === 'signin' ? 'rgba(218, 174, 98, 0.18)' : 'transparent',
                  color: mode === 'signin' ? '#ECC986' : '#A1A1AA',
                  cursor: 'pointer',
                  transition: 'all 150ms ease',
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('signup'); setError(null); }}
                style={{
                  padding: '6px 12px',
                  borderRadius: '7px',
                  fontSize: '11px',
                  fontFamily: 'inherit',
                  fontWeight: 600,
                  border: 'none',
                  background: mode === 'signup' ? 'rgba(218, 174, 98, 0.18)' : 'transparent',
                  color: mode === 'signup' ? '#ECC986' : '#A1A1AA',
                  cursor: 'pointer',
                  transition: 'all 150ms ease',
                }}
              >
                Sign Up
              </button>
            </div>
          </div>

          {/* Regional Currency Lock Selector (Signup Mode) */}
          {mode === 'signup' && (
            <div style={{ marginBottom: '18px' }}>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#A1A1AA', marginBottom: '6px' }}>
                BUSINESS REGION & CURRENCY LOCK
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => handleCountryToggle('IN')}
                  style={{
                    padding: '8px',
                    borderRadius: '10px',
                    border: isIndia ? '1px solid #DAAE62' : '1px solid rgba(244, 241, 234, 0.08)',
                    background: isIndia ? 'rgba(218, 174, 98, 0.12)' : 'var(--vy-bg-input, #0C0C0F)',
                    color: isIndia ? '#ECC986' : '#A1A1AA',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'center',
                    transition: 'all 150ms ease',
                  }}
                >
                  🇮🇳 India • INR ₹
                  <span style={{ display: 'block', fontSize: '10px', fontWeight: 400, opacity: 0.8 }}>
                    Razorpay + 18% GST
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCountryToggle('US')}
                  style={{
                    padding: '8px',
                    borderRadius: '10px',
                    border: !isIndia ? '1px solid #DAAE62' : '1px solid rgba(244, 241, 234, 0.08)',
                    background: !isIndia ? 'rgba(218, 174, 98, 0.12)' : 'var(--vy-bg-input, #0C0C0F)',
                    color: !isIndia ? '#ECC986' : '#A1A1AA',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'center',
                    transition: 'all 150ms ease',
                  }}
                >
                  🌐 Global • USD $
                  <span style={{ display: 'block', fontSize: '10px', fontWeight: 400, opacity: 0.8 }}>
                    Stripe Direct
                  </span>
                </button>
              </div>
            </div>
          )}

          {error && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 14px',
                borderRadius: '10px',
                background: 'rgba(229, 72, 77, 0.12)',
                border: '1px solid rgba(229, 72, 77, 0.3)',
                color: '#E5484D',
                fontSize: '12px',
                marginBottom: '16px',
              }}
            >
              {renderSafeIcon(AlertCircle, { size: 16, style: { flexShrink: 0 } })}
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {mode === 'signup' && (
              <>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: '#A1A1AA', marginBottom: '6px' }}>
                    Founder / Executive Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Elena Rostova"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    style={{ width: '100%', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: '#A1A1AA', marginBottom: '6px' }}>
                    Company / Enterprise Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Vanguard Logistics"
                    value={formData.companyName}
                    onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                    style={{ width: '100%', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: '#A1A1AA', marginBottom: '6px' }}>
                    Mobile Number
                  </label>
                  <PhoneInputWithCountry
                    value={formData.mobileNumber}
                    onChange={(phone) => setFormData({ ...formData, mobileNumber: phone })}
                    defaultCountry={isIndia ? 'IN' : 'US'}
                  />
                </div>
              </>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: '#A1A1AA', marginBottom: '6px' }}>
                Corporate Email Address
              </label>
              <input
                type="email"
                required
                placeholder="name@enterprise.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                style={{ width: '100%', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 500, color: '#A1A1AA', marginBottom: '6px' }}>
                Security Password
              </label>
              <input
                type="password"
                required
                placeholder="••••••••••••"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                style={{ width: '100%', boxSizing: 'border-box' }}
              />
            </div>

            {/* 1:1 Business Tenancy Notice */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 10px',
                borderRadius: '8px',
                background: 'rgba(244, 241, 234, 0.04)',
                border: '1px solid rgba(244, 241, 234, 0.06)',
                fontSize: '11px',
                color: '#A1A1AA',
              }}
            >
              {renderSafeIcon(ShieldCheck, { size: 14, color: '#22C58B' })}
              <span>1 Client Account = 1 Immutable Business Tenancy</span>
            </div>

            <MagneticButton
              type="submit"
              disabled={loading}
              variant="primary"
              style={{ width: '100%', marginTop: '8px', padding: '12px' }}
            >
              {loading ? (
                'Processing Request...'
              ) : mode === 'signin' ? (
                <>
                  Enter Workspace
                  {renderSafeIcon(ArrowRight, { size: 16, style: { marginLeft: '8px' } })}
                </>
              ) : (
                <>
                  Launch Workspace in {formData.currency}
                  {renderSafeIcon(Sparkles, { size: 16, style: { marginLeft: '8px' } })}
                </>
              )}
            </MagneticButton>
          </form>
        </SpotlightCard>
      </div>
    </div>
  );
}
