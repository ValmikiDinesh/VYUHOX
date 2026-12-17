import React, { useState } from 'react';
import {
  ShieldCheck,
  Key,
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  ArrowLeft,
  Server,
  Cpu,
  Terminal,
  Eye,
  EyeOff,
} from 'lucide-react';
import { api } from '../services/api';
import { authStorage } from '../services/authStorage';
import { SovereignShaderBackdrop } from '../components/visuals/SovereignShaderBackdrop';
import { SpotlightCard } from '../components/visuals/SpotlightCard';
import { MagneticButton } from '../components/visuals/MagneticButton';
import { renderSafeIcon } from '../components/ui/renderSafeIcon';
import VyuhaBrandMark from '../components/ui/VyuhaBrandMark';

export default function AdminAuthPage({
  onAuthSuccess,
  onBackToLanding,
}) {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    adminKey: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showAdminKey, setShowAdminKey] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.adminLogin({
        email: formData.email.trim(),
        password: formData.password,
        adminKey: formData.adminKey,
      });

      if (res.success && res.token && res.user?.role === 'superadmin') {
        authStorage.setSession(res.token, res.user, res.workspace, 'admin');
        const detectedCurrency = (() => {
          try {
            const saved = localStorage.getItem('vyuhox_currency');
            if (saved === 'INR' || saved === 'USD') return saved;
            const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
            if (tz.includes('Calcutta') || tz.includes('Kolkata') || new Date().getTimezoneOffset() === -330) {
              return 'INR';
            }
          } catch {}
          return 'USD';
        })();

        if (onAuthSuccess) {
          onAuthSuccess(res.user, res.workspace, detectedCurrency, res.token);
        }
      } else {
        setError(res.message || 'Invalid Super Admin credentials or security key.');
      }
    } catch (err) {
      setError(err?.message || 'Unable to verify Super Admin credentials. Please check server connectivity.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--vy-bg-canvas)',
        color: 'var(--vy-text-primary)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '32px 20px',
        position: 'relative',
        overflow: 'hidden',
        fontFamily: 'var(--font-sans, system-ui, sans-serif)',
      }}
    >
      {/* 2026 GPU WebGL2 GLSL Fluid Shader Backdrop */}
      <SovereignShaderBackdrop />

      {/* Top Bar Navigation */}
      <div
        style={{
          position: 'absolute',
          top: '24px',
          left: '32px',
          right: '32px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          maxWidth: '1200px',
          margin: '0 auto',
          zIndex: 20,
        }}
      >
        <div
          onClick={onBackToLanding}
          style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}
        >
          <VyuhaBrandMark size={36} />
          <span
            style={{
              fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)',
              fontSize: '1.25rem',
              fontWeight: '800',
              color: 'var(--vy-text-primary)',
              letterSpacing: '0.02em',
            }}
          >
            VYUHOX
          </span>
          <span
            style={{
              fontSize: '0.68rem',
              padding: '2px 8px',
              borderRadius: '6px',
              background: 'rgba(212, 212, 216, 0.1)',
              border: '1px solid rgba(212, 212, 216, 0.25)',
              color: 'var(--vy-admin-platinum)',
              fontWeight: '700',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              marginLeft: '6px',
            }}
          >
            Master Governance
          </span>
        </div>

        <button
          type="button"
          onClick={onBackToLanding}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: 'var(--vy-bg-subtle)',
            border: '1px solid var(--vy-border-subtle)',
            color: 'var(--vy-text-secondary)',
            borderRadius: '8px',
            padding: '7px 14px',
            fontSize: '0.8rem',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'all 0.18s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'var(--vy-accent-gold)';
            e.currentTarget.style.color = 'var(--vy-accent-gold)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'var(--vy-border-subtle)';
            e.currentTarget.style.color = 'var(--vy-text-secondary)';
          }}
        >
          {renderSafeIcon(ArrowLeft, { size: 14 })}
          <span>Exit to Website</span>
        </button>
      </div>

      {/* Main Admin Vault Monolith Card */}
      <SpotlightCard
        tilt={false}
        style={{
          width: '100%',
          maxWidth: '480px',
          padding: '38px 34px',
          position: 'relative',
          zIndex: 10,
          marginTop: '40px',
          background: 'var(--vy-bg-surface)',
          border: '1px solid rgba(212, 212, 216, 0.22)',
          borderRadius: '16px',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.75), 0 0 40px var(--vy-accent-soft)',
        }}
      >
        {/* Brushed Platinum & Bronze-Gold Mission Control Bar */}
        <div
          style={{
            height: '3px',
            width: '100%',
            background: 'linear-gradient(90deg, #D4D4D8 0%, var(--vy-accent-hi) 50%, var(--vy-accent-primary) 100%)',
            borderRadius: '2px',
            marginBottom: '26px',
          }}
        />

        {/* Header Icon & Security Banner */}
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '16px',
              background: 'linear-gradient(135deg, rgba(212, 212, 216, 0.15) 0%, var(--vy-accent-soft) 100%)',
              border: '1px solid var(--vy-border-accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
              boxShadow: '0 0 30px var(--vy-border-accent)',
            }}
          >
            {renderSafeIcon(ShieldCheck, { size: 28, color: 'var(--vy-accent-hi)' })}
          </div>

          <h1
            style={{
              fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)',
              fontSize: '1.65rem',
              fontWeight: '800',
              color: 'var(--vy-text-primary)',
              margin: '0 0 6px',
              letterSpacing: '-0.025em',
            }}
          >
            Super Admin Mission Control
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: '0.825rem',
              color: 'var(--vy-text-secondary)',
              lineHeight: 1.5,
            }}
          >
            Restricted authentication portal for platform owner, multi-tenant governance, and global billing.
          </p>
        </div>

        {/* Security Alert Badge */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '9px 12px',
            borderRadius: '8px',
            background: 'var(--vy-accent-soft)',
            border: '1px solid var(--vy-border-accent)',
            color: 'var(--vy-accent-gold)',
            fontSize: '0.75rem',
            fontWeight: '600',
            marginBottom: '20px',
          }}
        >
          {renderSafeIcon(Key, { size: 14, color: 'var(--vy-accent-hi)' })}
          <span>Master Security Key &amp; Operator Credentials Required</span>
        </div>

        {/* Error Alert */}
        {error && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 14px',
              borderRadius: '8px',
              background: 'rgba(229, 72, 77, 0.12)',
              border: '1px solid rgba(229, 72, 77, 0.35)',
              color: 'var(--vy-status-kill)',
              fontSize: '0.825rem',
              marginBottom: '18px',
            }}
          >
            {renderSafeIcon(AlertCircle, { size: 16 })}
            <span>{error}</span>
          </div>
        )}

        {/* Form Fields */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.78rem',
                color: 'var(--vy-text-secondary)',
                fontWeight: '600',
                marginBottom: '6px',
              }}
            >
              Super Admin Operator Email
            </label>
            <div style={{ position: 'relative' }}>
              <div style={{ position: 'absolute', left: '12px', top: '12px', pointerEvents: 'none' }}>
                {renderSafeIcon(Mail, { size: 15, color: 'var(--vy-text-tertiary)' })}
              </div>
              <input
                type="email"
                required
                placeholder="admin@vyuhox.ai"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                style={{
                  width: '100%',
                  paddingLeft: '38px',
                  height: '42px',
                  fontSize: '0.875rem',
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>

          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.78rem',
                color: 'var(--vy-text-secondary)',
                fontWeight: '600',
                marginBottom: '6px',
              }}
            >
              Master Password
            </label>
            <div style={{ position: 'relative' }}>
              <div style={{ position: 'absolute', left: '12px', top: '12px', pointerEvents: 'none' }}>
                {renderSafeIcon(Lock, { size: 15, color: 'var(--vy-text-tertiary)' })}
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="••••••••••••"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                style={{
                  width: '100%',
                  paddingLeft: '38px',
                  paddingRight: '38px',
                  height: '42px',
                  fontSize: '0.875rem',
                  boxSizing: 'border-box',
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--vy-text-tertiary)',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                {renderSafeIcon(showPassword ? EyeOff : Eye, { size: 15 })}
              </button>
            </div>
          </div>

          <div>
            <label
              style={{
                display: 'block',
                fontSize: '0.78rem',
                color: 'var(--vy-text-secondary)',
                fontWeight: '600',
                marginBottom: '6px',
              }}
            >
              Admin Master Security Key (Secret Token)
            </label>
            <div style={{ position: 'relative' }}>
              <div style={{ position: 'absolute', left: '12px', top: '12px', pointerEvents: 'none' }}>
                {renderSafeIcon(Key, { size: 15, color: 'var(--vy-accent-hi)' })}
              </div>
              <input
                type={showAdminKey ? 'text' : 'password'}
                name="admin-master-key"
                autoComplete="one-time-code"
                required
                placeholder="Enter master security key"
                value={formData.adminKey}
                onChange={(e) => setFormData({ ...formData, adminKey: e.target.value })}
                style={{
                  width: '100%',
                  paddingLeft: '38px',
                  paddingRight: '38px',
                  height: '42px',
                  fontSize: '0.875rem',
                  boxSizing: 'border-box',
                  borderColor: 'var(--vy-border-accent)',
                }}
              />
              <button
                type="button"
                onClick={() => setShowAdminKey((prev) => !prev)}
                aria-label={showAdminKey ? 'Hide security key' : 'Show security key'}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--vy-text-tertiary)',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                {renderSafeIcon(showAdminKey ? EyeOff : Eye, { size: 15 })}
              </button>
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-muted)', marginTop: '6px' }}>
              Protected by multi-tenant RBAC and server-verified JWT authentication.
            </div>
          </div>

          <div style={{ marginTop: '8px' }}>
            <MagneticButton
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                height: '46px',
                fontSize: '0.92rem',
                fontWeight: '800',
                letterSpacing: '0.02em',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.7 : 1,
                borderRadius: '10px',
                border: 'none',
                background: 'var(--vy-cta-gradient)',
                color: 'var(--vy-on-accent)',
                boxShadow: '0 4px 24px var(--vy-border-accent)',
                transition: 'all 0.18s ease',
              }}
            >
              {loading ? (
                <span>Verifying Credentials...</span>
              ) : (
                <>
                  <span>Authorize Master Session</span>
                  {renderSafeIcon(ArrowRight, { size: 16 })}
                </>
              )}
            </MagneticButton>
          </div>
        </form>

        {/* Master Control Privileges Footer */}
        <div
          style={{
            marginTop: '26px',
            paddingTop: '18px',
            borderTop: '1px solid var(--vy-border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
            {renderSafeIcon(Server, { size: 14, color: '#D4D4D8' })}
            <span>Multi-Tenant Client Workspaces Directory &amp; Inspection</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
            {renderSafeIcon(Cpu, { size: 14, color: 'var(--vy-accent-primary)' })}
            <span>Global Pricing Plans, Utility Rates &amp; Telephony Governance</span>
          </div>
        </div>
      </SpotlightCard>
    </div>
  );
}
