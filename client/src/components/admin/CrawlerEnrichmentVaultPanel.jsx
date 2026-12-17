import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  Save,
  Check,
  AlertCircle,
  Eye,
  EyeOff,
  Zap,
  Globe,
  Database,
  Search,
  ExternalLink,
} from 'lucide-react';
import { api } from '../../services/api';

const PROVIDERS = [
  {
    id: 'firecrawl',
    name: 'Firecrawl API',
    category: 'DEEP JS CRAWLER',
    desc: 'Headless Chromium crawler converting dynamic SPAs into clean LLM-ready markdown & structured metadata.',
    docs: 'https://docs.firecrawl.dev',
    color: 'var(--vy-accent-primary)',
    icon: Globe,
  },
  {
    id: 'jinaReader',
    name: 'Jina Reader (r.jina.ai)',
    category: 'JS SPA READER',
    desc: 'High-speed content extraction proxy parsing Next.js, Framer, and Shopify storefronts with zero DOM clutter.',
    docs: 'https://jina.ai/reader',
    color: 'var(--vy-accent-hi)',
    icon: Zap,
  },
  {
    id: 'crawl4ai',
    name: 'Crawl4AI Endpoint',
    category: 'LOCAL/REMOTE CRAWLER',
    desc: 'Self-hosted or remote asynchronous browser engine for deep DOM link traversal and visual asset scraping.',
    docs: 'https://crawl4ai.com',
    color: '#22C58B',
    icon: RefreshCw,
  },
  {
    id: 'outscraper',
    name: 'Outscraper Maps & Web',
    category: 'LOCAL B2B DISCOVERY',
    desc: 'Commercial Google Maps, local enterprise listings, verified phone lines, and multi-channel coordinates.',
    docs: 'https://outscraper.com',
    color: 'var(--vy-accent-hi)',
    icon: Search,
  },
  {
    id: 'apollo',
    name: 'Apollo.io B2B Intelligence',
    category: 'ENTERPRISE B2B GRAPH',
    desc: 'Decision-maker waterfall enrichment providing direct corporate emails, mobile numbers, and LinkedIn URLs.',
    docs: 'https://apollo.io',
    color: 'var(--vy-accent-primary)',
    icon: Database,
  },
  {
    id: 'apify',
    name: 'Apify Actor Cloud',
    category: 'ACTOR ORCHESTRATION',
    desc: 'Serverless web scraping actors for deep directory harvesting, public social graphs, and custom extractions.',
    docs: 'https://apify.com',
    color: 'var(--vy-accent-hi)',
    icon: Globe,
  },
  {
    id: 'bounceban',
    name: 'BounceBan Catch-All Guard',
    category: 'EMAIL HYGIENE SHIELD',
    desc: 'Deep AI-backed SMTP handshake verification and catch-all deliverability gate preventing hard bounces.',
    docs: 'https://bounceban.com',
    color: '#22C58B',
    icon: ShieldCheck,
  },
];

