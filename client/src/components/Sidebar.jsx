import React, { useState, useEffect } from 'react';
import { formatWalletCurrency } from '../utils/safeFormat';
import VyuhaBrandMark from './ui/VyuhaBrandMark';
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
        className={`vyuhox-sidebar${mobileOpen ? ' mobile-open' : ''}`}
        style={{
          width: sidebarWidth,
          minWidth: sidebarWidth,
          height: '100vh',
          background: 'var(--vy-bg-surface)',
          borderRight: '1px solid var(--vy-border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 50,
          transition: 'width 0.22s cubic-bezier(0.16, 1, 0.3, 1), transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
          fontFamily: 'var(--font-sans, Inter, sans-serif)',
          userSelect: 'none',
          boxShadow: 'var(--vy-shadow-sm)',
        }}
      >
        {/* Brand & Workspace Header */}
        <div
          style={{
            height: '56px',
            padding: collapsed ? '0 12px' : '0 16px',
            borderBottom: '1px solid var(--vy-border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <VyuhaBrandMark size={32} onClick={onViewLanding} title="VYUHOX Autonomous Revenue OS" />

            {!collapsed && (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    style={{
                      fontSize: '0.925rem',
                      fontWeight: '800',
                      letterSpacing: '-0.02em',
                      color: 'var(--vy-text-primary)',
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
                      background: 'var(--vy-accent-soft)',
                      color: 'var(--vy-accent-hi)',
                      border: '1px solid var(--vy-border-accent)',
                    }}
                  >
                    GTM 1.0
                  </span>
                </div>
                <div style={{ fontSize: '0.6875rem', color: 'var(--vy-text-tertiary)', fontWeight: '500' }}>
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
                color: 'var(--vy-text-tertiary)',
                cursor: 'pointer',
                padding: '4px',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.15s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--vy-text-primary)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--vy-text-tertiary)')}
            >
              <PanelLeftClose size={16} />
            </button>
          )}
        </div>

        {/* Collapsed Expand Quick Button */}
        {collapsed && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0', borderBottom: '1px solid var(--vy-bg-subtle)' }}>
            <button
              onClick={handleToggleCollapse}
              title="Expand Sidebar"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--vy-text-tertiary)',
                cursor: 'pointer',
                padding: '6px',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.15s',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--vy-text-primary)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--vy-text-tertiary)')}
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
                color: 'var(--vy-accent-primary)',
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
                  if (onCloseMobile) {
                    onCloseMobile();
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
                  background: isActive ? 'var(--vy-accent-soft)' : 'transparent',
                  color: isActive ? 'var(--vy-text-primary)' : 'var(--vy-text-secondary)',
                  position: 'relative',
                  cursor: 'pointer',
                  fontSize: '0.8125rem',
                  fontWeight: isActive ? '700' : '500',
                  transition: 'all 0.15s ease',
                  boxShadow: isActive ? 'inset 0 1px 0 0 var(--vy-border-accent)' : 'none',
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.background = 'var(--vy-bg-subtle)';
                    e.currentTarget.style.color = 'var(--vy-text-primary)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = 'var(--vy-text-secondary)';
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
                      background: 'var(--vy-accent-primary)',
                      boxShadow: '0 0 8px var(--vy-accent-primary)',
                    }}
                  />
                )}

                <Icon
                  size={18}
                  color={isActive ? 'var(--vy-accent-primary)' : 'var(--vy-text-secondary)'}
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
                      background: 'var(--vy-accent-soft)',
                      color: 'var(--vy-accent-hi)',
                      border: '1px solid var(--vy-border-accent)',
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
              border: '1px solid var(--vy-border-accent)',
              background: 'var(--vy-accent-soft)',
              color: 'var(--vy-text-primary)',
              position: 'relative',
              cursor: 'pointer',
              fontSize: '0.8125rem',
              fontWeight: '700',
              marginTop: '8px',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'var(--vy-accent-soft)';
              e.currentTarget.style.borderColor = 'var(--vy-border-accent)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'var(--vy-accent-soft)';
              e.currentTarget.style.borderColor = 'var(--vy-border-accent)';
            }}
          >
            <Bot size={18} style={{ color: 'var(--vy-accent-hi)', flexShrink: 0 }} />
            {!collapsed && (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Sanjaya Co-Founder</span>
                <span
                  style={{
                    fontSize: '0.625rem',
                    fontWeight: '800',
                    padding: '1px 5px',
                    borderRadius: '4px',
                    background: 'var(--vy-accent-soft)',
                    color: 'var(--vy-accent-hi)',
                    border: '1px solid var(--vy-border-accent)',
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
            borderTop: '1px solid var(--vy-border-subtle)',
            background: 'var(--vy-bg-subtle)',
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
                background: 'var(--surface-elevated)',
                border: '1px solid var(--vy-border-subtle)',
                boxShadow: 'var(--specular-top-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ fontSize: '0.625rem', color: 'var(--vy-text-tertiary)', fontWeight: '700', textTransform: 'uppercase' }}>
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
                  background: 'var(--vy-cta-gradient)',
                  color: 'var(--vy-on-accent)',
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
                  background: 'var(--vy-cta-gradient)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.72rem',
                  fontWeight: '800',
                  color: 'var(--vy-text-primary)',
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
                    color: 'var(--vy-text-primary)',
                    whiteSpace: 'nowrap',
                    textOverflow: 'ellipsis',
                    overflow: 'hidden',
                  }}
                >
                  {currentUser?.name || activeWorkspace?.name || 'Founder'}
                </div>
                <div style={{ fontSize: '0.65rem', color: 'var(--vy-text-tertiary)' }}>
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
