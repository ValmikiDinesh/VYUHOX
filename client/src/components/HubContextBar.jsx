import React from 'react';
import {
  LayoutDashboard,
  Globe,
  Bot,
  Cpu,
  Layers,
  Sparkles,
  Users,
  MessageSquare,
  PhoneCall,
  Zap,
  Calendar,
  Star,
  Video,
  TrendingUp,
  Search,
  CreditCard,
  Palette,
  Compass,
  Link2,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { renderSafeIcon } from './ui/renderSafeIcon';

const HUB_DEFINITIONS = {
  command: {
    hubLabel: 'Command HQ',
    items: [
      { id: 'dashboard', label: 'Executive Overview', icon: LayoutDashboard },
      { id: 'strategy', label: 'Strategy & Brain', icon: Globe },
      { id: 'ai-company', label: 'AI Company HQ', icon: Bot },
      { id: 'agent-store', label: 'Agent Workforce', icon: Layers },
      { id: 'ai-software-org', label: 'Software Org', icon: Cpu },
      { id: 'sanjaya', label: 'Sanjaya Voice OS', icon: Sparkles, isModalAction: true },
    ],
  },
  pipeline: {
    hubLabel: 'Pipeline & CRM',
    items: [
      { id: 'leads', label: 'Lead Finder & CRM', icon: Users, counterKey: 'totalLeads' },
      { id: 'inbox', label: 'Unified 7-Channel Inbox', icon: MessageSquare, counterKey: 'openConversations', alertKey: 'unreadConversations' },
      { id: 'voice', label: 'Maya Voice Studio', icon: PhoneCall, counterKey: 'voiceCallsCount' },
    ],
  },
  revenue: {
    hubLabel: 'Revenue Playbooks',
    items: [
      { id: 'playbooks', label: '6 Playbooks & Quotes', icon: Zap, counterKey: 'quotesCount' },
      { id: 'calendar', label: 'Calendar & Bookings', icon: Calendar, counterKey: 'upcomingBookings' },
      { id: 'reviews', label: 'Verified Reviews', icon: Star, counterKey: 'reviewsCount' },
    ],
  },
  creative: {
    hubLabel: 'Creative Studio',
    items: [
      { id: 'social', label: 'Visual Calendar, Canvas & Motion Reels', icon: Video, counterKey: 'assetsCount' },
    ],
    handoff: { label: 'Deploy in Paid Growth', targetTab: 'ads' },
  },
  ads: {
    hubLabel: 'Paid Growth',
    items: [
      { id: 'ads', label: '4-Platform Campaign Studio (Meta • Google • LinkedIn • Snapchat)', icon: TrendingUp, counterKey: 'activeCampaignsCount' },
    ],
    handoff: { label: 'Open Creative Studio', targetTab: 'social' },
  },
  'seo-aeo': {
    hubLabel: 'Organic SEO & AEO',
    items: [
      { id: 'seo-aeo', label: 'Live Technical Crawl, Schema.org JSON-LD & /llms.txt', icon: Search, counterKey: 'seoAuditsCount' },
    ],
    handoff: { label: 'View 4-Pass Strategy', targetTab: 'strategy' },
  },
  settings: {
    hubLabel: 'Settings & Governance',
    items: [
      { id: 'wallet', label: 'Wallet & Billing', icon: CreditCard },
      { id: 'brand_kit', label: 'Visual Brand Kit', icon: Palette },
      { id: 'onboarding', label: '60s Onboarding & Re-Crawl', icon: Compass },
      { id: 'integrations', label: 'Carrier Integrations', icon: Link2 },
      { id: 'compliance', label: 'DPDP, TRAI DLT & DNC', icon: ShieldCheck },
    ],
  },
};

export function resolveHubForTab(activeTab, settingsSubTab = 'wallet', playbooksSubTab = 'playbooks') {
  if (['dashboard', 'command', 'strategy', 'ai-company', 'agent-store', 'ai-software-org', 'sanjaya'].includes(activeTab)) {
    return { hubKey: 'command', activeItemId: activeTab === 'command' ? 'dashboard' : activeTab };
  }
  if (['pipeline', 'leads', 'inbox', 'voice'].includes(activeTab)) {
    return { hubKey: 'pipeline', activeItemId: activeTab === 'pipeline' ? 'leads' : activeTab };
  }
  if (['revenue', 'playbooks', 'calendar', 'reviews'].includes(activeTab)) {
    const activeItemId = activeTab === 'playbooks' && playbooksSubTab === 'reviews' ? 'reviews' : (activeTab === 'revenue' ? 'playbooks' : activeTab);
    return { hubKey: 'revenue', activeItemId };
  }
  if (['creative', 'social'].includes(activeTab)) {
    return { hubKey: 'creative', activeItemId: 'social' };
  }
  if (['ads', 'growth'].includes(activeTab)) {
    return { hubKey: 'ads', activeItemId: 'ads' };
  }
  if (['seo', 'seo-aeo'].includes(activeTab)) {
    return { hubKey: 'seo-aeo', activeItemId: 'seo-aeo' };
  }
  if (['settings', 'wallet', 'brand_kit', 'brand-kit', 'onboarding', 'onboarding-wizard', 'integrations', 'carriers', 'compliance', 'deliverability'].includes(activeTab)) {
    let activeItemId = activeTab;
    if (activeTab === 'settings') activeItemId = settingsSubTab === 'brand_kit' ? 'brand_kit' : 'wallet';
    if (activeTab === 'brand-kit') activeItemId = 'brand_kit';
    if (activeTab === 'onboarding-wizard') activeItemId = 'onboarding';
    if (activeTab === 'carriers') activeItemId = 'integrations';
    if (activeTab === 'deliverability') activeItemId = 'compliance';
    return { hubKey: 'settings', activeItemId };
  }
  return null;
}

export default function HubContextBar({
  activeTab = 'dashboard',
  settingsSubTab = 'wallet',
  playbooksSubTab = 'playbooks',
  onNavigateTab,
  onOpenSanjaya,
  pulse = null,
}) {
  const resolved = resolveHubForTab(activeTab, settingsSubTab, playbooksSubTab);
  if (!resolved) return null;

  const hubDef = HUB_DEFINITIONS[resolved.hubKey];
  if (!hubDef) return null;
  const counters = pulse?.counters || {};

  return (
      <div
        role="navigation"
        aria-label={`${hubDef.hubLabel} sub-navigation`}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: '0 24px',
          background: 'var(--vy-bg-canvas)',
          borderBottom: '1px solid var(--vy-border-subtle)',
          overflowX: 'auto',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 'max-content' }}>
          <span
            style={{
              fontSize: '0.68rem',
              fontWeight: 600,
              fontFamily: 'var(--font-mono)',
              textTransform: 'uppercase',
              letterSpacing: '0.07em',
              color: 'var(--vy-text-tertiary)',
              marginRight: '4px',
            }}
          >
            {hubDef.hubLabel}
          </span>

          {hubDef.items.map((item) => {
            const isSelected = resolved.activeItemId === item.id;
            const countVal = item.counterKey ? counters[item.counterKey] : undefined;
            const alertVal = item.alertKey ? counters[item.alertKey] : 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.isModalAction && onOpenSanjaya) {
                    onOpenSanjaya();
                  } else if (onNavigateTab) {
                    onNavigateTab(item.id);
                  }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '11px 4px',
                  borderTop: '2px solid transparent',
                  borderLeft: 'none',
                  borderRight: 'none',
                  borderBottom: isSelected ? '2px solid var(--vy-text-primary)' : '2px solid transparent',
                  borderRadius: 0,
                  background: 'transparent',
                  color: isSelected ? 'var(--vy-text-primary)' : 'var(--vy-text-secondary)',
                  fontSize: '0.8rem',
                  fontWeight: isSelected ? 600 : 400,
                  letterSpacing: '-0.01em',
                  cursor: 'pointer',
                  transition: 'color 160ms ease, border-color 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                  whiteSpace: 'nowrap',
                }}
              >
                {renderSafeIcon(item.icon, {
                  size: 13.5,
                  color: isSelected ? 'var(--vy-accent-primary)' : 'var(--vy-text-tertiary)',
                })}
                <span>{item.label}</span>

                {typeof countVal === 'number' && countVal > 0 && (
                  <span
                    className="tabular-nums"
                    style={{
                      padding: '1px 6px',
                      borderRadius: '9999px',
                      fontSize: '0.67rem',
                      fontFamily: 'var(--font-mono, monospace)',
                      background: alertVal > 0 ? 'rgba(34, 197, 139, 0.16)' : 'var(--vy-bg-subtle)',
                      color: alertVal > 0 ? 'var(--vy-status-live)' : 'var(--vy-text-secondary)',
                      border: '1px solid var(--vy-border-subtle)',
                    }}
                  >
                    {alertVal > 0 ? `${alertVal} new` : countVal}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {hubDef.handoff && onNavigateTab && (
          <button
            type="button"
            onClick={() => onNavigateTab(hubDef.handoff.targetTab)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 11px',
              borderRadius: '9999px',
              border: '1px solid var(--vy-border-subtle)',
              background: 'var(--vy-bg-surface)',
              color: 'var(--vy-text-primary)',
              fontSize: '0.73rem',
              fontWeight: 500,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              flexShrink: 0,
              transition: 'border-color 160ms ease, background 160ms ease',
            }}
          >
            <span>{hubDef.handoff.label}</span>
            <ArrowRight size={12} style={{ color: 'var(--vy-accent-primary)' }} />
          </button>
        )}
      </div>
  );
}