export default function CrawlerEnrichmentVaultPanel({ showToast = () => {} }) {
  const [vaultData, setVaultData] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [revealed, setRevealed] = useState({});
  const [formKeys, setFormKeys] = useState({});
  const [testing, setTesting] = useState({});
  const [testStatus, setTestStatus] = useState({});

  const loadVault = async () => {
    try {
      setLoading(true);
      const res = await api.getCrawlerVault();
      if (res?.success && res.vault) {
        setVaultData(res.vault);
      }
    } catch {
      showToast('Failed to load Crawler & Enrichment Vault config', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVault();
  }, []);

  const handleKeyChange = (providerId, value) => {
    setFormKeys((prev) => ({
      ...prev,
      [providerId]: value,
    }));
  };

  const toggleReveal = (providerId) => {
    setRevealed((prev) => ({
      ...prev,
      [providerId]: !prev[providerId],
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const payload = {};
      Object.keys(formKeys).forEach((id) => {
        if (formKeys[id] !== undefined && formKeys[id].trim() !== '') {
          payload[id] = { apiKey: formKeys[id].trim() };
        }
      });

      const res = await api.updateCrawlerVault(payload);
      if (res?.success) {
        showToast('Encrypted Crawler Vault updated successfully (AES-256-GCM)', 'success');
        setFormKeys({});
        await loadVault();
      } else {
        showToast(res?.message || 'Failed to update vault', 'error');
      }
    } catch {
      showToast('Error persisting encrypted provider credentials', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTestPing = async (providerId) => {
    try {
      setTesting((prev) => ({ ...prev, [providerId]: true }));
      const res = await api.testCrawlerProvider(providerId);
      if (res?.success) {
        setTestStatus((prev) => ({
          ...prev,
          [providerId]: { ok: true, msg: res.message || 'Operational (200 OK)' },
        }));
        showToast(`${providerId.toUpperCase()}: ${res.message || 'Operational'}`, 'success');
      } else {
        setTestStatus((prev) => ({
          ...prev,
          [providerId]: { ok: false, msg: res?.message || 'Check credentials' },
        }));
        showToast(`${providerId.toUpperCase()}: ${res?.message || 'Test failed'}`, 'error');
      }
    } catch (err) {
      setTestStatus((prev) => ({
        ...prev,
        [providerId]: { ok: false, msg: err.message || 'Connection error' },
      }));
      showToast(`${providerId.toUpperCase()} ping failed: ${err.message}`, 'error');
    } finally {
      setTesting((prev) => ({ ...prev, [providerId]: false }));
    }
  };

  return (
    <div
      style={{
        background: 'var(--vy-bg-surface)',
        border: '1px solid var(--vy-accent-soft)',
        borderRadius: '16px',
        padding: '24px',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: '20px',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: 'var(--vy-accent-soft)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--vy-border-accent)',
              }}
            >
              <ShieldCheck size={20} color='var(--vy-accent-primary)' />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                Central Crawler &amp; Lead Enrichment Vault
              </h3>
              <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                Zero-Key Client Inheritance &bull; Hardware AES-256-GCM Encryption &bull; All workspaces inherit automatically
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            onClick={loadVault}
            disabled={loading}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '8px',
              background: 'var(--vy-bg-elevated)',
              border: '1px solid var(--vy-border-subtle)',
              color: 'var(--vy-text-secondary)',
              fontSize: '0.8rem',
              fontWeight: '600',
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || Object.keys(formKeys).length === 0}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              borderRadius: '8px',
              background: 'var(--vy-cta-gradient)',
              border: 'none',
              color: 'var(--vy-on-accent)',
              fontSize: '0.8rem',
              fontWeight: '800',
              cursor: saving || Object.keys(formKeys).length === 0 ? 'not-allowed' : 'pointer',
              opacity: saving || Object.keys(formKeys).length === 0 ? 0.6 : 1,
            }}
          >
            <Save size={14} />
            {saving ? 'Encrypting & Saving...' : 'Save Vault Keys'}
          </button>
        </div>
      </div>

      {/* Provider Cards Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '16px',
        }}
      >
        {PROVIDERS.map((provider) => {
          const IconComponent = provider.icon;
          const remoteState = vaultData[provider.id] || {};
          const isConfigured = Boolean(remoteState.configured);
          const maskedKey = remoteState.maskedKey || '';
          const isRevealed = revealed[provider.id];
          const draftVal = formKeys[provider.id] !== undefined ? formKeys[provider.id] : '';
          const isTesting = testing[provider.id];
          const testRes = testStatus[provider.id];

          return (
            <div
              key={provider.id}
              style={{
                background: 'var(--vy-bg-input)',
                border: isConfigured
                  ? '1px solid rgba(34, 197, 139, 0.3)'
                  : '1px solid var(--vy-border-subtle)',
                borderRadius: '12px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                {/* Header row */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '6px',
                        background: 'var(--vy-bg-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1px solid var(--vy-border-subtle)',
                      }}
                    >
                      <IconComponent size={15} color={provider.color} />
                    </div>
                    <div>
                      <div style={{ fontSize: '0.88rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                        {provider.name}
                      </div>
                      <div style={{ fontSize: '0.65rem', color: provider.color, fontWeight: '800' }}>
                        {provider.category}
                      </div>
                    </div>
                  </div>

                  <span
                    style={{
                      fontSize: '0.65rem',
                      fontWeight: '800',
                      padding: '2px 8px',
                      borderRadius: '4px',
                      background: isConfigured
                        ? 'rgba(34, 197, 139, 0.12)'
                        : 'var(--vy-border-subtle)',
                      color: isConfigured ? '#22C58B' : 'var(--vy-text-secondary)',
                      border: isConfigured
                        ? '1px solid rgba(34, 197, 139, 0.25)'
                        : '1px solid var(--vy-border-subtle)',
                    }}
                  >
                    {isConfigured ? 'VAULT ACTIVE' : 'UNCONFIGURED'}
                  </span>
                </div>

                {/* Description */}
                <p
                  style={{
                    fontSize: '0.72rem',
                    color: 'var(--vy-text-secondary)',
                    lineHeight: 1.4,
                    margin: '0 0 12px 0',
                  }}
                >
                  {provider.desc}
                </p>
              </div>

              {/* Input & Actions */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    background: 'var(--vy-bg-elevated)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '8px',
                    padding: '6px 10px',
                    marginBottom: '8px',
                  }}
                >
                  <input
                    type={isRevealed ? 'text' : 'password'}
                    placeholder={isConfigured ? maskedKey : 'Enter Provider API Key / Endpoint'}
                    value={draftVal}
                    onChange={(e) => handleKeyChange(provider.id, e.target.value)}
                    style={{
                      flex: 1,
                      background: 'transparent',
                      border: 'none',
                      outline: 'none',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.78rem',
                      fontFamily: 'monospace',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => toggleReveal(provider.id)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--vy-text-tertiary)',
                      cursor: 'pointer',
                      padding: '2px',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {isRevealed ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>

                {/* Status / Test row */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '0.7rem',
                  }}
                >
                  <a
                    href={provider.docs}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      color: 'var(--vy-text-tertiary)',
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    Docs <ExternalLink size={10} />
                  </a>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {testRes && (
                      <span
                        style={{
                          fontSize: '0.65rem',
                          color: testRes.ok ? '#22C58B' : '#E5484D',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                        }}
                      >
                        {testRes.ok ? <Check size={12} /> : <AlertCircle size={12} />}
                        {testRes.ok ? 'Verified' : 'Invalid'}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleTestPing(provider.id)}
                      disabled={isTesting || (!isConfigured && !draftVal)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '6px',
                        background: 'var(--vy-accent-soft)',
                        border: '1px solid var(--vy-border-accent)',
                        color: 'var(--vy-accent-primary)',
                        fontSize: '0.68rem',
                        fontWeight: '700',
                        cursor: isTesting || (!isConfigured && !draftVal) ? 'not-allowed' : 'pointer',
                        opacity: isTesting || (!isConfigured && !draftVal) ? 0.5 : 1,
                      }}
                    >
                      {isTesting ? 'Pinging...' : 'Test Ping'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
