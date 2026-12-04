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
} from 'lucide-react';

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
  const autonomyLevel = activeWorkspace?.autonomyLevel || (operatingMode === 'AI_COMPANY' ? 'L4' : 'L2');

  return (
    <header
      className="vyuhox-topbar"
      style={{
        height: '52px',
        background: 'rgba(13, 17, 25, 0.88)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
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
          background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.12), transparent)',
          pointerEvents: 'none',
        }}
      />

      {/* Left: Breadcrumbs & Workspace Selector Dropdown */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8125rem' }}>
          <span style={{ color: '#64748B', fontWeight: '500' }}>VYUHOX</span>
          <span style={{ color: 'rgba(255, 255, 255, 0.2)' }}>/</span>

          {/* Workspace Selector for Super Admin OR Active Business Badge for Client (Strict 1:1 Lock) */}
          {isSuperAdmin ? (
            <div style={{ position: 'relative' }} ref={workspaceRef}>
              <button
                onClick={() => setWorkspaceMenuOpen(!workspaceMenuOpen)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: 'rgba(218, 174, 98, 0.06)',
                  border: '1px solid rgba(218, 174, 98, 0.18)',
                  borderRadius: '6px',
                  padding: '3px 8px',
                  color: '#F4F1EA',
                  fontWeight: '600',
                  fontSize: '0.8125rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'rgba(218, 174, 98, 0.38)')}
                onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'rgba(218, 174, 98, 0.18)')}
              >
                <Building2 size={13} style={{ color: '#DAAE62' }} />
                <span>{activeWorkspace?.name || 'Workspace'}</span>
                <ChevronDown size={12} style={{ color: '#9E9B93' }} />
              </button>

              {/* Workspace Dropdown Flyout */}
              {workspaceMenuOpen && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 'calc(100% + 6px)',
                    width: '240px',
                    background: 'var(--surface-elevated, #18181D)',
                    border: '1px solid rgba(244, 241, 234, 0.1)',
                    borderRadius: '10px',
                    boxShadow: '0 16px 36px rgba(0, 0, 0, 0.65)',
                    padding: '6px',
                    zIndex: 100,
                    backdropFilter: 'blur(16px)',
                  }}
                >
                  <div style={{ padding: '6px 8px', fontSize: '0.6875rem', fontWeight: '700', color: '#9E9B93', textTransform: 'uppercase' }}>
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
                              background: isCurrent ? 'rgba(218, 174, 98, 0.12)' : 'transparent',
                              border: 'none',
                              borderRadius: '6px',
                              color: isCurrent ? '#F4F1EA' : '#9E9B93',
                              fontSize: '0.7875rem',
                              cursor: 'pointer',
                              textAlign: 'left',
                            }}
                            onMouseEnter={(e) => {
                              if (!isCurrent) e.currentTarget.style.background = 'rgba(244, 241, 234, 0.05)';
                            }}
                            onMouseLeave={(e) => {
                              if (!isCurrent) e.currentTarget.style.background = 'transparent';
                            }}
                          >
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {ws.name}
                            </span>
                            {isCurrent && <Check size={13} style={{ color: '#DAAE62' }} />}
                          </button>
                        );
                      })
                    ) : (
                      <div style={{ padding: '6px 8px', color: '#9E9B93', fontSize: '0.75rem' }}>
                        {activeWorkspace?.name || 'Default Workspace'}
                      </div>
                    )}
                  </div>

                  {onOpenNewWorkspaceModal && (
                    <div style={{ borderTop: '1px solid rgba(244, 241, 234, 0.06)', marginTop: '4px', paddingTop: '4px' }}>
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
                          color: '#DAAE62',
                          fontSize: '0.75rem',
                          fontWeight: '600',
                          cursor: 'pointer',
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(218, 174, 98, 0.1)')}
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
                background: 'rgba(218, 174, 98, 0.07)',
                border: '1px solid rgba(218, 174, 98, 0.22)',
                borderRadius: '6px',
                padding: '3px 8px',
                color: '#F4F1EA',
                fontWeight: '600',
                fontSize: '0.8125rem',
              }}
            >
              <Building2 size={13} style={{ color: '#DAAE62' }} />
              <span style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activeWorkspace?.name || 'My Business'}
              </span>
              <span
                style={{
                  fontSize: '0.625rem',
                  padding: '1px 5px',
                  borderRadius: '4px',
                  background: isINR ? 'rgba(218, 174, 98, 0.2)' : 'rgba(244, 241, 234, 0.1)',
                  color: isINR ? '#ECC986' : '#F4F1EA',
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

          <span style={{ color: 'rgba(255, 255, 255, 0.2)' }}>/</span>
          <span style={{ color: '#94A3B8', fontWeight: '500' }}>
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
            color: socketConnected ? 'var(--vy-status-live, #22C58B)' : 'var(--vy-status-warn, #F59E0B)',
            fontWeight: '600',
          }}
        >
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: socketConnected ? 'var(--vy-status-live, #22C58B)' : 'var(--vy-status-warn, #F59E0B)',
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
          background: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '8px',
          padding: '0 10px',
          cursor: 'pointer',
          color: '#64748B',
          fontSize: '0.7875rem',
          transition: 'all 0.15s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
          e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.14)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
          e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
        }}
      >
        <Search size={14} style={{ color: '#64748B' }} />
        <span style={{ flex: 1, color: '#64748B' }}>Search or command...</span>
        <kbd
          style={{
            fontSize: '0.65rem',
            padding: '2px 5px',
            borderRadius: '4px',
            background: 'rgba(255, 255, 255, 0.08)',
            color: '#94A3B8',
            fontFamily: 'var(--font-mono, monospace)',
          }}
        >
          ⌘K
        </kbd>
      </div>

      {/* Right: Sanjaya Quick Action, Autonomy Badge, Currency Toggle, Compute Wallet, Profile */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        {/* ⚡ Ask Sanjaya Co-Founder Quick Launcher */}
        <button
          onClick={onOpenSanjayaVoiceModal}
          title="Launch Sanjaya AI Co-Founder (Voice & Intelligence Dock)"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: 'linear-gradient(135deg, rgba(218, 174, 98, 0.15) 0%, rgba(218, 174, 98, 0.15) 100%)',
            border: '1px solid rgba(218, 174, 98, 0.35)',
            color: 'var(--vy-accent-gold-hi, #ECC986)',
            borderRadius: '6px',
            padding: '4px 10px',
            fontSize: '0.75rem',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'rgba(218, 174, 98, 0.6)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(218, 174, 98, 0.25) 0%, rgba(218, 174, 98, 0.22) 100%)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'rgba(218, 174, 98, 0.35)';
            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(218, 174, 98, 0.15) 0%, rgba(218, 174, 98, 0.15) 100%)';
          }}
        >
          <Zap size={13} style={{ color: '#ECC986' }} />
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
            background: 'rgba(218, 174, 98, 0.08)',
            border: '1px solid rgba(218, 174, 98, 0.22)',
            fontSize: '0.72rem',
            fontWeight: '700',
            color: '#ECC986',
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
              background: 'var(--vy-gradient-brand, linear-gradient(135deg, #DAAE62 0%, #B88E3E 100%))',
              color: '#09090B',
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
                background: 'linear-gradient(135deg, #DAAE62 0%, #ECC986 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.72rem',
                fontWeight: '800',
                color: '#FFFFFF',
                boxShadow: '0 0 10px rgba(218, 174, 98, 0.3)',
              }}
            >
              {currentUser?.name ? currentUser.name[0].toUpperCase() : 'U'}
            </div>
            <ChevronDown size={12} style={{ color: '#64748B' }} />
          </button>

          {profileOpen && (
            <div
              style={{
                position: 'absolute',
                right: 0,
                top: 'calc(100% + 8px)',
                width: '230px',
                background: 'var(--surface-elevated, #141A26)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                boxShadow: '0 20px 40px rgba(0, 0, 0, 0.7)',
                borderRadius: '10px',
                padding: '6px',
                zIndex: 100,
                backdropFilter: 'blur(20px)',
              }}
            >
              <div style={{ padding: '8px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
                <div style={{ fontSize: '0.8125rem', fontWeight: '700', color: '#FFFFFF' }}>
                  {currentUser?.name || 'Founder'}
                </div>
                <div style={{ fontSize: '0.7rem', color: '#64748B' }}>
                  {currentUser?.email || 'client@vyuhox.ai'}
                </div>
                <div
                  style={{
                    display: 'inline-block',
                    marginTop: '4px',
                    fontSize: '0.625rem',
                    fontWeight: '700',
                    color: '#ECC986',
                    background: 'rgba(218, 174, 98, 0.12)',
                    padding: '1px 6px',
                    borderRadius: '4px',
                  }}
                >
                  {rolePersona === 'superadmin' ? 'Super Admin' : 'Workspace Member'}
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
                      color: '#94A3B8',
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.05)')}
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
                      color: '#94A3B8',
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.05)')}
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
