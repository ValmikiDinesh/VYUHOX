import React, { useState, useRef, useEffect } from 'react';
import {
  ShieldCheck,
  Activity,
  Building2,
  DollarSign,
  Radio,
  Sparkles,
  ExternalLink,
  LogOut,
  ChevronDown,
  LifeBuoy,
  Globe,
  ArrowRight,
  Zap,
  Server,
  Cpu,
  Film,
} from 'lucide-react';

export default function SuperAdminTopBar({
  currentUser,
  activePillar = 'vitals',
  workspaces = [],
  onSwitchToPlatformHQ,
  currency = 'USD',
  onToggleCurrency,
  exchangeRate = null,
  pendingTicketsCount = 0,
  onLogout,
  onViewLanding,
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isINR = currency === 'INR';

  // Calculate quick stats from workspaces
  const activeTenantsCount = workspaces.filter(
    (w) => w?.name !== 'VYUHOX Platform HQ'
  ).length;

  const totalWalletPoolUSD = workspaces.reduce((acc, w) => {
    return acc + (Number(w?.walletBalanceUSD) || Number(w?.wallet?.balanceUSD) || 0);
  }, 0);

  const formattedWalletPool = isINR
    ? (exchangeRate ? `₹${(totalWalletPoolUSD * exchangeRate).toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : '₹--')
    : `$${totalWalletPoolUSD.toFixed(2)}`;

  const pillarTitles = {
    vitals: 'Platform Vitals & Governance',
    tenants: 'Client Workspaces & Support Desk',
    integrations: 'Crawler & Provider Vaults',
    finops: 'FinOps, Regional Price Books & Audit',
    llm_control: 'AI LLM Control Plane (Gemini, OpenAI, Anthropic)',
    media_vault: 'Media AI Engines (Gemini, OpenAI, fal.ai)',
  };

  return (
    <header
      style={{
        height: '64px',
        background: 'var(--vy-bg-glass)',
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(212, 212, 216, 0.12)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 24px',
        position: 'sticky',
        top: 0,
        zIndex: 40,
        fontFamily: 'var(--font-sans, Inter, system-ui, sans-serif)',
      }}
    >
      {/* Left: Active Pillar Title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.92rem', fontWeight: '800', color: 'var(--vy-text-primary)', letterSpacing: '-0.01em' }}>
              {pillarTitles[activePillar] || 'Governance Console'}
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '2px 8px',
                borderRadius: '9999px',
                background: 'var(--vy-accent-soft)',
                border: '1px solid var(--vy-border-accent)',
                color: 'var(--vy-accent-gold-hi)',
                fontSize: '0.7rem',
                fontWeight: '700',
                letterSpacing: '0.02em',
              }}
            >
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: 'var(--vy-accent-gold)',
                }}
              />
              Mission Control
            </span>
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)' }}>
            Strict 1:1 Tenant Governance • Atomic Financial Ledger
          </div>
        </div>
      </div>

      {/* Middle: Sovereign Carbon & Platinum Telemetry Strip */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        {/* LLM Control Plane Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 12px',
            borderRadius: '9999px',
            background: 'var(--vy-accent-soft)',
            border: '1px solid var(--vy-border-accent)',
          }}
        >
          <Cpu size={12} style={{ color: 'var(--vy-accent-gold-hi)' }} />
          <span style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '600' }}>LLMs:</span>
          <span style={{ fontSize: '0.74rem', color: 'var(--vy-text-primary)', fontWeight: '700' }}>
            Gemini / OpenAI / Anthropic
          </span>
        </div>

        {/* Media AI Engines Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 12px',
            borderRadius: '9999px',
            background: 'rgba(212, 212, 216, 0.06)',
            border: '1px solid rgba(212, 212, 216, 0.16)',
          }}
        >
          <Film size={12} style={{ color: 'var(--vy-accent-gold)' }} />
          <span style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '600' }}>Media:</span>
          <span style={{ fontSize: '0.74rem', color: 'var(--vy-text-primary)', fontWeight: '700' }}>
            fal.ai / Gemini / OpenAI
          </span>
        </div>

        {/* Active Tenants Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 12px',
            borderRadius: '9999px',
            background: 'var(--vy-bg-glass)',
            border: '1px solid rgba(212, 212, 216, 0.14)',
          }}
        >
          <Building2 size={12} style={{ color: 'var(--vy-accent-gold-hi)' }} />
          <span style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '600' }}>Tenants:</span>
          <span style={{ fontSize: '0.74rem', color: 'var(--vy-text-primary)', fontWeight: '800' }}>
            {activeTenantsCount}
          </span>
        </div>

        {/* Global Wallet Pool */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 12px',
            borderRadius: '9999px',
            background: 'var(--vy-bg-glass)',
            border: '1px solid rgba(212, 212, 216, 0.14)',
          }}
        >
          <DollarSign size={12} style={{ color: '#22C58B' }} />
          <span style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '600' }}>Pool:</span>
          <span style={{ fontSize: '0.74rem', color: '#22C58B', fontWeight: '800', fontFamily: 'monospace' }}>
            {formattedWalletPool}
          </span>
        </div>

        {/* Support Alert Pill */}
        {pendingTicketsCount > 0 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '9999px',
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#F87171',
              fontSize: '0.75rem',
              fontWeight: '800',
              animation: 'pulse 2s infinite',
            }}
          >
            <LifeBuoy size={13} />
            <span>{pendingTicketsCount} Support Ticket{pendingTicketsCount > 1 ? 's' : ''} Pending</span>
          </div>
        )}
      </div>

      {/* Right: Currency Toggle, Platform HQ Switcher, Profile */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        {/* Currency Switcher */}
        {onToggleCurrency && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              background: 'var(--vy-bg-glass)',
              border: '1px solid var(--vy-border-subtle)',
              borderRadius: '8px',
              padding: '2px',
            }}
          >
            <button
              onClick={() => onToggleCurrency('USD')}
              style={{
                border: 'none',
                background: !isINR ? 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)' : 'transparent',
                color: !isINR ? '#FFFFFF' : 'var(--vy-text-secondary)',
                borderRadius: '6px',
                padding: '4px 9px',
                fontSize: '0.72rem',
                fontWeight: '700',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              $ USD
            </button>
            <button
              onClick={() => onToggleCurrency('INR')}
              style={{
                border: 'none',
                background: isINR ? 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)' : 'transparent',
                color: isINR ? '#FFFFFF' : 'var(--vy-text-secondary)',
                borderRadius: '6px',
                padding: '4px 9px',
                fontSize: '0.72rem',
                fontWeight: '700',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              ₹ INR
            </button>
          </div>
        )}

        {/* 1-Click "AI Software Org" Standalone Dashboard */}
        <a
          href="/AISoftwareOrganization"
          title="Open Autonomous AI Software Organization Dashboard"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 12px',
            borderRadius: '8px',
            background: 'linear-gradient(135deg, var(--vy-border-accent) 0%, var(--vy-accent-soft) 100%)',
            border: '1px solid var(--vy-border-accent)',
            color: 'var(--vy-accent-hi)',
            fontSize: '0.75rem',
            fontWeight: '700',
            textDecoration: 'none',
            letterSpacing: '0.02em',
          }}
        >
          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--vy-accent-hi)', boxShadow: '0 0 6px var(--vy-accent-hi)' }} />
          <span>AI Software Org</span>
        </a>

        {/* 1-Click "Switch to Platform HQ Client Workspace" Button */}
        <button
          onClick={onSwitchToPlatformHQ}
          title="Switch to Platform HQ Client Workspace"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: 'linear-gradient(135deg, var(--vy-accent-soft) 0%, var(--vy-accent-soft) 100%)',
            border: '1px solid var(--vy-border-accent)',
            color: 'var(--vy-accent-hi)',
            borderRadius: '9999px',
            padding: '7px 16px',
            fontSize: '0.78rem',
            fontWeight: '800',
            cursor: 'pointer',
            boxShadow: '0 0 15px var(--vy-border-accent)',
            transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)';
            e.currentTarget.style.color = '#FFFFFF';
            e.currentTarget.style.boxShadow = '0 0 25px var(--vy-border-accent)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'linear-gradient(135deg, var(--vy-accent-soft) 0%, var(--vy-accent-soft) 100%)';
            e.currentTarget.style.color = 'var(--vy-accent-hi)';
            e.currentTarget.style.boxShadow = '0 0 15px var(--vy-border-accent)';
          }}
        >
          <Sparkles size={14} />
          <span>Switch to Platform HQ Workspace</span>
          <ArrowRight size={13} />
        </button>

        {/* Admin Profile Dropdown */}
        <div style={{ position: 'relative' }} ref={profileRef}>
          <button
            onClick={() => setProfileOpen(!profileOpen)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: 'var(--vy-bg-glass)',
              border: '1px solid var(--vy-border-subtle)',
              borderRadius: '9999px',
              padding: '4px 12px 4px 5px',
              cursor: 'pointer',
              color: 'var(--vy-text-primary)',
            }}
          >
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: 'var(--vy-cta-gradient)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: '900',
                fontSize: '0.82rem',
                color: 'var(--vy-text-primary)',
                boxShadow: '0 0 10px var(--vy-border-accent)',
              }}
            >
              SA
            </div>
            <div style={{ textAlign: 'left', lineHeight: 1.2 }}>
              <div style={{ fontSize: '0.78rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                {currentUser?.name || 'Super Admin'}
              </div>
              <div style={{ fontSize: '0.65rem', color: 'var(--vy-accent-hi)', fontWeight: '700' }}>
                Founder & Owner
              </div>
            </div>
            <ChevronDown size={14} style={{ color: 'var(--vy-text-secondary)' }} />
          </button>

          {/* Dropdown Menu */}
          {profileOpen && (
            <div
              style={{
                position: 'absolute',
                right: 0,
                top: 'calc(100% + 8px)',
                width: '240px',
                background: 'var(--vy-bg-elevated)',
                border: '1px solid rgba(212, 212, 216, 0.18)',
                borderRadius: '12px',
                padding: '8px',
                boxShadow: 'var(--vy-shadow-lg)',
                zIndex: 100,
              }}
            >
              <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--vy-border-subtle)' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                  {currentUser?.name || 'Super Admin'}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)' }}>
                  {currentUser?.email || 'founder@vyuhox.ai'}
                </div>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    marginTop: '6px',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    background: 'var(--vy-accent-soft)',
                    color: 'var(--vy-accent-hi)',
                    fontSize: '0.65rem',
                    fontWeight: '800',
                    textTransform: 'uppercase',
                  }}
                >
                  <ShieldCheck size={11} />
                  Sovereign Master Authority
                </div>
              </div>

              <div style={{ padding: '4px 0' }}>
                <button
                  onClick={() => {
                    setProfileOpen(false);
                    if (onViewLanding) onViewLanding();
                  }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    background: 'transparent',
                    border: 'none',
                    borderRadius: '8px',
                    color: 'var(--vy-text-secondary)',
                    fontSize: '0.78rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'var(--vy-bg-subtle)';
                    e.currentTarget.style.color = '#FFFFFF';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = 'var(--vy-text-secondary)';
                  }}
                >
                  <Globe size={14} />
                  <span>View Public Live Site</span>
                  <ExternalLink size={12} style={{ marginLeft: 'auto' }} />
                </button>

                <button
                  onClick={() => {
                    setProfileOpen(false);
                    if (onLogout) onLogout();
                  }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    background: 'transparent',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#EF4444',
                    fontSize: '0.78rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(239, 68, 68, 0.12)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <LogOut size={14} />
                  <span>Sign Out Sovereign Session</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

