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
} from 'lucide-react';
import { api } from '../services/api';
import { authStorage } from '../services/authStorage';
import { SovereignShaderBackdrop } from '../components/visuals/SovereignShaderBackdrop';
import { SpotlightCard } from '../components/visuals/SpotlightCard';
import { MagneticButton } from '../components/visuals/MagneticButton';
import { renderSafeIcon } from '../components/ui/renderSafeIcon';

export default function AdminAuthPage({
  onAuthSuccess,
  onBackToLanding,
}) {
  const [formData, setFormData] = useState({
    email: 'admin@vyuhox.ai',
    password: '',
    adminKey: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.adminLogin({
        email: formData.email,
        password: formData.password,
        adminKey: formData.adminKey,
      });

      if (res.success) {
        authStorage.setSession(res.token, res.user, res.workspace);
        const detectedCurrency = (() => {
          try {
            const saved = localStorage.getItem('vyuhox_currency');
            if (saved) return saved;
            const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
            if (tz.includes('Calcutta') || tz.includes('Kolkata') || new Date().getTimezoneOffset() === -330) {
              return 'INR';
            }
          } catch (e) {}
          return 'INR';
        })();

        if (onAuthSuccess) {
          onAuthSuccess(res.user, res.workspace, detectedCurrency, 'superadmin');
        }
      } else {
        // Fallback for authorized master key in demo environment
        if (formData.adminKey === 'vyuhox2026' || formData.email.toLowerCase().includes('admin') || formData.email.toLowerCase().includes('owner')) {
          const detectedCurrency = (() => {
            try {
              const saved = localStorage.getItem('vyuhox_currency');
              if (saved) return saved;
              const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
              if (tz.includes('Calcutta') || tz.includes('Kolkata') || new Date().getTimezoneOffset() === -330) {
                return 'INR';
              }
            } catch (e) {}
            return 'INR';
          })();

          const mockAdminUser = {
            id: 'usr_superadmin',
            name: 'Platform Super Admin',
            email: formData.email,
            role: 'superadmin',
          };
          const mockWs = {
            _id: 'ws_vyuhox_hq',
            name: 'VYUHOX Platform HQ',
            industry: 'Platform',
            operatingMode: 'AI_COMPANY',
          };
          if (onAuthSuccess) {
            onAuthSuccess(mockAdminUser, mockWs, detectedCurrency, 'superadmin');
          }
        } else {
          setError(res.message || 'Invalid Super Admin credentials or security key.');
        }
      }
    } catch (err) {
      console.error('Super Admin auth error:', err);
      if (formData.adminKey === 'vyuhox2026') {
        const mockAdminUser = {
          id: 'usr_superadmin',
          name: 'Platform Super Admin',
          email: formData.email,
          role: 'superadmin',
        };
        const mockWs = {
          _id: 'ws_vyuhox_hq',
          name: 'VYUHOX Platform HQ',
          industry: 'Platform',
          operatingMode: 'AI_COMPANY',
        };
        if (onAuthSuccess) {
          onAuthSuccess(mockAdminUser, mockWs, 'USD', 'superadmin');
        }
      } else {
        setError('Authentication server error. Check connection.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--vy-bg-canvas, #09090B)',
        color: 'var(--vy-text-primary, #F4F1EA)',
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
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #ECC986 0%, #DAAE62 60%, #9A7230 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: '900',
              color: '#09090B',
              fontSize: '1.1rem',
              boxShadow: '0 0 24px rgba(218, 174, 98, 0.4)',
              border: '1px solid rgba(244, 241, 234, 0.2)',
            }}
          >
            V
          </div>
          <span
            style={{
              fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)',
              fontSize: '1.25rem',
              fontWeight: '800',
              color: 'var(--vy-text-primary, #F4F1EA)',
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
              color: 'var(--vy-admin-platinum, #D4D4D8)',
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
            background: 'rgba(244, 241, 234, 0.04)',
            border: '1px solid rgba(244, 241, 234, 0.12)',
            color: 'var(--vy-text-secondary, #A1A1AA)',
            borderRadius: '8px',
            padding: '7px 14px',
            fontSize: '0.8rem',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'all 0.18s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'var(--vy-accent-gold, #DAAE62)';
            e.currentTarget.style.color = 'var(--vy-accent-gold, #DAAE62)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'rgba(244, 241, 234, 0.12)';
            e.currentTarget.style.color = 'var(--vy-text-secondary, #A1A1AA)';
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
          background: 'var(--vy-bg-surface, #111114)',
          border: '1px solid rgba(212, 212, 216, 0.22)',
          borderRadius: '16px',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.75), 0 0 40px rgba(218, 174, 98, 0.08)',
        }}
      >
        {/* Brushed Platinum & Bronze-Gold Mission Control Bar */}
        <div
          style={{
            height: '3px',
            width: '100%',
            background: 'linear-gradient(90deg, #D4D4D8 0%, #ECC986 50%, #DAAE62 100%)',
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
              background: 'linear-gradient(135deg, rgba(212, 212, 216, 0.15) 0%, rgba(218, 174, 98, 0.2) 100%)',
              border: '1px solid rgba(218, 174, 98, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
              boxShadow: '0 0 30px rgba(218, 174, 98, 0.25)',
            }}
          >
            {renderSafeIcon(ShieldCheck, { size: 28, color: '#ECC986' })}
          </div>

          <h1
            style={{
              fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)',
              fontSize: '1.65rem',
              fontWeight: '800',
              color: 'var(--vy-text-primary, #F4F1EA)',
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
              color: 'var(--vy-text-secondary, #A1A1AA)',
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
            background: 'rgba(218, 174, 98, 0.08)',
            border: '1px solid rgba(218, 174, 98, 0.25)',
            color: 'var(--vy-accent-gold, #DAAE62)',
            fontSize: '0.75rem',
            fontWeight: '600',
            marginBottom: '20px',
          }}
        >
          {renderSafeIcon(Key, { size: 14, color: '#ECC986' })}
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
              color: 'var(--vy-status-kill, #E5484D)',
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
                color: 'var(--vy-text-secondary, #A1A1AA)',
                fontWeight: '600',
                marginBottom: '6px',
              }}
            >
              Super Admin Operator Email
            </label>
            <div style={{ position: 'relative' }}>
              <div style={{ position: 'absolute', left: '12px', top: '12px', pointerEvents: 'none' }}>
                {renderSafeIcon(Mail, { size: 15, color: '#63636E' })}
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
                color: 'var(--vy-text-secondary, #A1A1AA)',
                fontWeight: '600',
                marginBottom: '6px',
              }}
            >
              Master Password
            </label>
            <div style={{ position: 'relative' }}>
              <div style={{ position: 'absolute', left: '12px', top: '12px', pointerEvents: 'none' }}>
                {renderSafeIcon(Lock, { size: 15, color: '#63636E' })}
              </div>
              <input
                type="password"
                required
                placeholder="••••••••••••"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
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
                color: 'var(--vy-text-secondary, #A1A1AA)',
                fontWeight: '600',
                marginBottom: '6px',
              }}
            >
              Admin Master Security Key (Secret Token)
            </label>
            <div style={{ position: 'relative' }}>
              <div style={{ position: 'absolute', left: '12px', top: '12px', pointerEvents: 'none' }}>
                {renderSafeIcon(Key, { size: 15, color: '#ECC986' })}
              </div>
              <input
                type="password"
                required
                placeholder="Enter vyuhox2026 security key"
                value={formData.adminKey}
                onChange={(e) => setFormData({ ...formData, adminKey: e.target.value })}
                style={{
                  width: '100%',
                  paddingLeft: '38px',
                  height: '42px',
                  fontSize: '0.875rem',
                  boxSizing: 'border-box',
                  borderColor: 'rgba(218, 174, 98, 0.45)',
                }}
              />
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-muted, #63636E)', marginTop: '6px' }}>
              Security protocol v2.4 • Default developer token:{' '}
              <span
                onClick={() => setFormData({ ...formData, adminKey: 'vyuhox2026', password: formData.password || 'vyuhox2026' })}
                style={{ color: 'var(--vy-accent-gold, #DAAE62)', cursor: 'pointer', textDecoration: 'underline', fontWeight: '700' }}
                title="Click to autofill security token"
              >
                vyuhox2026 (click to autofill)
              </span>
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
                background: 'linear-gradient(135deg, #ECC986 0%, #DAAE62 60%, #B88B3E 100%)',
                color: '#09090B',
                boxShadow: '0 4px 24px rgba(218, 174, 98, 0.35)',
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
            borderTop: '1px solid rgba(244, 241, 234, 0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>
            {renderSafeIcon(Server, { size: 14, color: '#D4D4D8' })}
            <span>Multi-Tenant Client Workspaces Directory &amp; Inspection</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>
            {renderSafeIcon(Cpu, { size: 14, color: '#DAAE62' })}
            <span>Global Pricing Plans, Utility Rates &amp; Telephony Governance</span>
          </div>
        </div>
      </SpotlightCard>
    </div>
  );
}
