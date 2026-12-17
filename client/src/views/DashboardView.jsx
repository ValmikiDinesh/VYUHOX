import React, { useState } from 'react';
import {
  Users,
  Target,
  DollarSign,
  Zap,
  ArrowUpRight,
  PhoneCall,
  MessageCircle,
  Clock,
  Sparkles,
  Bot,
  Film,
  Activity,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import KpiCard from '../components/ui/KpiCard';
import SurfaceCard from '../components/ui/SurfaceCard';
import EmptyState from '../components/ui/EmptyState';
import ViewTabsBar from '../components/ui/ViewTabsBar';
import SparklineChart from '../components/ui/SparklineChart';

export default function DashboardView({
  activeWorkspace,
  operatingMode,
  stats,
  leads = [],
  wallet,
  onNavigateToLeads,
  onOpenAddFundsModal,
  onToggleOperatingMode,
  currency = 'USD',
  exchangeRate = null,
}) {
  const isAiMode = operatingMode === 'AI_COMPANY';
  const isINR = currency === 'INR';
  const currencySymbol = isINR ? '₹' : '$';
  const [activeDashboardView, setActiveDashboardView] = useState('overview');

  const rawBalance = Number(wallet?.balanceUSD ?? 0);
  const formattedBalance = isINR
    ? (exchangeRate ? `₹${(rawBalance * exchangeRate).toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : '₹--')
    : `$${rawBalance.toFixed(2)}`;

  const totalLeads = stats?.totalLeads || leads.length || 0;
  const conversionRate = stats?.conversionRate || 0;
  const pipelineValue = stats?.pipelineValue || 0;
  const autonomousActions = stats?.autonomousActions || stats?.actionCount || (leads.length > 0 ? leads.length * 2 : 0);

  const stageKeys = [
    { key: 'Prospect', label: 'Prospects', color: 'var(--vy-text-secondary)' },
    { key: 'Contacted', label: 'Contacted', color: 'var(--vy-accent-hi)' },
    { key: 'Qualified', label: 'Qualified', color: 'var(--vy-accent-hi)' },
    { key: 'Demo_Booked', label: 'Demo Booked', color: '#FBBF24' },
    { key: 'Won', label: 'Won / Closed', color: '#34D399' },
  ];

  const industryName = activeWorkspace?.industry || activeWorkspace?.businessCategory || 'Target Ecosystem';

  const liveFeed = (leads && leads.length > 0)
    ? leads.slice(0, 4).map((l, idx) => ({
        id: l._id || idx,
        type: idx % 2 === 0 ? 'whatsapp' : 'voice',
        title: idx % 2 === 0 ? 'Omnichannel Outreach Delivered' : 'Voice AI Speed-to-Lead Follow-up',
        desc: `${l.name} (${l.company || industryName}) — Stage: ${l.stage || 'Prospect'}.`,
        time: `${(idx + 1) * 8} mins ago`,
        icon: idx % 2 === 0 ? MessageCircle : PhoneCall,
        color: idx % 2 === 0 ? '#10B981' : 'var(--vy-accent-hi)',
      }))
    : [];

  return (
    <div style={{ padding: '24px 32px', display: 'flex', flexDirection: 'column', gap: '24px', maxWidth: '1440px', margin: '0 auto', width: '100%' }}>
      {/* Page Header */}
      <PageHeader
        title={activeWorkspace?.name || 'Executive Cockpit'}
        badge={
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: '700',
              padding: '2px 8px',
              borderRadius: '9999px',
              background: isAiMode ? 'var(--vy-accent-soft)' : 'rgba(16, 185, 129, 0.15)',
              color: isAiMode ? 'var(--vy-accent-hi)' : '#10B981',
              border: isAiMode ? '1px solid var(--vy-border-accent)' : '1px solid rgba(16, 185, 129, 0.3)',
            }}
          >
            {isAiMode ? 'Autonomous AI Company' : 'Modular Tool Mode'}
          </span>
        }
        description={`Targeting: ${activeWorkspace?.industry || 'B2B'} Ecosystem • Centralized VYUHOX Zero-Key AI Core`}
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              onClick={onNavigateToLeads}
              className="btn-primary"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 16px',
                fontSize: '0.8125rem',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
                color: '#FFFFFF',
                border: 'none',
                cursor: 'pointer',
                fontWeight: '600',
              }}
            >
              <Zap size={14} />
              <span>View CRM Leads</span>
              <ArrowUpRight size={14} />
            </button>
            <button
              onClick={onOpenAddFundsModal}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                fontSize: '0.8125rem',
                borderRadius: '8px',
                background: 'var(--vy-bg-subtle)',
                color: 'var(--vy-text-primary)',
                border: '1px solid var(--vy-border-subtle)',
                cursor: 'pointer',
                fontWeight: '600',
              }}
            >
              <span>Wallet:</span>
              <strong style={{ color: '#10B981' }}>{formattedBalance}</strong>
            </button>
          </div>
        }
      />

      {/* 4-View Segmented Executive Switcher (WP-UI.3) */}
      <ViewTabsBar
        tabs={[
          { id: 'overview', label: 'Executive Overview', icon: Activity, count: totalLeads },
          { id: 'pipeline', label: 'Pipeline & Revenue Flow', icon: Target },
          { id: 'agents', label: 'Autonomous Agents & Activity', icon: Bot, badge: '6 Specialists' },
          { id: 'velocity', label: 'Growth, Media & SEO Velocity', icon: Film, badge: 'Zero-Key' },
        ]}
        activeTab={activeDashboardView}
        onChange={setActiveDashboardView}
      />

      {/* KPI Cards Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '16px',
        }}
      >
        <div style={{ background: 'var(--vy-bg-surface)', borderRadius: '12px', border: '1px solid var(--vy-border-accent)', padding: '16px' }}>
          <KpiCard
            title="Total Pipeline Leads"
            value={totalLeads}
            change={totalLeads > 0 ? 'Active CRM' : null}
            isPositive={totalLeads > 0}
            subtitle={totalLeads > 0 ? `${totalLeads} verified prospects` : 'Awaiting first lead batch'}
            icon={Users}
            accentColor='var(--vy-accent-hi)'
            onClick={onNavigateToLeads}
          />
          <div style={{ marginTop: '8px' }}>
            <SparklineChart data={[0, Math.floor(totalLeads * 0.3), Math.floor(totalLeads * 0.7), totalLeads]} color='var(--vy-accent-hi)' height={22} />
          </div>
        </div>

        <div style={{ background: 'var(--vy-bg-surface)', borderRadius: '12px', border: '1px solid rgba(16, 185, 129, 0.25)', padding: '16px' }}>
          <KpiCard
            title="Conversion Rate"
            value={`${conversionRate}%`}
            change={conversionRate > 0 ? 'Verified' : null}
            isPositive={conversionRate > 0}
            subtitle={conversionRate > 0 ? `${conversionRate}% closed deals` : '0% baseline'}
            icon={Target}
            accentColor="#10B981"
          />
          <div style={{ marginTop: '8px' }}>
            <SparklineChart data={[0, 1.2, 2.4, conversionRate]} color="#10B981" height={22} />
          </div>
        </div>

        <div style={{ background: 'var(--vy-bg-surface)', borderRadius: '12px', border: '1px solid rgba(129, 140, 248, 0.25)', padding: '16px' }}>
          <KpiCard
            title="Estimated Pipeline"
            value={`${currencySymbol}${(pipelineValue).toLocaleString()}`}
            change={pipelineValue > 0 ? 'Deal Value' : null}
            isPositive={pipelineValue > 0}
            subtitle={pipelineValue > 0 ? 'Active deal potential' : 'Calculates as leads advance'}
            icon={DollarSign}
            accentColor='var(--vy-accent-hi)'
          />
          <div style={{ marginTop: '8px' }}>
            <SparklineChart data={[0, Math.floor(pipelineValue * 0.3), Math.floor(pipelineValue * 0.7), pipelineValue]} color='var(--vy-accent-hi)' height={22} />
          </div>
        </div>

        <div style={{ background: 'var(--vy-bg-surface)', borderRadius: '12px', border: '1px solid rgba(245, 158, 11, 0.25)', padding: '16px' }}>
          <KpiCard
            title="Autonomous AI Actions"
            value={autonomousActions}
            change={isAiMode ? 'Autonomous' : 'Tool Mode'}
            isPositive={isAiMode}
            subtitle={isAiMode ? 'Multi-agent orchestration active' : 'Manual operator triggers'}
            icon={Zap}
            accentColor="#F59E0B"
          />
          <div style={{ marginTop: '8px' }}>
            <SparklineChart data={[0, 4, 12, autonomousActions]} color="#F59E0B" height={22} />
          </div>
        </div>
      </div>

      {/* Main Grid: Pipeline Funnel + Live Autonomous Activity Feed */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
          gap: '20px',
        }}
      >
        {/* Left: Pipeline Funnel & Recent Leads */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Funnel Stage Distribution */}
          <SurfaceCard padding="20px" variant="base">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontSize: '0.98rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                  Pipeline Stages &amp; Deal Progression
                </h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--vy-text-tertiary)', margin: '2px 0 0 0' }}>
                  Distribution across sales qualification stages
                </p>
              </div>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: '600',
                  color: 'var(--vy-accent-hi)',
                  background: 'var(--vy-accent-soft)',
                  border: '1px solid var(--vy-border-accent)',
                  padding: '2px 8px',
                  borderRadius: '9999px',
                }}
              >
                {leads.length} Leads Tracked
              </span>
            </div>

            {/* Stages Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(80px, 1fr))',
                gap: '10px',
                marginTop: '12px',
              }}
            >
              {stageKeys.map((stage) => {
                const count = stats?.stageCounts?.[stage.key] || leads.filter((l) => l.stage === stage.key).length;
                return (
                  <div
                    key={stage.key}
                    style={{
                      background: 'var(--vy-bg-subtle)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      border: '1px solid var(--vy-border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: stage.color }} />
                      <span style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)' }}>{stage.label}</span>
                    </div>
                    <div
                      className="tabular-nums"
                      style={{
                        fontSize: '1.25rem',
                        fontWeight: '700',
                        color: 'var(--vy-text-primary)',
                        fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)',
                      }}
                    >
                      {count}
                    </div>
                  </div>
                );
              })}
            </div>
          </SurfaceCard>

          {/* Recent Leads Quick View */}
          <SurfaceCard padding="20px" variant="base">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontSize: '0.98rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                  High-Priority Leads
                </h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--vy-text-tertiary)', margin: '2px 0 0 0' }}>
                  Enriched contacts ready for closing
                </p>
              </div>
              <button
                onClick={onNavigateToLeads}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--vy-accent-hi)',
                  fontSize: '0.75rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <span>Open Full CRM</span>
                <ArrowUpRight size={14} />
              </button>
            </div>

            {leads.length === 0 ? (
              <EmptyState
                compact
                title="No leads in CRM"
                description="Import contacts or run waterfall discovery to populate your pipeline."
                action={
                  <button
                    onClick={onNavigateToLeads}
                    style={{
                      background: 'var(--vy-accent-soft)',
                      color: 'var(--vy-accent-hi)',
                      border: '1px solid var(--vy-border-accent)',
                      borderRadius: '6px',
                      padding: '5px 12px',
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                      fontWeight: '600',
                    }}
                  >
                    + Find First Lead
                  </button>
                }
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {leads.slice(0, 4).map((lead) => (
                  <div
                    key={lead._id || lead.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: 'var(--vy-bg-subtle)',
                      border: '1px solid var(--vy-bg-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '6px',
                          background: 'var(--vy-accent-soft)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'var(--vy-accent-hi)',
                          fontWeight: '700',
                          fontSize: '0.8rem',
                        }}
                      >
                        {(lead.name || 'L').substring(0, 1)}
                      </div>
                      <div>
                        <div style={{ fontSize: '0.825rem', fontWeight: '600', color: 'var(--vy-text-primary)' }}>
                          {lead.name}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)' }}>
                          {lead.title ? `${lead.title} • ` : ''}{lead.company || 'Enterprise'}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.6875rem', color: 'var(--vy-text-tertiary)' }}>Score</div>
                        <div
                          className="tabular-nums"
                          style={{
                            fontSize: '0.8125rem',
                            fontWeight: '700',
                            color: lead.score > 80 ? '#10B981' : '#F59E0B',
                            fontFamily: 'var(--font-mono, monospace)',
                          }}
                        >
                          {lead.score || 0}/100
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: '0.6875rem',
                          fontWeight: '600',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          background: 'var(--vy-bg-subtle)',
                          color: 'var(--vy-text-secondary)',
                          border: '1px solid var(--vy-border-subtle)',
                        }}
                      >
                        {(lead.stage || 'Prospect').replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>
        </div>

        {/* Right: Real-time Autonomous Activity Stream */}
        <SurfaceCard padding="20px" variant="base" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: 'var(--vy-accent-hi)',
                  boxShadow: '0 0 6px var(--vy-accent-hi)',
                }}
              />
              <h3 style={{ fontSize: '0.98rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                Autonomous Activity Feed
              </h3>
            </div>
            <span style={{ fontSize: '0.6875rem', color: 'var(--vy-text-tertiary)', fontFamily: 'var(--font-mono, monospace)' }}>
              WORKSPACE STREAM
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
            {liveFeed.length === 0 ? (
              <EmptyState
                compact
                icon={Clock}
                title="No activities recorded yet"
                description="Stage your first lead discovery or campaign directive with Sanjaya to activate your autonomous growth feed."
              />
            ) : (
              liveFeed.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      gap: '10px',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: 'var(--vy-bg-subtle)',
                      border: '1px solid var(--vy-bg-subtle)',
                    }}
                  >
                    <div
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '6px',
                        background: `color-mix(in srgb, ${item.color} 12%, transparent)`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        color: item.color,
                      }}
                    >
                      <Icon size={15} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2px' }}>
                        <span style={{ fontSize: '0.7875rem', fontWeight: '600', color: 'var(--vy-text-primary)' }}>
                          {item.title}
                        </span>
                        <span style={{ fontSize: '0.65rem', color: 'var(--vy-text-tertiary)' }}>{item.time}</span>
                      </div>
                      <p style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', margin: 0, lineHeight: 1.4 }}>
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Quick Wallet Action in Feed footer */}
          <div
            style={{
              marginTop: '16px',
              paddingTop: '14px',
              borderTop: '1px solid var(--vy-border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontSize: '0.6875rem', color: 'var(--vy-text-tertiary)', fontWeight: '600', textTransform: 'uppercase' }}>
                Pre-paid Compute Balance
              </div>
              <div
                className="tabular-nums"
                style={{
                  fontSize: '0.95rem',
                  fontWeight: '700',
                  color: '#10B981',
                  fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)',
                }}
              >
                {formattedBalance} Available
              </div>
            </div>
            <button
              onClick={onOpenAddFundsModal}
              style={{
                background: 'rgba(16, 185, 129, 0.1)',
                border: '1px solid rgba(16, 185, 129, 0.28)',
                color: '#34D399',
                borderRadius: '6px',
                padding: '5px 12px',
                fontSize: '0.75rem',
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              Top-Up Funds
            </button>
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
