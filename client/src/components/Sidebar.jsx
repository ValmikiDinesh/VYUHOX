import React, { useState, useEffect } from 'react';
import { formatWalletCurrency } from '../utils/safeFormat';
import {
  LayoutDashboard,
  Users,
  MessageSquare,
  Mic,
  Video,
  TrendingUp,
  Calendar,
  Bot,
  Settings,
  Shield,
  Sparkles,
  Cpu,
  Globe,
  Link2,
  ShieldCheck,
  CreditCard,
  PanelLeftClose,
  PanelLeftOpen,
  Layers,
  Zap,
} from 'lucide-react';

export default function Sidebar({
  workspaces = [],
  activeWorkspace,
  onSelectWorkspace,
  onOpenNewWorkspaceModal,
  operatingMode,
  onToggleOperatingMode,
  activeTab = 'dashboard',
  setActiveTab,
  wallet,
  onOpenAddFundsModal,
  rolePersona = 'superadmin',
  currency = 'USD',
  exchangeRate = null,
  onViewLanding,
  currentUser,
  onOpenSanjayaVoiceModal,
  mobileOpen = false,
  onCloseMobile,
}) {
  // Persist collapsed state across reloads
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('vyuhox_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vyuhox_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  const isSuperadmin = rolePersona === 'superadmin' || currentUser?.role === 'superadmin';

  // WP-08B: 7 Sovereign Executive Hubs Consolidating Navigation (ZERO Features Deleted)
  const sovereignHubs = [
    {
      id: 'command',
      targetTab: 'dashboard',
      label: 'Command HQ',
      icon: LayoutDashboard,
      activeTabs: ['command', 'dashboard', 'sanjaya', 'ai-company', 'ai-software-org', 'agent-store'],
    },
    {
      id: 'pipeline',
      targetTab: 'leads',
      label: 'Pipeline & CRM',
      icon: Users,
      activeTabs: ['pipeline', 'leads', 'inbox', 'voice'],
    },
    {
      id: 'revenue',
      targetTab: 'playbooks',
      label: 'Revenue Playbooks',
      icon: Zap,
      badge:
        activeWorkspace?.subscription?.status === 'active' ||
        (activeWorkspace?.operatingMode === 'AI_COMPANY' &&
          activeWorkspace?.subscription?.planTier &&
          activeWorkspace?.subscription?.planTier !== 'NONE')
          ? '6 Live'
          : null,
      activeTabs: ['revenue', 'playbooks', 'calendar', 'reviews'],
    },
    {
      id: 'creative',
      targetTab: 'social',
      label: 'Creative Studio',
      icon: Video,
      activeTabs: ['creative', 'social'],
    },
    {
      id: 'ads',
      targetTab: 'ads',
      label: 'Paid Growth',
      icon: TrendingUp,
      badge: '4 Platforms',
      activeTabs: ['ads', 'growth'],
    },
    {
      id: 'seo-aeo',
      targetTab: 'seo-aeo',
      label: 'Organic SEO & AEO',
      icon: Sparkles,
      activeTabs: ['seo-aeo', 'seo'],
    },
    {
      id: 'settings',
      targetTab: 'settings',
      label: 'Settings & Governance',
      icon: Settings,
      activeTabs: ['settings', 'wallet', 'brand_kit', 'brand-kit', 'strategy', 'onboarding', 'integrations', 'carriers', 'compliance', 'deliverability'],
    },
  ];

  const brandName = 'VYUHOX';
  const isWorkspaceINR = activeWorkspace?.billingRegion === 'IN' || activeWorkspace?.currency === 'INR';
  const formattedBalance = formatWalletCurrency(wallet?.balanceUSD ?? 0, {
    isINR: isWorkspaceINR,
    exchangeRate,
  });

  const sidebarWidth = collapsed ? '64px' : '240px';

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(4, 6, 10, 0.75)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            zIndex: 49,
          }}
        />
      )}

      <aside
        className="vyuhox-sidebar"
        style={{
          width: sidebarWidth,
          minWidth: sidebarWidth,
          height: '100vh',
          background: 'var(--surface-base, #0D1119)',
          borderRight: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 50,
          transition: 'width 0.22s cubic-bezier(0.16, 1, 0.3, 1), transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
          fontFamily: 'var(--font-sans, Inter, sans-serif)',
          userSelect: 'none',
          boxShadow: '4px 0 24px rgba(0, 0, 0, 0.4)',
        }}
      >
        {/* Brand & Workspace Header */}
        <div
          style={{
            height: '56px',
            padding: collapsed ? '0 12px' : '0 16px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'space-between',
            background: 'rgba(255, 255, 255, 0.01)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              onClick={onViewLanding}
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #ECC986 0%, #DAAE62 60%, #9A7230 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 0 14px rgba(218, 174, 98, 0.4)',
                color: '#09090B',
                flexShrink: 0,
                cursor: onViewLanding ? 'pointer' : 'default',
              }}
              title="VYUHOX Executive Platform"
            >
              <Cpu size={18} />
            </div>

            {!collapsed && (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    style={{
                      fontSize: '0.925rem',
                      fontWeight: '800',
                      letterSpacing: '-0.02em',
                      color: '#FFFFFF',
                      fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)',
                    }}
                  >
                    {brandName}
                  </span>
                  <span
                    style={{
                      fontSize: '0.625rem',
                      fontWeight: '700',
                      padding: '1px 5px',
                      borderRadius: '4px',
                      background: 'rgba(218, 174, 98, 0.12)',
                      color: '#ECC986',
                      border: '1px solid rgba(218, 174, 98, 0.25)',
                    }}
                  >
                    GTM 1.0
                  </span>
                </div>
                <div style={{ fontSize: '0.6875rem', color: '#64748B', fontWeight: '500' }}>
                  Executive Workspace
                </div>
              </div>
            )}
          </div>

          {/* Desktop Collapse / Expand Toggle */}
          {!collapsed && (
            <button
              onClick={handleToggleCollapse}
              title="Collapse Sidebar"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#64748B',
                cursor: 'pointer',
                padding: '4px',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.15s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#FFFFFF')}
              onMouseLeave={(e) => (e.currentTarget.style.color = '#64748B')}
            >
              <PanelLeftClose size={16} />
            </button>
          )}
        </div>

        {/* Collapsed Expand Quick Button */}
        {collapsed && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0', borderBottom: '1px solid rgba(255, 255, 255, 0.04)' }}>
            <button
              onClick={handleToggleCollapse}
              title="Expand Sidebar"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#64748B',
                cursor: 'pointer',
                padding: '6px',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.15s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#FFFFFF')}
              onMouseLeave={(e) => (e.currentTarget.style.color = '#64748B')}
            >
              <PanelLeftOpen size={16} />
            </button>
          </div>
        )}

        {/* Navigation: 7 Calm Sovereign Executive Hubs */}
        <nav
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: collapsed ? '12px 6px' : '16px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          {!collapsed && (
            <div
              style={{
                fontSize: '0.625rem',
                fontWeight: '800',
                color: '#DAAE62',
                letterSpacing: '0.08em',
                padding: '0 8px 6px',
                textTransform: 'uppercase',
                fontFamily: 'var(--font-sans, Inter, sans-serif)',
              }}
            >
              SOVEREIGN HUBS
            </div>
          )}

          {sovereignHubs.map((hub) => {
            const Icon = hub.icon;
            const isActive = hub.activeTabs.includes(activeTab);

            return (
              <button
                key={hub.id}
                onClick={() => {
                  if (setActiveTab) {
                    setActiveTab(hub.targetTab);
                  }
                }}
                title={collapsed ? hub.label : undefined}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: collapsed ? '10px 0' : '9px 12px',
                  justifyContent: collapsed ? 'center' : 'flex-start',
                  borderRadius: '9px',
                  border: 'none',
                  background: isActive ? 'rgba(218, 174, 98, 0.14)' : 'transparent',
                  color: isActive ? '#FFFFFF' : '#94A3B8',
                  position: 'relative',
                  cursor: 'pointer',
                  fontSize: '0.8125rem',
                  fontWeight: isActive ? '700' : '500',
                  transition: 'all 0.15s ease',
                  boxShadow: isActive ? 'inset 0 1px 0 0 rgba(236, 201, 134, 0.25)' : 'none',
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)';
                    e.currentTarget.style.color = '#FFFFFF';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = '#94A3B8';
                  }
                }}
              >
                {/* Active Indicator Bar */}
                {isActive && (
                  <span
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: '6px',
                      bottom: '6px',
                      width: '3px',
                      borderRadius: '0 3px 3px 0',
                      background: '#DAAE62',
                      boxShadow: '0 0 8px #DAAE62',
                    }}
                  />
                )}

                <Icon
                  size={18}
                  color={isActive ? '#DAAE62' : '#94A3B8'}
                  style={{ flexShrink: 0 }}
                />

                {!collapsed && (
                  <span style={{ flex: 1, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {hub.label}
                  </span>
                )}

                {!collapsed && hub.badge && (
                  <span
                    style={{
                      fontSize: '0.625rem',
                      fontWeight: '800',
                      padding: '1px 6px',
                      borderRadius: '4px',
                      background: 'rgba(218, 174, 98, 0.16)',
                      color: '#ECC986',
                      border: '1px solid rgba(218, 174, 98, 0.3)',
                    }}
                  >
                    {hub.badge}
                  </span>
                )}
              </button>
            );
          })}

          {/* Sanjaya AI Co-Founder Action Button */}
          <button
            onClick={() => {
              if (onOpenSanjayaVoiceModal) onOpenSanjayaVoiceModal();
              else if (setActiveTab) setActiveTab('dashboard');
            }}
            title={collapsed ? 'Sanjaya Co-Founder' : undefined}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: collapsed ? '10px 0' : '9px 12px',
              justifyContent: collapsed ? 'center' : 'flex-start',
              borderRadius: '9px',
              border: '1px solid rgba(218, 174, 98, 0.28)',
              background: 'rgba(218, 174, 98, 0.08)',
              color: '#F4F1EA',
              position: 'relative',
              cursor: 'pointer',
              fontSize: '0.8125rem',
              fontWeight: '700',
              marginTop: '8px',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(218, 174, 98, 0.16)';
              e.currentTarget.style.borderColor = 'rgba(218, 174, 98, 0.45)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(218, 174, 98, 0.08)';
              e.currentTarget.style.borderColor = 'rgba(218, 174, 98, 0.28)';
            }}
          >
            <Bot size={18} style={{ color: '#ECC986', flexShrink: 0 }} />
            {!collapsed && (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Sanjaya Co-Founder</span>
                <span
                  style={{
                    fontSize: '0.625rem',
                    fontWeight: '800',
                    padding: '1px 5px',
                    borderRadius: '4px',
                    background: 'rgba(218, 174, 98, 0.2)',
                    color: '#ECC986',
                    border: '1px solid rgba(218, 174, 98, 0.35)',
                  }}
                >
                  AI Lead
                </span>
              </div>
            )}
          </button>
        </nav>

        {/* Bottom Footer: Pre-paid Compute Wallet & User Identity */}
        <div
          style={{
            padding: collapsed ? '12px 6px' : '14px 10px',
            borderTop: '1px solid rgba(255, 255, 255, 0.06)',
            background: 'rgba(4, 6, 10, 0.6)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          {/* Wallet Mini Card */}
          {!collapsed ? (
            <div
              style={{
                padding: '9px 12px',
                borderRadius: '8px',
                background: 'var(--surface-elevated, #141A26)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                boxShadow: 'var(--specular-top-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ fontSize: '0.625rem', color: '#64748B', fontWeight: '700', textTransform: 'uppercase' }}>
                  Pre-paid Compute
                </div>
                <div
                  className="tabular-nums"
                  style={{
                    fontSize: '0.875rem',
                    fontWeight: '700',
                    color: '#10B981',
                    fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formattedBalance}
                </div>
              </div>
              <button
                onClick={onOpenAddFundsModal}
                className="btn-primary"
                style={{
                  padding: '3px 8px',
                  fontSize: '0.72rem',
                  borderRadius: '5px',
                  background: 'linear-gradient(135deg, #ECC986 0%, #DAAE62 60%, #B88B3E 100%)',
                  color: '#09090B',
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: '700',
                }}
              >
                + Add
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAddFundsModal}
              title={`Compute Balance: ${formattedBalance}`}
              style={{
                width: '100%',
                height: '36px',
                borderRadius: '8px',
                background: 'rgba(16, 185, 129, 0.08)',
                border: '1px solid rgba(16, 185, 129, 0.22)',
                color: '#10B981',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <CreditCard size={16} />
            </button>
          )}

          {/* User Identity Info */}
          {!collapsed && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '9px', padding: '2px 4px' }}>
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
                  flexShrink: 0,
                }}
              >
                {currentUser?.name ? currentUser.name[0].toUpperCase() : 'F'}
              </div>
              <div style={{ overflow: 'hidden' }}>
                <div
                  style={{
                    fontSize: '0.7875rem',
                    fontWeight: '600',
                    color: '#F8FAFC',
                    whiteSpace: 'nowrap',
                    textOverflow: 'ellipsis',
                    overflow: 'hidden',
                  }}
                >
                  {currentUser?.name || activeWorkspace?.name || 'Founder'}
                </div>
                <div style={{ fontSize: '0.65rem', color: '#64748B' }}>
                  {activeWorkspace?.industry || 'Enterprise'}
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
