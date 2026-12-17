import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Globe,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Copy,
  Check,
  Download,
  ExternalLink,
  ShieldCheck,
  FileCode,
  Share2,
  RefreshCw,
  Search,
  Zap,
  Bot,
  Send,
  Layers,
  FileText,
  Clock,
  ArrowRight,
  Database,
  Terminal,
  Activity,
  CheckCheck,
} from 'lucide-react';
import { api } from '../services/api';
import PageHeader from '../components/ui/PageHeader';
import KpiCard from '../components/ui/KpiCard';
import SurfaceCard from '../components/ui/SurfaceCard';
import StatusPill from '../components/ui/StatusPill';
import DataTableShell from '../components/ui/DataTableShell';
import EmptyState from '../components/ui/EmptyState';

export default function SeoAeoStudio({ activeWorkspace, socket, onNavigateTab }) {
  const [targetUrl, setTargetUrl] = useState('');
  const [activeTab, setActiveTab] = useState('technical'); // 'technical' | 'aeo' | 'schemas' | 'clusters'

  // Audit state
  const [currentAudit, setCurrentAudit] = useState(null);
  const [historicalAudits, setHistoricalAudits] = useState([]);
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditError, setAuditError] = useState(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // Copy feedback state
  const [copiedKey, setCopiedKey] = useState(null);
  const [draftingClusterIdx, setDraftingClusterIdx] = useState(null);
  const [clusterDraftNotice, setClusterDraftNotice] = useState(null);

  // SEO OpenGraph Media Generation State (WP-05.5)
  const [isGeneratingSeoMedia, setIsGeneratingSeoMedia] = useState(false);
  const [seoMediaResult, setSeoMediaResult] = useState(null);

  const handleGenerateOgMedia = async () => {
    if (!currentAudit?._id || !activeWorkspace?._id) return;
    setIsGeneratingSeoMedia(true);
    try {
      const res = await api.generateSeoAuditMedia(currentAudit._id, {
        workspaceId: activeWorkspace._id,
        prompt: `High-conversion OpenGraph preview banner for ${currentAudit.title || activeWorkspace.name || 'enterprise SaaS'}. Clean typography, dark executive theme.`,
      });
      if (res?.success) {
        setSeoMediaResult(res);
      }
    } catch (err) {
      console.warn('[SeoAeoStudio Media Warn]:', err);
    } finally {
      setIsGeneratingSeoMedia(false);
    }
  };

  // Pre-fill targetUrl from active workspace
  useEffect(() => {
    if (activeWorkspace) {
      const defaultUrl = activeWorkspace.website || activeWorkspace.domain || '';
      if (defaultUrl && !targetUrl) {
        setTargetUrl(defaultUrl.startsWith('http') ? defaultUrl : `https://${defaultUrl}`);
      }
      loadAuditHistory(activeWorkspace._id);
    }
  }, [activeWorkspace?._id]);

  const loadAuditHistory = async (wsId) => {
    if (!wsId) return;
    setIsLoadingHistory(true);
    try {
      const res = await api.getSeoAudits(wsId, 15);
      if (res && res.success && Array.isArray(res.audits)) {
        setHistoricalAudits(res.audits);
        if (res.audits.length > 0 && !currentAudit) {
          setCurrentAudit(res.audits[0]);
        }
      }
    } catch (err) {
      console.warn('[SeoAeoStudio] History load warning:', err.message);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const handleRunAudit = async (e) => {
    if (e) e.preventDefault();
    const wsId = activeWorkspace?._id;
    if (!wsId) return;
    const cleanUrl = targetUrl.trim();
    if (!cleanUrl) {
      setAuditError('Please enter a website URL to crawl.');
      return;
    }

    setIsAuditing(true);
    setAuditError(null);
    setClusterDraftNotice(null);

    try {
      const res = await api.runSeoAudit(wsId, cleanUrl);
      if (res && res.success && (res.audit || res.report)) {
        const auditDoc = res.audit || res.report;
        setCurrentAudit(auditDoc);
        setHistoricalAudits((prev) => [auditDoc, ...prev.filter((a) => a._id !== auditDoc._id)]);
      } else {
        setAuditError(res?.message || 'Failed to complete SEO & AEO crawl.');
      }
    } catch (err) {
      setAuditError(err.message || 'Error executing technical crawl.');
    } finally {
      setIsAuditing(false);
    }
  };

  const handleCopyText = (key, text) => {
    if (!text) return;
    try {
      navigator.clipboard.writeText(typeof text === 'object' ? JSON.stringify(text, null, 2) : text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2500);
    } catch (e) {
      console.warn('Clipboard write failed:', e);
    }
  };

  const handleDownloadLlmsTxt = (content) => {
    if (!content) return;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'llms.txt');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleGenerateClusterCampaign = async (auditId, clusterIndex) => {
    const wsId = activeWorkspace?._id;
    if (!wsId || !auditId) return;
    setDraftingClusterIdx(clusterIndex);
    setClusterDraftNotice(null);

    try {
      const res = await api.generateClusterCampaign(auditId, wsId, clusterIndex);
      if (res && res.success) {
        setClusterDraftNotice({
          type: 'success',
          text: `✨ Successfully drafted ${res.createdPosts?.length || 1} Social Post(s)${res.createdAdCampaign ? ' and 1 Meta Ad Campaign' : ''} in your workspace!`,
        });
      } else {
        setClusterDraftNotice({
          type: 'error',
          text: res?.message || 'Failed to draft cluster campaign.',
        });
      }
    } catch (err) {
      setClusterDraftNotice({
        type: 'error',
        text: err.message || 'Error drafting cluster campaign.',
      });
    } finally {
      setDraftingClusterIdx(null);
    }
  };

  const metrics = currentAudit?.technicalMetrics || {};
  const issues = currentAudit?.technicalIssues || [];
  const aeo = currentAudit?.aeoAnalysis || {};
  const schemas = currentAudit?.jsonLdSchemas || [];
  const llmsTxt = currentAudit?.llmsTxt || {};
  const clusters = currentAudit?.contentClusters || [];
  const telemetry = currentAudit?.llmTelemetry || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', paddingBottom: '60px' }}>
      {/* 1. Page Header */}
      <PageHeader
        breadcrumbs={['Growth & Media', 'SEO & AEO Studio']}
        title="SEO &amp; AEO Intelligence Studio"
        badge={
          <StatusPill
            variant={currentAudit ? 'active' : 'neutral'}
            label={currentAudit ? `AUDITED: ${new Date(currentAudit.crawledAt).toLocaleDateString()}` : 'READY TO CRAWL'}
          />
        }
        description="SSRF-hardened technical website crawler, AI answer engine citation readiness, copy-ready JSON-LD schemas, spec-compliant /llms.txt generator, and 1-click campaign handoff."
        actions={
          <button
            type="button"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent('vyuhox:ask-sanjaya', {
                  detail: {
                    prompt: currentAudit
                      ? `Analyze our technical SEO score of ${currentAudit.technicalScore}/100 and AEO readiness for ${currentAudit.url}. What are our top 3 highest-impact fixes?`
                      : 'How should we optimize our domain for ChatGPT, Perplexity, and Google AEO citations this month?',
                    uiContext: {
                      activeTab: 'seo-aeo',
                      viewLabel: 'SEO & AEO Studio',
                    },
                    autoSend: true,
                  },
                })
              );
            }}
            className="btn-obsidian-glow"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '8px',
              background: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              color: '#FBBF24',
              fontSize: '0.78rem',
              fontWeight: '700',
              cursor: 'pointer',
            }}
          >
            <Sparkles size={14} />
            <span>⚡ Ask Sanjaya</span>
          </button>
        }
      />

      {/* 2. Live Crawl Command Bar */}
      <SurfaceCard padding="18px 24px" variant="base">
        <form onSubmit={handleRunAudit} style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '280px' }}>
            <div style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--vy-text-tertiary)' }}>
              <Globe size={16} />
            </div>
            <input
              type="text"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://yourdomain.com"
              disabled={isAuditing}
              style={{
                width: '100%',
                padding: '10px 14px 10px 38px',
                borderRadius: '8px',
                background: 'var(--vy-bg-glass)',
                border: '1px solid var(--vy-border-subtle)',
                color: 'var(--vy-text-primary)',
                fontSize: '0.85rem',
                boxSizing: 'border-box',
                outline: 'none',
                fontFamily: 'var(--font-mono, monospace)',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={isAuditing || !targetUrl.trim()}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 22px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
              color: '#FFFFFF',
              border: 'none',
              fontSize: '0.8125rem',
              fontWeight: '700',
              cursor: isAuditing ? 'wait' : 'pointer',
              boxShadow: '0 4px 14px var(--vy-border-accent)',
              whiteSpace: 'nowrap',
            }}
          >
            {isAuditing ? <RefreshCw size={14} className="animate-spin" /> : <Zap size={14} />}
            <span>{isAuditing ? 'Crawling & Generating AEO...' : 'Run Live SEO + AEO Audit'}</span>
          </button>
        </form>

        {auditError && (
          <div
            style={{
              marginTop: '12px',
              padding: '10px 14px',
              borderRadius: '6px',
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              color: '#FCA5A5',
              fontSize: '0.78rem',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <AlertTriangle size={14} />
            <span>{auditError}</span>
          </div>
        )}
      </SurfaceCard>

      {/* 3. Executive KPI Strip */}
      {currentAudit && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
          <KpiCard
            title="Technical SEO Score"
            value={`${currentAudit.technicalScore}/100`}
            subtext={`${issues.filter((i) => i.severity === 'CRITICAL').length} Critical • ${issues.filter((i) => i.severity === 'WARNING').length} Warnings`}
            trend={currentAudit.technicalScore >= 80 ? 'up' : currentAudit.technicalScore >= 50 ? 'neutral' : 'down'}
            trendLabel={currentAudit.technicalScore >= 80 ? 'Healthy' : currentAudit.technicalScore >= 50 ? 'Moderate' : 'Needs Fixes'}
          />

          <KpiCard
            title="Protocol & TTFB"
            value={metrics.isHttps ? 'HTTPS Secure' : 'Insecure HTTP'}
            subtext={`TTFB: ${metrics.ttfbMs || 0}ms • Status ${metrics.httpStatus || 200}`}
            trend={metrics.isHttps ? 'up' : 'down'}
            trendLabel={metrics.isHttps ? 'Encrypted' : 'Non-TLS'}
          />

          <KpiCard
            title="AEO Citation Readiness"
            value={aeo.readinessScore ? `${aeo.readinessScore}%` : 'Evaluated'}
            subtext={`/llms.txt: ${metrics.llmsTxt?.found ? 'Active' : 'Missing'} • Schemas: ${metrics.existingJsonLdTypes?.length || 0}`}
            trend={aeo.readinessScore >= 70 ? 'up' : 'neutral'}
            trendLabel={aeo.readinessScore >= 70 ? 'Citable' : 'Entity Gaps'}
          />

          <KpiCard
            title="AI Engine Proof"
            value={telemetry.model || 'Zero-Key Gateway'}
            subtext={`${telemetry.provider || 'gemini'} • ${telemetry.latencyMs || 0}ms`}
            trend="up"
            trendLabel="Live LLM"
          />
        </div>
      )}

      {/* 4. Studio Tabs */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          borderBottom: '1px solid var(--vy-border-subtle)',
          paddingBottom: '10px',
        }}
      >
        {[
          { id: 'technical', label: 'Technical Audit & Crawl Signals', icon: ShieldCheck },
          { id: 'aeo', label: 'AEO Readiness & /llms.txt', icon: Bot },
          { id: 'schemas', label: 'JSON-LD Schema Pack', icon: FileCode },
          { id: 'clusters', label: 'Topical Content Clusters & History', icon: Layers },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 16px',
                borderRadius: '8px',
                border: 'none',
                background: isActive ? 'var(--vy-accent-soft)' : 'transparent',
                color: isActive ? '#FFFFFF' : 'var(--vy-text-secondary)',
                fontSize: '0.8125rem',
                fontWeight: isActive ? '700' : '500',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <Icon size={15} style={{ color: isActive ? 'var(--vy-accent-hi)' : 'var(--vy-text-tertiary)' }} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Technical Audit & Crawl Signals */}
      {activeTab === 'technical' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {!currentAudit ? (
            <EmptyState
              title="No Technical Crawl Generated Yet"
              description="Enter your public website URL above and click 'Run Live SEO + AEO Audit' to inspect verified HTML and AEO signals."
            />
          ) : (
            <>
              {/* 2-Column Crawl Evidence Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: '20px' }}>
                {/* Meta & Heading Architecture */}
                <SurfaceCard padding="20px" variant="base">
                  <h4 style={{ margin: '0 0 14px', fontSize: '0.9rem', fontWeight: '700', color: 'var(--vy-text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <FileText size={16} color='var(--vy-accent-hi)' /> Meta &amp; Document Architecture
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.8rem' }}>
                    <div>
                      <span style={{ color: 'var(--vy-text-tertiary)', display: 'block', fontSize: '0.7rem', textTransform: 'uppercase' }}>Page Title ({metrics.titleLength} chars)</span>
                      <strong style={{ color: 'var(--vy-text-primary)' }}>{metrics.title || '(Missing)'}</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--vy-text-tertiary)', display: 'block', fontSize: '0.7rem', textTransform: 'uppercase' }}>Meta Description ({metrics.metaDescriptionLength} chars)</span>
                      <span style={{ color: 'var(--vy-text-secondary)' }}>{metrics.metaDescription || '(Missing)'}</span>
                    </div>
                    <div>
                      <span style={{ color: 'var(--vy-text-tertiary)', display: 'block', fontSize: '0.7rem', textTransform: 'uppercase' }}>Canonical URL</span>
                      <span style={{ color: 'var(--vy-accent-hi)', fontFamily: 'monospace', fontSize: '0.75rem' }}>{metrics.canonicalUrl || metrics.finalUrl}</span>
                    </div>
                    <div>
                      <span style={{ color: 'var(--vy-text-tertiary)', display: 'block', fontSize: '0.7rem', textTransform: 'uppercase' }}>Primary &lt;h1&gt; ({metrics.h1Count})</span>
                      <strong style={{ color: 'var(--vy-text-primary)' }}>{metrics.h1Headings?.[0] || '(No H1 detected)'}</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--vy-text-tertiary)', display: 'block', fontSize: '0.7rem', textTransform: 'uppercase' }}>Sample &lt;h2&gt; Headings ({metrics.h2Count})</span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '3px' }}>
                        {metrics.h2Headings?.slice(0, 3).map((h, hIdx) => (
                          <span key={hIdx} style={{ color: 'var(--vy-text-secondary)', fontSize: '0.75rem' }}>• {h}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                </SurfaceCard>

                {/* Content, Media & Auxiliary Files */}
                <SurfaceCard padding="20px" variant="base">
                  <h4 style={{ margin: '0 0 14px', fontSize: '0.9rem', fontWeight: '700', color: 'var(--vy-text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Activity size={16} color="#10B981" /> Media, Content &amp; AI Bot Files
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.8rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--vy-bg-subtle)', paddingBottom: '6px' }}>
                      <span style={{ color: 'var(--vy-text-secondary)' }}>Visible Word Count:</span>
                      <strong style={{ color: 'var(--vy-text-primary)' }}>{metrics.wordCount || 0} words</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--vy-bg-subtle)', paddingBottom: '6px' }}>
                      <span style={{ color: 'var(--vy-text-secondary)' }}>Image Alt Tag Coverage:</span>
                      <strong style={{ color: metrics.missingAltCount === 0 ? '#34D399' : '#FBBF24' }}>
                        {metrics.totalImages - metrics.missingAltCount} / {metrics.totalImages} images
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--vy-bg-subtle)', paddingBottom: '6px' }}>
                      <span style={{ color: 'var(--vy-text-secondary)' }}>Internal / External Links:</span>
                      <strong style={{ color: 'var(--vy-text-primary)' }}>{metrics.internalLinksCount} internal / {metrics.externalLinksCount} external</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--vy-bg-subtle)', paddingBottom: '6px' }}>
                      <span style={{ color: 'var(--vy-text-secondary)' }}>sitemap.xml at /sitemap.xml:</span>
                      <strong style={{ color: metrics.sitemapXml?.found ? '#34D399' : '#EF4444' }}>
                        {metrics.sitemapXml?.found ? 'Found & Active' : 'Not Found'}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--vy-bg-subtle)', paddingBottom: '6px' }}>
                      <span style={{ color: 'var(--vy-text-secondary)' }}>/llms.txt AI Declaration:</span>
                      <strong style={{ color: metrics.llmsTxt?.found ? '#34D399' : '#FBBF24' }}>
                        {metrics.llmsTxt?.found ? 'Published' : 'Missing (Copy from Tab 2)'}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--vy-text-secondary)' }}>AI Search Bots in robots.txt:</span>
                      <strong style={{ color: (metrics.robotsTxt?.gptBotBlocked || metrics.robotsTxt?.perplexityBotBlocked) ? '#EF4444' : '#34D399' }}>
                        {(metrics.robotsTxt?.gptBotBlocked || metrics.robotsTxt?.perplexityBotBlocked) ? 'Blocked' : 'Allowed'}
                      </strong>
                    </div>
                  </div>
                </SurfaceCard>
              </div>

              {/* Verified Issues & Checks List */}
              <SurfaceCard padding="20px" variant="base">
                <h4 style={{ margin: '0 0 14px', fontSize: '0.9rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                  Verified Technical Signals &amp; Audit Breakdown ({issues.length} Checks)
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {issues.map((issue, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '12px 16px',
                        borderRadius: '8px',
                        background: 'var(--vy-bg-glass)',
                        border: '1px solid var(--vy-bg-subtle)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '12px',
                      }}
                    >
                      <div style={{ marginTop: '2px' }}>
                        {issue.severity === 'CRITICAL' ? (
                          <XCircle size={16} color="#EF4444" />
                        ) : issue.severity === 'WARNING' ? (
                          <AlertTriangle size={16} color="#F59E0B" />
                        ) : (
                          <CheckCircle2 size={16} color="#10B981" />
                        )}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <strong style={{ fontSize: '0.8125rem', color: 'var(--vy-text-primary)' }}>{issue.title}</strong>
                          <span
                            style={{
                              fontSize: '0.62rem',
                              fontWeight: '700',
                              padding: '1px 6px',
                              borderRadius: '4px',
                              background:
                                issue.severity === 'CRITICAL'
                                  ? 'rgba(239, 68, 68, 0.15)'
                                  : issue.severity === 'WARNING'
                                  ? 'rgba(245, 158, 11, 0.15)'
                                  : 'rgba(16, 185, 129, 0.15)',
                              color:
                                issue.severity === 'CRITICAL'
                                  ? '#F87171'
                                  : issue.severity === 'WARNING'
                                  ? '#FBBF24'
                                  : '#34D399',
                            }}
                          >
                            {issue.severity}
                          </span>
                        </div>
                        <p style={{ margin: '3px 0 0 0', fontSize: '0.75rem', color: 'var(--vy-text-secondary)', lineHeight: '1.4' }}>
                          {issue.message}
                        </p>
                        {issue.evidence && (
                          <div style={{ marginTop: '4px', fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', fontFamily: 'monospace' }}>
                            Evidence: {issue.evidence}
                          </div>
                        )}
                      </div>
                      {issue.scoreImpact < 0 && (
                        <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#EF4444', fontFamily: 'monospace' }}>
                          {issue.scoreImpact} pts
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </SurfaceCard>
            </>
          )}
        </div>
      )}

      {/* TAB 2: AEO Readiness & /llms.txt */}
      {activeTab === 'aeo' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {!currentAudit ? (
            <EmptyState title="Run a Crawl First" description="Execute a live crawl to inspect AI answer engine readiness." />
          ) : (
            <>
              {/* Executive Assessment Card */}
              <SurfaceCard padding="20px" variant="highlight">
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
                  <div>
                    <h4 style={{ margin: '0 0 6px', fontSize: '0.95rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                      AI Citation Readiness Assessment
                    </h4>
                    <p style={{ margin: 0, fontSize: '0.8125rem', color: 'var(--vy-text-secondary)', lineHeight: '1.5', maxWidth: '780px' }}>
                      {aeo.summary || 'AI answer engines require explicit structured entity signals and direct answer blocks to cite this business accurately.'}
                    </p>
                  </div>
                  <StatusPill
                    variant={aeo.readinessScore >= 70 ? 'active' : 'warning'}
                    label={`AEO SCORE: ${aeo.readinessScore || 0}%`}
                  />
                </div>
              </SurfaceCard>

              {/* 4 AI Search Engines Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
                {[
                  { name: 'ChatGPT Search', status: aeo.aiEngineVisibility?.chatGpt || 'MODERATE' },
                  { name: 'Google Gemini Live', status: aeo.aiEngineVisibility?.gemini || 'MODERATE' },
                  { name: 'Perplexity AI', status: aeo.aiEngineVisibility?.perplexity || 'STRONG' },
                  { name: 'Claude Citations', status: aeo.aiEngineVisibility?.claude || 'MODERATE' },
                ].map((eng, eIdx) => (
                  <SurfaceCard key={eIdx} padding="14px 18px" variant="base">
                    <span style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', display: 'block', textTransform: 'uppercase', fontWeight: '700' }}>Answer Engine</span>
                    <strong style={{ color: 'var(--vy-text-primary)', fontSize: '0.85rem' }}>{eng.name}</strong>
                    <div style={{ marginTop: '6px' }}>
                      <StatusPill
                        variant={eng.status === 'STRONG' ? 'active' : eng.status === 'MODERATE' ? 'warning' : 'neutral'}
                        label={eng.status}
                      />
                    </div>
                  </SurfaceCard>
                ))}
              </div>

              {/* Entity Gaps & Buyer Questions in 2 Columns */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: '20px' }}>
                {/* Entity Gaps */}
                <SurfaceCard padding="20px" variant="base">
                  <h4 style={{ margin: '0 0 12px', fontSize: '0.85rem', fontWeight: '700', color: '#FBBF24', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <AlertTriangle size={15} /> Entity &amp; Semantic Knowledge Gaps
                  </h4>
                  <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {(aeo.entityGaps || []).map((gap, gIdx) => (
                      <li key={gIdx} style={{ fontSize: '0.78rem', color: 'var(--vy-text-primary)', lineHeight: '1.45' }}>
                        {gap}
                      </li>
                    ))}
                  </ul>
                </SurfaceCard>

                {/* Unanswered Buyer Questions */}
                <SurfaceCard padding="20px" variant="base">
                  <h4 style={{ margin: '0 0 12px', fontSize: '0.85rem', fontWeight: '700', color: 'var(--vy-accent-hi)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Bot size={15} /> High-Intent Questions Buyers Ask AI Engines
                  </h4>
                  <ul style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {(aeo.unansweredBuyerQuestions || []).map((q, qIdx) => (
                      <li key={qIdx} style={{ fontSize: '0.78rem', color: 'var(--vy-text-primary)', lineHeight: '1.45' }}>
                        "{q}"
                      </li>
                    ))}
                  </ul>
                </SurfaceCard>
              </div>

              {/* Copy-Ready /llms.txt Viewer */}
              <SurfaceCard padding="20px" variant="base">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <h4 style={{ margin: '0 0 3px', fontSize: '0.9rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                      Copy-Ready <span style={{ color: 'var(--vy-accent-hi)', fontFamily: 'monospace' }}>/llms.txt</span> File
                    </h4>
                    <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                      Publish this file at <code style={{ color: 'var(--vy-accent-hi)' }}>{metrics.finalUrl ? new URL(metrics.finalUrl).origin : 'https://yourdomain.com'}/llms.txt</code> to guide LLM search crawlers.
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      onClick={() => handleCopyText('llms_txt', llmsTxt.content)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        background: 'var(--vy-accent-soft)',
                        border: '1px solid var(--vy-border-accent)',
                        color: copiedKey === 'llms_txt' ? '#34D399' : 'var(--vy-accent-hi)',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                    >
                      {copiedKey === 'llms_txt' ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedKey === 'llms_txt' ? 'Copied Markdown' : 'Copy /llms.txt'}</span>
                    </button>
                    <button
                      onClick={() => handleDownloadLlmsTxt(llmsTxt.content)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        background: 'var(--vy-border-subtle)',
                        border: '1px solid var(--vy-border-strong)',
                        color: 'var(--vy-text-primary)',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                    >
                      <Download size={12} />
                      <span>Download .txt</span>
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    padding: '14px 18px',
                    borderRadius: '8px',
                    background: 'var(--vy-bg-glass)',
                    border: '1px solid var(--vy-border-subtle)',
                    fontFamily: 'var(--font-mono, monospace)',
                    fontSize: '0.78rem',
                    color: 'var(--vy-text-primary)',
                    lineHeight: '1.5',
                    maxHeight: '340px',
                    overflowY: 'auto',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {llmsTxt.content || '# /llms.txt file will appear after crawl'}
                </div>
              </SurfaceCard>
            </>
          )}
        </div>
      )}

      {/* TAB 3: JSON-LD Schema Pack */}
      {activeTab === 'schemas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* WP-07: Verified Local Authority & AggregateRating Schema Card */}
          <SurfaceCard padding="20px" variant="base">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ShieldCheck size={18} color='var(--vy-accent-hi)' />
                  <strong style={{ fontSize: '0.95rem', color: 'var(--vy-text-primary)' }}>Verified Local Authority &amp; AggregateRating Bridge</strong>
                  <StatusPill variant="gold" label="WP-07 Authority Engine" />
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                  Live Google Local Pack boost derived from verified client payments and authentic testimonials.
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const ratingVal = currentAudit?.localAuthoritySignals?.averageRating || 0;
                  const reviewCt = currentAudit?.localAuthoritySignals?.reviewCount ?? currentAudit?.localAuthoritySignals?.totalVerifiedReviews ?? 0;
                  const schemaSnippet = `<script type="application/ld+json">\n${JSON.stringify({
                    '@context': 'https://schema.org',
                    '@type': 'LocalBusiness',
                    name: activeWorkspace?.name || 'Enterprise SaaS',
                    url: activeWorkspace?.website || 'https://vyuhox.ai',
                    aggregateRating: {
                      '@type': 'AggregateRating',
                      ratingValue: String(ratingVal),
                      reviewCount: reviewCt,
                      bestRating: '5',
                      worstRating: '1',
                    },
                  }, null, 2)}\n</script>`;
                  handleCopyText('authority_schema', schemaSnippet);
                }}
                style={{
                  padding: '7px 14px',
                  borderRadius: '8px',
                  background: 'var(--vy-accent-soft)',
                  border: '1px solid var(--vy-border-accent)',
                  color: copiedKey === 'authority_schema' ? '#22C58B' : 'var(--vy-accent-hi)',
                  fontSize: '0.78rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {copiedKey === 'authority_schema' ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedKey === 'authority_schema' ? 'Copied HTML Script!' : 'Copy AggregateRating JSON-LD'}</span>
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              <div style={{ padding: '12px 14px', borderRadius: '8px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', fontWeight: '700' }}>Average Rating</div>
                <div style={{ fontSize: '1.25rem', fontWeight: '900', color: 'var(--vy-accent-hi)', marginTop: '2px' }}>
                  {currentAudit?.localAuthoritySignals?.averageRating ? Number(currentAudit.localAuthoritySignals.averageRating).toFixed(1) : '—'} ★
                </div>
              </div>

              <div style={{ padding: '12px 14px', borderRadius: '8px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', fontWeight: '700' }}>Verified Reviews</div>
                <div style={{ fontSize: '1.25rem', fontWeight: '900', color: 'var(--vy-text-primary)', marginTop: '2px' }}>
                  {currentAudit?.localAuthoritySignals?.reviewCount ?? currentAudit?.localAuthoritySignals?.totalVerifiedReviews ?? 0} Authenticated
                </div>
              </div>

              <div style={{ padding: '12px 14px', borderRadius: '8px', background: 'var(--vy-bg-input)', border: '1px solid var(--vy-border-subtle)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', fontWeight: '700' }}>Verified Revenue</div>
                <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#22C58B', marginTop: '2px' }}>
                  ${(currentAudit?.localAuthoritySignals?.verifiedRevenueUSD || 0).toLocaleString()}
                </div>
              </div>
            </div>
          </SurfaceCard>

          {/* AI Media & OpenGraph Generator (WP-05.5) */}
          <SurfaceCard padding="20px" variant="base">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Sparkles size={16} color='var(--vy-accent-hi)' />
                  <strong style={{ fontSize: '0.92rem', color: 'var(--vy-text-primary)' }}>OpenGraph og:image &amp; Schema ImageObject Generator</strong>
                  <StatusPill variant="gold" label="Zero-Key Media" />
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                  Generate high-impact social preview images and structured ImageObject schemas aligned to your Visual Brand Kit.
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerateOgMedia}
                disabled={isGeneratingSeoMedia || !currentAudit}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  background: 'var(--vy-cta-gradient)',
                  border: 'none',
                  color: 'var(--vy-on-accent)',
                  fontSize: '0.78rem',
                  fontWeight: '700',
                  cursor: isGeneratingSeoMedia || !currentAudit ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {isGeneratingSeoMedia ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                <span>{isGeneratingSeoMedia ? 'Generating via Media AI...' : 'Generate og:image & ImageObject'}</span>
              </button>
            </div>

            {seoMediaResult && (
              <div style={{ marginTop: '16px', padding: '12px', background: 'rgba(0,0,0,0.4)', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '14px' }}>
                {seoMediaResult.imageUrl && (
                  <img src={seoMediaResult.imageUrl} alt="Generated og:image" style={{ width: '120px', height: '63px', objectFit: 'cover', borderRadius: '6px' }} />
                )}
                <div>
                  <div style={{ fontSize: '0.78rem', fontWeight: '700', color: '#10B981' }}>Generated og:image Active</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontFamily: 'monospace' }}>{seoMediaResult.imageUrl}</div>
                </div>
              </div>
            )}
          </SurfaceCard>
          {!currentAudit ? (
            <EmptyState title="No Schemas Generated" description="Run a live audit to generate business-accurate JSON-LD blocks." />
          ) : schemas.length === 0 ? (
            <EmptyState title="No Schemas in Audit" description="AI synthesis did not return JSON-LD blocks." />
          ) : (
            schemas.map((s, idx) => (
              <SurfaceCard key={idx} padding="20px" variant="base">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <strong style={{ fontSize: '0.9rem', color: 'var(--vy-text-primary)' }}>{s.title || s.schemaType}</strong>
                      <StatusPill variant="gold" label={`@type: ${s.schemaType}`} />
                    </div>
                    <span style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)' }}>
                      Paste directly into your website &lt;head&gt; or tag manager.
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      const snippet = `<script type="application/ld+json">\n${JSON.stringify(s.schemaJson, null, 2)}\n</script>`;
                      handleCopyText(`schema_${idx}`, snippet);
                    }}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      background: 'var(--vy-accent-soft)',
                      border: '1px solid var(--vy-border-accent)',
                      color: copiedKey === `schema_${idx}` ? '#22C58B' : 'var(--vy-accent-hi)',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    {copiedKey === `schema_${idx}` ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedKey === `schema_${idx}` ? 'Copied HTML Script!' : 'Copy <script> Snippet'}</span>
                  </button>
                </div>

                <div
                  style={{
                    padding: '14px 18px',
                    borderRadius: '8px',
                    background: 'var(--vy-bg-glass)',
                    border: '1px solid var(--vy-border-subtle)',
                    fontFamily: 'var(--font-mono, monospace)',
                    fontSize: '0.75rem',
                    color: 'var(--vy-accent-hi)',
                    lineHeight: '1.45',
                    maxHeight: '260px',
                    overflowY: 'auto',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {JSON.stringify(s.schemaJson, null, 2)}
                </div>
              </SurfaceCard>
            ))
          )}
        </div>
      )}

      {/* TAB 4: Topical Content Clusters & History */}
      {activeTab === 'clusters' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {clusterDraftNotice && (
            <div
              style={{
                padding: '12px 16px',
                borderRadius: '8px',
                fontSize: '0.8rem',
                fontWeight: '600',
                background: clusterDraftNotice.type === 'error' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                border: clusterDraftNotice.type === 'error' ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(16, 185, 129, 0.3)',
                color: clusterDraftNotice.type === 'error' ? '#FCA5A5' : '#6EE7B7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span>{clusterDraftNotice.text}</span>
              {onNavigateTab && (
                <button
                  onClick={() => onNavigateTab('social')}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.75rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  View in Social Studio &rarr;
                </button>
              )}
            </div>
          )}

          {/* Topical Clusters Grid */}
          <div>
            <h4 style={{ margin: '0 0 12px', fontSize: '0.9rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
              Topical Content Clusters (Generated from Crawl &amp; Business Intel)
            </h4>
            {clusters.length === 0 ? (
              <EmptyState title="No Clusters Available" description="Run a live audit to generate topical content clusters." />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '16px' }}>
                {clusters.map((c, cIdx) => (
                  <SurfaceCard key={cIdx} padding="20px" variant="base" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <strong style={{ fontSize: '0.95rem', color: 'var(--vy-text-primary)' }}>{c.pillarTopic}</strong>
                      <StatusPill variant="gold" label="Pillar Cluster" />
                    </div>

                    <div>
                      <span style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', display: 'block', textTransform: 'uppercase', fontWeight: '700' }}>
                        Cluster Articles
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '3px' }}>
                        {(c.clusterArticles || []).map((art, aIdx) => (
                          <span key={aIdx} style={{ fontSize: '0.78rem', color: 'var(--vy-text-secondary)' }}>• {art}</span>
                        ))}
                      </div>
                    </div>

                    {c.buyerQuestions && c.buyerQuestions.length > 0 && (
                      <div>
                        <span style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', display: 'block', textTransform: 'uppercase', fontWeight: '700' }}>
                          Conversational AI Queries
                        </span>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '3px' }}>
                          {c.buyerQuestions.slice(0, 2).map((bq, bqIdx) => (
                            <span key={bqIdx} style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', fontStyle: 'italic' }}>"{bq}"</span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 1-Click Handoff Button */}
                    <div style={{ marginTop: 'auto', paddingTop: '10px', borderTop: '1px solid var(--vy-border-subtle)' }}>
                      <button
                        onClick={() => handleGenerateClusterCampaign(currentAudit._id, cIdx)}
                        disabled={draftingClusterIdx === cIdx}
                        style={{
                          width: '100%',
                          padding: '9px 14px',
                          borderRadius: '8px',
                          background: 'var(--vy-cta-gradient)',
                          color: 'var(--vy-text-primary)',
                          border: 'none',
                          fontSize: '0.78rem',
                          fontWeight: '700',
                          cursor: draftingClusterIdx === cIdx ? 'wait' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                        }}
                      >
                        {draftingClusterIdx === cIdx ? (
                          <>
                            <RefreshCw size={13} className="animate-spin" />
                            <span>Creating DRAFT Records in DB...</span>
                          </>
                        ) : (
                          <>
                            <Send size={13} />
                            <span>1-Click Draft in Social &amp; Ads</span>
                          </>
                        )}
                      </button>
                    </div>
                  </SurfaceCard>
                ))}
              </div>
            )}
          </div>

          {/* Historical Audits Comparison Table */}
          <div style={{ marginTop: '16px' }}>
            <h4 style={{ margin: '0 0 12px', fontSize: '0.9rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
              Historical Workspace Audits
            </h4>
            <DataTableShell
              headers={['Crawled At', 'URL', 'Technical Score', 'Protocol', 'Schemas Found', 'Actions']}
              isLoading={isLoadingHistory}
              isEmpty={historicalAudits.length === 0}
              emptyState={
                <EmptyState
                  title="No Historical Audits"
                  description="Your completed crawl reports will be cataloged here to track technical and citation progression over time."
                />
              }
            >
              {historicalAudits.map((a) => (
                <tr
                  key={a._id}
                  onClick={() => setCurrentAudit(a)}
                  style={{
                    borderBottom: '1px solid var(--vy-bg-subtle)',
                    background: currentAudit?._id === a._id ? 'var(--vy-accent-soft)' : 'transparent',
                    cursor: 'pointer',
                  }}
                >
                  <td style={{ padding: '12px 16px', fontSize: '0.78rem', color: 'var(--vy-text-primary)', fontFamily: 'monospace' }}>
                    {new Date(a.crawledAt).toLocaleString()}
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: '0.8rem', color: 'var(--vy-text-primary)', fontWeight: '600' }}>
                    {a.url}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <StatusPill
                      variant={a.technicalScore >= 80 ? 'active' : a.technicalScore >= 50 ? 'warning' : 'danger'}
                      label={`${a.technicalScore}/100`}
                    />
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: '0.78rem', color: 'var(--vy-text-secondary)' }}>
                    {a.technicalMetrics?.isHttps ? 'HTTPS' : 'HTTP'} • {a.technicalMetrics?.httpStatus || 200}
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: '0.78rem', color: 'var(--vy-text-secondary)' }}>
                    {a.jsonLdSchemas?.length || 0} blocks
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setCurrentAudit(a);
                        setActiveTab('technical');
                      }}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '6px',
                        background: 'var(--vy-border-subtle)',
                        border: '1px solid var(--vy-border-strong)',
                        color: 'var(--vy-text-primary)',
                        fontSize: '0.72rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                      }}
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </DataTableShell>
          </div>
        </div>
      )}
    </div>
  );
}
