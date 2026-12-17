import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Zap,
  Users,
  PhoneCall,
  MessageSquare,
  Sparkles,
  TrendingUp,
  CreditCard,
  ExternalLink,
  Bot,
  Globe,
  Settings,
  ArrowRight,
  Video,
  Calendar,
  Sun,
  Moon,
  FileText,
  Image,
} from 'lucide-react';
import { api } from '../services/api';
import { applyTheme } from '../theme/themeEngine';

const ENTITY_ICONS = {
  LEAD: Users,
  CAMPAIGN: TrendingUp,
  QUOTE: FileText,
  POST: Video,
  ASSET: Image,
};

export default function UniversalCommandPalette({
  isOpen,
  onClose,
  onNavigateTab,
  onOpenSanjaya,
  onOpenAddFunds,
  onOpenNewLead,
  activeWorkspace,
  onViewLanding,
  onThemeChange,
}) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [liveResults, setLiveResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef(null);

  const switchAndPersistTheme = (themeId) => {
    const applied = applyTheme(themeId, { persist: true });
    if (onThemeChange) onThemeChange(applied);
    if (activeWorkspace?._id) {
      api.updateWorkspacePreferences(activeWorkspace._id, { theme: applied }).catch(() => {});
    }
    onClose();
  };

  const allActions = [
    {
      id: 'sanjaya',
      title: 'Talk with SANJAYA (सञ्जय) AI Co-Founder',
      category: 'AI Co-Founder',
      icon: Sparkles,
      color: 'var(--vy-accent-primary)',
      action: () => {
        onClose();
        if (onOpenSanjaya) onOpenSanjaya();
      },
    },
    {
      id: 'dashboard',
      title: 'Command HQ — Executive Overview',
      category: 'Navigation',
      icon: Globe,
      color: 'var(--vy-accent-primary)',
      action: () => {
        onClose();
        if (onNavigateTab) onNavigateTab('dashboard');
      },
    },
    {
      id: 'leads',
      title: 'Pipeline & CRM — Waterfall Lead Finder',
      category: 'Prospecting',
      icon: Users,
      color: 'var(--vy-accent-primary)',
      action: () => {
        onClose();
        if (onNavigateTab) onNavigateTab('leads');
      },
    },
    {
      id: 'inbox',
      title: 'Unified 7-Channel Omnichannel Inbox',
      category: 'Communications',
      icon: MessageSquare,
      color: 'var(--vy-status-live)',
      action: () => {
        onClose();
        if (onNavigateTab) onNavigateTab('inbox');
      },
    },
    {
      id: 'voice',
      title: 'Maya Voice AI Calling Studio',
      category: 'Speed-to-Lead',
      icon: PhoneCall,
      color: 'var(--vy-accent-copper)',
      action: () => {
        onClose();
        if (onNavigateTab) onNavigateTab('voice');
      },
    },
    {
      id: 'playbooks',
      title: 'Revenue Playbooks & Regional Quotes',
      category: 'Revenue Automation',
      icon: Zap,
      color: 'var(--vy-accent-primary)',
      action: () => {
        onClose();
        if (onNavigateTab) onNavigateTab('playbooks');
      },
    },
    {
      id: 'calendar',
      title: 'Calendar & Client Bookings',
      category: 'Revenue Automation',
      icon: Calendar,
      color: 'var(--vy-accent-primary)',
      action: () => {
        onClose();
        if (onNavigateTab) onNavigateTab('calendar');
      },
    },
    {
      id: 'social',
      title: 'Creative Studio — Layered Canvas & Motion Reels',
      category: 'Creative',
      icon: Video,
      color: 'var(--vy-accent-primary)',
      action: () => {
        onClose();
        if (onNavigateTab) onNavigateTab('social');
      },
    },
    {
      id: 'ads',
      title: 'Paid Growth — Meta, Google, LinkedIn & Snapchat',
      category: 'Paid Growth',
      icon: TrendingUp,
      color: 'var(--vy-status-warn)',
      action: () => {
        onClose();
        if (onNavigateTab) onNavigateTab('ads');
      },
    },
    {
      id: 'seo-aeo',
      title: 'Organic SEO & AEO — Live Crawl, JSON-LD & /llms.txt',
      category: 'Organic Visibility',
      icon: Search,
      color: 'var(--vy-accent-primary)',
      action: () => {
        onClose();
        if (onNavigateTab) onNavigateTab('seo-aeo');
      },
    },
    {
      id: 'ai-company',
      title: 'AI Company Boardroom & Digital HQ',
      category: 'Autonomous Workforce',
      icon: Bot,
      color: 'var(--vy-accent-primary)',
      action: () => {
        onClose();
        if (onNavigateTab) onNavigateTab('ai-company');
      },
    },
    {
      id: 'wallet',
      title: 'Deposit Funds to Prepaid Compute Wallet',
      category: 'FinOps & Billing',
      icon: CreditCard,
      color: 'var(--vy-status-live)',
      action: () => {
        onClose();
        if (onOpenAddFunds) onOpenAddFunds();
      },
    },
    {
      id: 'new-lead',
      title: 'Add New Custom Lead Manually',
      category: 'CRM',
      icon: Users,
      color: 'var(--vy-accent-primary)',
      action: () => {
        onClose();
        if (onOpenNewLead) onOpenNewLead();
      },
    },
    {
      id: 'theme-jade',
      title: 'Switch Theme: Midnight Titanium & Kinetic Jade',
      category: 'Appearance',
      icon: Moon,
      color: 'var(--vy-accent-primary)',
      action: () => switchAndPersistTheme('jade-titanium'),
    },
    {
      id: 'theme-daylight',
      title: 'Switch Theme: Architectural Ivory Daylight',
      category: 'Appearance',
      icon: Sun,
      color: 'var(--vy-accent-copper)',
      action: () => switchAndPersistTheme('ivory-daylight'),
    },
    {
      id: 'theme-carbon',
      title: 'Switch Theme: Heritage Sovereign Carbon & Gold',
      category: 'Appearance',
      icon: Sparkles,
      color: 'var(--vy-accent-copper)',
      action: () => switchAndPersistTheme('sovereign-carbon'),
    },
    {
      id: 'settings',
      title: 'Settings, Brand Kit, Carriers & DPDP/DNC Compliance',
      category: 'Governance',
      icon: Settings,
      color: 'var(--vy-text-secondary)',
      action: () => {
        onClose();
        if (onNavigateTab) onNavigateTab('settings');
      },
    },
    {
      id: 'public-site',
      title: 'View Public Marketing Website',
      category: 'Navigation',
      icon: ExternalLink,
      color: 'var(--vy-text-secondary)',
      action: () => {
        onClose();
        if (onViewLanding) onViewLanding();
      },
    },
  ];

  // Debounced live tenant-scoped MongoDB entity search
  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2 || !activeWorkspace?._id) {
      setLiveResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.searchWorkspace(activeWorkspace._id, trimmed);
        if (!cancelled && res?.success && Array.isArray(res.results)) {
          setLiveResults(res.results);
        }
      } catch {
        if (!cancelled) setLiveResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, isOpen, activeWorkspace?._id]);

  const mappedEntityItems = liveResults.map((item) => ({
    id: item.id,
    title: item.title,
    category: `${item.category}${item.subtitle ? ` • ${item.subtitle}` : ''}`,
    badge: item.badge,
    icon: ENTITY_ICONS[item.type] || Search,
    color: 'var(--vy-accent-primary)',
    action: () => {
      onClose();
      if (onNavigateTab && item.targetTab) onNavigateTab(item.targetTab);
    },
  }));

  const filteredStaticActions = allActions.filter(
    (item) =>
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      item.category.toLowerCase().includes(query.toLowerCase())
  );

  const combinedItems = [...mappedEntityItems, ...filteredStaticActions];

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setLiveResults([]);
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, liveResults.length]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % Math.max(1, combinedItems.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + combinedItems.length) % Math.max(1, combinedItems.length));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (combinedItems[selectedIndex]) {
          combinedItems[selectedIndex].action();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedIndex, combinedItems]);

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        background: 'rgba(4, 8, 11, 0.62)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '11vh',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="omnibar-active"
        style={{
          width: '660px',
          maxWidth: '92vw',
          background: 'var(--vy-bg-surface)',
          border: '1px solid var(--vy-border-strong)',
          borderRadius: '16px',
          boxShadow: 'var(--vy-shadow-lg)',
          overflow: 'hidden',
          fontFamily: 'var(--font-sans, Inter, system-ui, sans-serif)',
        }}
      >
        {/* Search Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '14px 18px',
            borderBottom: '1px solid var(--vy-border-subtle)',
          }}
        >
          <Search size={18} style={{ color: 'var(--vy-accent-primary)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search leads, campaigns, quotes, assets, or jump to any hub..."
            style={{
              flex: 1,
              background: 'transparent !important',
              border: 'none !important',
              boxShadow: 'none !important',
              outline: 'none',
              color: 'var(--vy-text-primary)',
              fontSize: '0.95rem',
              fontWeight: '500',
              padding: '4px 0',
            }}
          />
          {searching && (
            <span style={{ fontSize: '0.72rem', color: 'var(--vy-accent-primary)', fontFamily: 'var(--font-mono)' }}>
              Searching...
            </span>
          )}
          <kbd
            style={{
              padding: '2px 7px',
              borderRadius: '6px',
              background: 'var(--vy-bg-subtle)',
              border: '1px solid var(--vy-border-subtle)',
              color: 'var(--vy-text-secondary)',
              fontSize: '0.7rem',
              fontFamily: 'var(--font-mono, monospace)',
            }}
          >
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div
          style={{
            maxHeight: '400px',
            overflowY: 'auto',
            padding: '8px',
          }}
        >
          {combinedItems.length === 0 ? (
            <div style={{ padding: '30px', textAlign: 'center', color: 'var(--vy-text-tertiary)', fontSize: '0.85rem' }}>
              No results matching "{query}"
            </div>
          ) : (
            combinedItems.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={item.action}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    background: isSelected ? 'var(--vy-accent-soft)' : 'transparent',
                    border: isSelected ? '1px solid var(--vy-border-accent)' : '1px solid transparent',
                    cursor: 'pointer',
                    transition: 'all 0.1s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        background: 'var(--vy-bg-subtle)',
                        border: '1px solid var(--vy-border-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: item.color,
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={16} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '0.84rem',
                          fontWeight: '600',
                          color: 'var(--vy-text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.title}
                      </div>
                      <div
                        style={{
                          fontSize: '0.71rem',
                          color: 'var(--vy-text-secondary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.category}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    {item.badge && (
                      <span
                        style={{
                          padding: '1px 7px',
                          borderRadius: '9999px',
                          fontSize: '0.66rem',
                          fontFamily: 'var(--font-mono, monospace)',
                          background: 'var(--vy-bg-subtle)',
                          border: '1px solid var(--vy-border-subtle)',
                          color: 'var(--vy-text-secondary)',
                        }}
                      >
                        {item.badge}
                      </span>
                    )}
                    {isSelected && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--vy-accent-primary)', fontSize: '0.73rem', fontWeight: 600 }}>
                        <span>Open</span>
                        <ArrowRight size={13} />
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 18px',
            borderTop: '1px solid var(--vy-border-subtle)',
            background: 'var(--vy-bg-subtle)',
            fontSize: '0.72rem',
            color: 'var(--vy-text-tertiary)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <span><strong style={{ color: 'var(--vy-text-secondary)' }}>↑↓</strong> navigate</span>
            <span><strong style={{ color: 'var(--vy-text-secondary)' }}>↵</strong> open</span>
            <span><strong style={{ color: 'var(--vy-text-secondary)' }}>esc</strong> close</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--vy-accent-primary)', fontWeight: 600 }}>
            <Zap size={11} />
            <span>VYUHOX Live Workspace Omnibar</span>
          </div>
        </div>
      </div>
    </div>
  );
}
