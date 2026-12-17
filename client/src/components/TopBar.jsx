import React, { useState, useRef, useEffect } from 'react';
import { formatWalletCurrency } from '../utils/safeFormat';
import {
  Search,
  Sparkles,
  CreditCard,
  ChevronDown,
  LogOut,
  ExternalLink,
  Plus,
  Shield,
  Bot,
  Zap,
  Building2,
  Check,
  Menu,
} from 'lucide-react';
import ThemeSwitcherPill from './ui/ThemeSwitcherPill';

export default function TopBar({
  currentUser,
  workspaces = [],
  activeWorkspace,
  onSelectWorkspace,
  onOpenNewWorkspaceModal,
  operatingMode,
  onToggleOperatingMode,
  onOpenNewLeadModal,
  wallet,
  onOpenAddFundsModal,
  socketConnected = true,
  onViewLanding,
  onSignOut,
  currency = 'INR',
  exchangeRate = null,
  onToggleCurrency,
  rolePersona = 'superadmin',
  onChangeRolePersona,
  onNavigateTab,
  onOpenSanjayaVoiceModal,
  onOpenCommandPalette,
  onToggleMobileSidebar,
  onThemeChange,
  activeTab = 'dashboard',
}) {
  const isSuperAdmin = currentUser?.role === 'superadmin';
  const isWorkspaceINR = activeWorkspace?.billingRegion === 'IN' || activeWorkspace?.currency === 'INR';
  const isINR = isWorkspaceINR;
  const [profileOpen, setProfileOpen] = useState(false);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const profileRef = useRef(null);
  const workspaceRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
      if (workspaceRef.current && !workspaceRef.current.contains(e.target)) {
        setWorkspaceMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const formattedBalance = formatWalletCurrency(wallet?.balanceUSD ?? 0, {
    isINR,
    exchangeRate,
  });

  // Tab label helper for breadcrumbs
  const tabLabels = {
    'dashboard': 'Executive Dashboard',
    'ai-company': 'AI Company HQ',
    'leads': 'Lead Finder & CRM',
    'inbox': 'Omnichannel Inbox',
    'voice': 'Maya Voice Closer',
    'social': 'Social Video Studio',
    'ads': 'Paid Ads Optimizer',
    'seo-aeo': 'SEO & AEO Engine',
    'calendar': 'Calendar & Bookings',
    'strategy': 'Strategy & Brain',
    'integrations': 'Carrier Integrations',
    'compliance': 'Deliverability & DNC',
    'settings': 'Settings & Wallet',
    'admin-plans': 'Super Admin Console',
    'ai-software-org': 'Autonomous AI Software Org',
  };

  const activeModuleLabel = tabLabels[activeTab] || 'Workspace';

  // Autonomy level calculation (L1 through L5)
  const rawAutonomy = activeWorkspace?.autonomyLevel;
  const autonomyLevel = rawAutonomy
    ? (String(rawAutonomy).toUpperCase().startsWith('L') ? String(rawAutonomy).toUpperCase() : `L${rawAutonomy}`)
    : (operatingMode === 'AI_COMPANY' ? 'L4' : 'L2');

  return (
    <header
      className="vyuhox-topbar"
      style={{
        height: '52px',
        background: 'var(--vy-bg-glass)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderBottom: '1px solid var(--vy-border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 20px',
        position: 'sticky',
        top: 0,
        zIndex: 40,
        fontFamily: 'var(--font-sans, Inter, sans-serif)',
      }}
    >
      {/* Specular hairline top reflection */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: '1px',
          background: 'linear-gradient(90deg, transparent, var(--vy-border-subtle), transparent)',
          pointerEvents: 'none',
        }}
      />

      {/* Left: Mobile Toggle, Breadcrumbs & Workspace Selector Dropdown */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        {onToggleMobileSidebar && (
          <button
            type="button"
            onClick={onToggleMobileSidebar}
            className="show-on-mobile"
            aria-label="Open navigation menu"
            style={{
              display: 'none',
              alignItems: 'center',
              justifyContent: 'center',
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              background: 'var(--vy-bg-subtle)',
              border: '1px solid var(--vy-border-subtle)',
              color: 'var(--vy-text-primary)',
              cursor: 'pointer',
            }}
          >
            <Menu size={16} />
          </button>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8125rem' }}>
          <span style={{ color: 'var(--vy-text-tertiary)', fontWeight: '500' }}>VYUHOX</span>
          <span style={{ color: 'var(--vy-border-strong)' }}>/</span>

          {/* Workspace Selector for Super Admin OR Active Business Badge for Client (Strict 1:1 Lock) */}
          {isSuperAdmin ? (
            <div style={{ position: 'relative' }} ref={workspaceRef}>
              <button
                onClick={() => setWorkspaceMenuOpen(!workspaceMenuOpen)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: 'var(--vy-accent-soft)',
                  border: '1px solid var(--vy-accent-soft)',
                  borderRadius: '6px',
                  padding: '3px 8px',
                  color: 'var(--vy-text-primary)',
                  fontWeight: '600',
                  fontSize: '0.8125rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'var(--vy-border-accent)')}
                onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'var(--vy-accent-soft)')}
              >
                <Building2 size={13} style={{ color: 'var(--vy-accent-primary)' }} />
                <span>{activeWorkspace?.name || 'Workspace'}</span>
                <ChevronDown size={12} style={{ color: 'var(--vy-text-secondary)' }} />
              </button>

              {/* Workspace Dropdown Flyout */}
              {workspaceMenuOpen && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 'calc(100% + 6px)',
                    width: '240px',
                    background: 'var(--surface-elevated)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '10px',
                    boxShadow: '0 16px 36px rgba(0, 0, 0, 0.65)',
                    padding: '6px',
                    zIndex: 100,
                    backdropFilter: 'blur(16px)',
                  }}
                >
                  <div style={{ padding: '6px 8px', fontSize: '0.6875rem', fontWeight: '700', color: 'var(--vy-text-secondary)', textTransform: 'uppercase' }}>
                    Select Workspace
                  </div>
                  <div style={{ maxHeight: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    {workspaces.length > 0 ? (
                      workspaces.map((ws) => {
                        const isCurrent = (activeWorkspace?._id || activeWorkspace?.id) === (ws._id || ws.id);
                        return (
                          <button
                            key={ws._id || ws.id}
                            onClick={() => {
                              if (onSelectWorkspace) onSelectWorkspace(ws);
                              setWorkspaceMenuOpen(false);
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '6px 8px',
                              background: isCurrent ? 'var(--vy-accent-soft)' : 'transparent',
                              border: 'none',
                              borderRadius: '6px',
                              color: isCurrent ? 'var(--vy-text-primary)' : 'var(--vy-text-secondary)',
                              fontSize: '0.7875rem',
                              cursor: 'pointer',
                              textAlign: 'left',
                            }}
                            onMouseEnter={(e) => {
                              if (!isCurrent) e.currentTarget.style.background = 'var(--vy-bg-subtle)';
                            }}
                            onMouseLeave={(e) => {
                              if (!isCurrent) e.currentTarget.style.background = 'transparent';
                            }}
                          >
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {ws.name}
                            </span>
                            {isCurrent && <Check size={13} style={{ color: 'var(--vy-accent-primary)' }} />}
                          </button>
                        );
                      })
                    ) : (
                      <div style={{ padding: '6px 8px', color: 'var(--vy-text-secondary)', fontSize: '0.75rem' }}>
                        {activeWorkspace?.name || 'Default Workspace'}
                      </div>
                    )}
                  </div>

                  {onOpenNewWorkspaceModal && (
                    <div style={{ borderTop: '1px solid var(--vy-border-subtle)', marginTop: '4px', paddingTop: '4px' }}>
                      <button
                        onClick={() => {
                          setWorkspaceMenuOpen(false);
                          onOpenNewWorkspaceModal();
                        }}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '6px 8px',
                          background: 'transparent',
                          border: 'none',
                          borderRadius: '6px',
                          color: 'var(--vy-accent-primary)',
                          fontSize: '0.75rem',
                          fontWeight: '600',
                          cursor: 'pointer',
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--vy-accent-soft)')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                      >
                        <Plus size={13} />
                        <span>Create New Workspace</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* Active Business Badge for Clients (Strict 1:1 Business Lock) */
            <div
              className="active-business-badge"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
                background: 'var(--vy-accent-soft)',
                border: '1px solid var(--vy-border-accent)',
                borderRadius: '6px',
                padding: '3px 8px',
                color: 'var(--vy-text-primary)',
                fontWeight: '600',
                fontSize: '0.8125rem',
              }}
            >
              <Building2 size={13} style={{ color: 'var(--vy-accent-primary)' }} />
              <span style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activeWorkspace?.name || 'My Business'}
              </span>
              <span
                style={{
                  fontSize: '0.625rem',
                  padding: '1px 5px',
                  borderRadius: '4px',
                  background: isINR ? 'var(--vy-accent-soft)' : 'var(--vy-border-subtle)',
                  color: isINR ? 'var(--vy-accent-hi)' : 'var(--vy-text-primary)',
                  fontWeight: '700',
                  letterSpacing: '0.02em',
                }}
              >
                {isINR ? 'IN • ₹' : 'GLOBAL • $'}
              </span>
              <span
                style={{
                  width: '5px',
                  height: '5px',
                  borderRadius: '50%',
                  background: '#22C58B',
                  boxShadow: '0 0 5px #22C58B',
                }}
                title="Verified 1:1 Business Binding"
              />
            </div>
          )}

          <span style={{ color: 'var(--vy-border-strong)' }}>/</span>
          <span style={{ color: 'var(--vy-text-secondary)', fontWeight: '500' }}>
            {activeModuleLabel}
          </span>
        </div>

        {/* Live Cluster Socket Telemetry Dot */}
        <div
          title={socketConnected ? 'Realtime WebSocket Connected' : 'Realtime WebSocket Reconnecting'}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            padding: '2px 8px',
            borderRadius: '9999px',
            background: socketConnected ? 'rgba(34, 197, 139, 0.1)' : 'rgba(245, 158, 11, 0.1)',
            border: socketConnected ? '1px solid rgba(34, 197, 139, 0.25)' : '1px solid rgba(245, 158, 11, 0.25)',
            fontSize: '0.6875rem',
            color: socketConnected ? 'var(--vy-status-live)' : 'var(--vy-status-warn)',
            fontWeight: '600',
          }}
        >
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: socketConnected ? 'var(--vy-status-live)' : 'var(--vy-status-warn)',
              animation: socketConnected ? 'pulse 2s infinite' : 'none',
            }}
          />
          <span>{socketConnected ? 'Realtime Active' : 'Connecting'}</span>
        </div>
      </div>

      {/* Center: Spotlight Omnibar Search Input */}
      <div
        onClick={() => {
          if (onOpenCommandPalette) onOpenCommandPalette();
          else if (onOpenSanjayaVoiceModal) onOpenSanjayaVoiceModal();
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          width: '280px',
          height: '32px',
          background: 'var(--vy-bg-subtle)',
          border: '1px solid var(--vy-border-subtle)',
          borderRadius: '8px',
          padding: '0 10px',
          cursor: 'pointer',
          color: 'var(--vy-text-tertiary)',
          fontSize: '0.7875rem',
          transition: 'all 0.15s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'var(--vy-border-subtle)';
          e.currentTarget.style.borderColor = 'var(--vy-border-strong)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'var(--vy-bg-subtle)';
          e.currentTarget.style.borderColor = 'var(--vy-border-subtle)';
        }}
      >
        <Search size={14} style={{ color: 'var(--vy-text-tertiary)' }} />
        <span style={{ flex: 1, color: 'var(--vy-text-tertiary)' }}>Search or command...</span>
        <kbd
          style={{
            fontSize: '0.65rem',
            padding: '2px 5px',
            borderRadius: '4px',
            background: 'var(--vy-border-subtle)',
            color: 'var(--vy-text-secondary)',
            fontFamily: 'var(--font-mono, monospace)',
          }}
        >
          ⌘K
        </kbd>
      </div>

      {/* Right: Theme Switcher, Sanjaya Quick Action, Autonomy Badge, Compute Wallet, Profile */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
        <div className="hidden-on-mobile">
          <ThemeSwitcherPill compact onThemeChange={onThemeChange} />
        </div>

        {/* Ask Sanjaya Co-Founder Quick Launcher */}
        <button
          onClick={onOpenSanjayaVoiceModal}
          title="Launch Sanjaya AI Co-Founder (Voice & Intelligence Dock)"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: 'linear-gradient(135deg, var(--vy-accent-soft) 0%, var(--vy-accent-soft) 100%)',
            border: '1px solid var(--vy-border-accent)',
            color: 'var(--vy-accent-gold-hi)',
            borderRadius: '6px',
            padding: '4px 10px',
            fontSize: '0.75rem',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'var(--vy-border-accent)';
            e.currentTarget.style.background = 'linear-gradient(135deg, var(--vy-border-accent) 0%, var(--vy-border-accent) 100%)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'var(--vy-border-accent)';
            e.currentTarget.style.background = 'linear-gradient(135deg, var(--vy-accent-soft) 0%, var(--vy-accent-soft) 100%)';
          }}
        >
          <Zap size={13} style={{ color: 'var(--vy-accent-hi)' }} />
          <span>Ask Sanjaya</span>
        </button>

        {/* Autonomy Level Pill */}
        <div
          title={`Autonomous Capability: Level ${autonomyLevel} (${operatingMode === 'AI_COMPANY' ? 'Autonomous AI Company' : 'Self-Serve Tool Mode'})`}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            padding: '3px 8px',
            borderRadius: '6px',
            background: 'var(--vy-accent-soft)',
            border: '1px solid var(--vy-border-accent)',
            fontSize: '0.72rem',
            fontWeight: '700',
            color: 'var(--vy-accent-hi)',
          }}
        >
          <Bot size={12} />
          <span>{autonomyLevel}</span>
        </div>

        {/* Compute Wallet Balance Pill with 1-Click Add (Native Workspace Currency) */}
        <button
          onClick={onOpenAddFundsModal}
          title="Deposit prepaid compute funds"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 10px',
            borderRadius: '6px',
            background: 'rgba(16, 185, 129, 0.08)',
            border: '1px solid rgba(16, 185, 129, 0.24)',
            color: '#10B981',
            fontSize: '0.75rem',
            fontWeight: '700',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(16, 185, 129, 0.15)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(16, 185, 129, 0.08)')}
        >
          <CreditCard size={12} />
          <span className="tabular-nums" style={{ fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)' }}>
            {formattedBalance}
          </span>
          <span style={{ fontSize: '0.65rem', color: '#34D399', opacity: 0.85 }}>+ Add</span>
        </button>

        {/* 1-Click New Lead Quick Action */}
        {onOpenNewLeadModal && (
          <button
            onClick={onOpenNewLeadModal}
            className="btn-primary"
            style={{
              height: '30px',
              padding: '0 10px',
              fontSize: '0.75rem',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              borderRadius: '6px',
              background: 'var(--vy-gradient-brand, linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%))',
              color: 'var(--vy-on-accent)',
              border: 'none',
              cursor: 'pointer',
              fontWeight: '600',
            }}
          >
            <Plus size={13} />
            <span>New Lead</span>
          </button>
        )}

        {/* User Identity Popover */}
        <div style={{ position: 'relative' }} ref={profileRef}>
          <button
            onClick={() => setProfileOpen(!profileOpen)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              padding: '2px',
            }}
          >
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                background: 'var(--vy-cta-gradient)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.72rem',
                fontWeight: '800',
                color: 'var(--vy-text-primary)',
                boxShadow: '0 0 10px var(--vy-border-accent)',
              }}
            >
              {currentUser?.name ? currentUser.name[0].toUpperCase() : 'U'}
            </div>
            <ChevronDown size={12} style={{ color: 'var(--vy-text-tertiary)' }} />
          </button>

          {profileOpen && (
            <div
              style={{
                position: 'absolute',
                right: 0,
                top: 'calc(100% + 8px)',
                width: '230px',
                background: 'var(--surface-elevated)',
                border: '1px solid var(--vy-border-subtle)',
                boxShadow: '0 20px 40px rgba(0, 0, 0, 0.7)',
                borderRadius: '10px',
                padding: '6px',
                zIndex: 100,
                backdropFilter: 'blur(20px)',
              }}
            >
              <div style={{ padding: '8px', borderBottom: '1px solid var(--vy-border-subtle)' }}>
                <div style={{ fontSize: '0.8125rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                  {currentUser?.name || 'Founder'}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)' }}>
                  {currentUser?.email || 'client@vyuhox.ai'}
                </div>
                <div
                  style={{
                    display: 'inline-block',
                    marginTop: '4px',
                    fontSize: '0.625rem',
                    fontWeight: '700',
                    color: 'var(--vy-accent-hi)',
                    background: 'var(--vy-accent-soft)',
                    padding: '1px 6px',
                    borderRadius: '4px',
                  }}
                >
                  {rolePersona === 'superadmin' ? 'Super Admin' : (currentUser?.role === 'workspace_owner' ? 'Workspace Owner' : 'Workspace Member')}
                </div>
              </div>

              <div style={{ padding: '4px 0', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                {onToggleOperatingMode && (
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      onToggleOperatingMode();
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '7px 8px',
                      background: 'transparent',
                      border: 'none',
                      borderRadius: '6px',
                      color: 'var(--vy-text-secondary)',
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--vy-bg-subtle)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <Bot size={13} />
                    <span>Toggle Operating Mode</span>
                  </button>
                )}

                {onViewLanding && (
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      onViewLanding();
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '7px 8px',
                      background: 'transparent',
                      border: 'none',
                      borderRadius: '6px',
                      color: 'var(--vy-text-secondary)',
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--vy-bg-subtle)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <ExternalLink size={13} />
                    <span>View Public Website</span>
                  </button>
                )}

                {onSignOut && (
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      onSignOut();
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '7px 8px',
                      background: 'transparent',
                      border: 'none',
                      borderRadius: '6px',
                      color: '#EF4444',
                      fontSize: '0.75rem',
                      fontWeight: '600',
                      cursor: 'pointer',
                      textAlign: 'left',
                      marginTop: '2px',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(239,68,68,0.1)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <LogOut size={13} />
                    <span>Sign Out</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
