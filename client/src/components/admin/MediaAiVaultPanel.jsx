import React, { useState, useEffect } from 'react';
import {
  Film,
  Sparkles,
  RefreshCw,
  Save,
  Check,
  AlertCircle,
  Eye,
  EyeOff,
  Zap,
  Play,
  Volume2,
  Image,
  Palette,
  ExternalLink,
  ShieldCheck,
  Layers,
} from 'lucide-react';
import renderSafeIcon from '../ui/renderSafeIcon';
import StatusPill from '../ui/StatusPill';
import SurfaceCard from '../ui/SurfaceCard';
import Button from '../ui/Button';
import { api } from '../../services/api';

export default function MediaAiVaultPanel({ showToast = () => {} }) {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState({});
  const [newKeys, setNewKeys] = useState({});
  const [testingProvider, setTestingProvider] = useState({});
  const [testResults, setTestResults] = useState({});

  const PROVIDER_DEFINITIONS = [
    {
      id: 'meta',
      name: 'Meta Model API (Muse Visual & Video)',
      category: 'IMAGE / VIDEO RENDERING',
      desc: 'Meta Muse Image 2.0 & Muse Video 2.0 with native audio for Meta & Google Ads creatives.',
      defaultModel: 'muse-image-2.0',
      modelTierKey: 'balanced',
      models: ['muse-image-2.0', 'muse-image-1.0', 'muse-video-2.0'],
      iconColor: '#0EA5E9',
    },
    {
      id: 'gemini',
      name: 'Google Gemini Media Engine',
      category: 'IMAGE / MULTIMODAL / TTS',
      desc: 'Gemini image generation, multimodal brand reasoning, and low-latency multilingual TTS.',
      defaultModel: 'gemini-3.1-flash-image',
      modelTierKey: 'balanced',
      models: ['gemini-3.1-flash-image', 'gemini-3.8-flash-tts', 'gemini-2.5-flash'],
      iconColor: 'var(--vy-accent-hi)',
    },
    {
      id: 'openai',
      name: 'OpenAI GPT Image & Audio',
      category: 'IMAGE / VOICEOVER',
      desc: 'DALL-E 3 / GPT Image rendering, Whisper transcription, and neural speech synthesis.',
      defaultModel: 'dall-e-3',
      modelTierKey: 'studio',
      models: ['dall-e-3', 'gpt-image-2', 'tts-1'],
      iconColor: '#22C58B',
    },
    {
      id: 'fal',
      name: 'fal.ai Media AI Engines',
      category: 'IMAGE / VIDEO RENDERING',
      desc: 'Dedicated FLUX.1 image pipelines and cloud video inference endpoints.',
      defaultModel: 'fal-ai/flux/schnell',
      modelTierKey: 'fast',
      models: ['fal-ai/flux/schnell', 'fal-ai/flux-2-pro', 'fal-ai/recraft-v3', 'fal-ai/kling-video'],
      iconColor: '#F59E0B',
    },
    {
      id: 'recraft',
      name: 'Recraft V3 Vector & Brand',
      category: 'VECTOR / BRAND GRAPHICS',
      desc: 'SVG & crisp editorial brand artwork aligned to palette constraints.',
      defaultModel: 'recraftv3',
      modelTierKey: 'vector',
      models: ['recraftv3', 'recraft20b'],
      iconColor: 'var(--vy-accent-primary)',
    },
    {
      id: 'runway',
      name: 'Runway Gen-3 Video',
      category: 'SHORT VIDEO RENDERING',
      desc: 'Cinematic B-roll and commercial motion clips for 9:16 social reels.',
      defaultModel: 'gen3a_turbo',
      modelTierKey: 'video',
      models: ['gen3a_turbo', 'gen3a'],
      iconColor: 'var(--vy-accent-hi)',
    },
    {
      id: 'elevenlabs',
      name: 'ElevenLabs Neural Voice',
      category: 'VOICEOVER & TTS',
      desc: 'Studio-grade multilingual voiceovers and realistic ad narration.',
      defaultModel: 'eleven_multilingual_v2',
      modelTierKey: 'tts',
      models: ['eleven_multilingual_v2', 'eleven_turbo_v2_5'],
      iconColor: 'var(--vy-text-secondary)',
    },
  ];

  const loadConfig = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminMediaConfig();
      if (res?.success && res.config) {
        setConfig(res.config);
      }
    } catch (err) {
      console.warn('[Media Vault Load Warn]:', err);
      showToast('Error loading Media Vault config');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const handleSaveConfig = async () => {
    if (!config) return;
    setSaving(true);
    try {
      const providersPayload = {};
      PROVIDER_DEFINITIONS.forEach((def) => {
        const existing = config.providers?.[def.id] || {};
        const newKey = newKeys[def.id]?.trim();
        providersPayload[def.id] = {
          ...existing,
          ...(newKey ? { apiKey: newKey } : {}),
        };
      });

      const payload = {
        providers: providersPayload,
        routing: config.routing || {},
        taskDefaults: config.taskDefaults || {},
      };

      const res = await api.updateAdminMediaConfig(payload);
      if (res?.success && res.config) {
        setConfig(res.config);
        setNewKeys({});
        showToast('Media AI Vault synchronized across all workspaces!');
      } else {
        showToast(res?.message || 'Failed to save Media Vault config');
      }
    } catch (err) {
      showToast(`Error saving: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleTestProvider = async (providerId) => {
    setTestingProvider((prev) => ({ ...prev, [providerId]: true }));
    try {
      const res = await api.testAdminMediaProvider(providerId);
      const isOk = res?.success;
      setTestResults((prev) => ({
        ...prev,
        [providerId]: {
          success: Boolean(isOk),
          latencyMs: typeof res?.latencyMs === 'number' ? res.latencyMs : null,
          message: res?.message || (isOk ? 'Verified' : 'Authentication Failed'),
        },
      }));
      showToast(isOk ? `${providerId.toUpperCase()} health ping verified` : `${providerId.toUpperCase()} ping failed`);
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [providerId]: { success: false, latencyMs: 0, message: err.message },
      }));
      showToast(`Ping failed: ${err.message}`);
    } finally {
      setTestingProvider((prev) => ({ ...prev, [providerId]: false }));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Top Banner */}
      <SurfaceCard>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                background: 'var(--vy-cta-gradient)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 0 20px var(--vy-border-accent)',
              }}
            >
              {renderSafeIcon(Film, { size: 24, color: 'var(--vy-on-accent)' })}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h2
                  style={{
                    fontSize: '1.25rem',
                    fontWeight: '800',
                    color: 'var(--vy-text-primary)',
                    margin: 0,
                    letterSpacing: '-0.02em',
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                  }}
                >
                  Media AI Engines Vault
                </h2>
                <StatusPill status="ACTIVE" label="4 Core Engines" variant="gold" />
              </div>
              <p
                style={{
                  fontSize: '0.8125rem',
                  color: 'rgba(255, 255, 255, 0.6)',
                  margin: '4px 0 0',
                }}
              >
                Centralized credential vault powering Social Studio, Paid Ads, SEO/AEO &amp; Sanjaya Media. Client workspaces inherit automatically with Zero-Key architecture.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={loadConfig}
              disabled={loading}
            >
              {loading ? 'Refreshing...' : 'Refresh Status'}
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={Save}
              onClick={handleSaveConfig}
              disabled={saving}
            >
              {saving ? 'Synchronizing...' : 'Save Media Vault'}
            </Button>
          </div>
        </div>
      </SurfaceCard>

      {/* Autonomous Task Routing Cascade Summary */}
      <SurfaceCard>
        <div style={{ marginBottom: '16px' }}>
          <div style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--vy-text-primary)', letterSpacing: '-0.01em' }}>
            Autonomous Multi-Provider Task Routing Cascade
          </div>
          <div style={{ fontSize: '0.75rem', color: 'rgba(255, 255, 255, 0.5)', marginTop: '2px' }}>
            Zero-hardcode failover priority. When a provider returns 429 quota or fails, the next available key takes over automatically.
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
          {[
            {
              task: 'Image Ads & Social Graphics',
              cascade: ['Meta Muse Image 2.0', 'fal.ai (FLUX Schnell / Dev)', 'Google Gemini (Image Engine)', 'OpenAI (DALL-E 3)'],
              color: 'var(--vy-accent-hi)',
            },
            {
              task: 'Motion Reels & Video Scenes',
              cascade: ['Meta Muse Video 2.0', 'Runway Gen-3 / fal.ai Video', 'Native Canvas Reel Compositor'],
              color: 'var(--vy-accent-primary)',
            },
            {
              task: 'Voiceover & Telephony Audio',
              cascade: ['Google Gemini Live TTS', 'OpenAI TTS-1-HD'],
              color: 'var(--vy-accent-hi)',
            },
            {
              task: 'Art Direction & Layer Compositing',
              cascade: ['Anthropic Claude Creative Brief', 'Native HTML5 Layer Compositor'],
              color: '#22C58B',
            },
          ].map((item, idx) => (
            <div
              key={idx}
              style={{
                padding: '14px',
                borderRadius: '10px',
                background: 'var(--vy-bg-subtle)',
                border: '1px solid var(--vy-border-subtle)',
              }}
            >
              <div style={{ fontSize: '0.78rem', fontWeight: '700', color: item.color, marginBottom: '8px' }}>
                {item.task}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                {item.cascade.map((step, sIdx) => (
                  <div
                    key={sIdx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '0.74rem',
                      color: 'rgba(255, 255, 255, 0.75)',
                    }}
                  >
                    <span
                      style={{
                        width: '16px',
                        height: '16px',
                        borderRadius: '4px',
                        background: 'var(--vy-border-subtle)',
                        color: 'rgba(255, 255, 255, 0.5)',
                        fontSize: '0.65rem',
                        fontWeight: '700',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: 'monospace',
                      }}
                    >
                      {sIdx + 1}
                    </span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </SurfaceCard>

      {/* 12 Provider Vault Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '18px' }}>
        {PROVIDER_DEFINITIONS.map((def) => {
          const providerState = config?.providers?.[def.id] || {};
          const isConfiguredEnv = providerState.status === 'Configured • ENV' || Boolean(providerState.configuredViaEnv);
          const isConfiguredDb = providerState.status === 'Configured • DB' || Boolean(providerState.configuredViaDb);
          const isConfigured = isConfiguredEnv || isConfiguredDb || Boolean(providerState.isConfigured);
          const ping = testResults[def.id];
          const isTesting = testingProvider[def.id];
          const isRevealed = revealedKeys[def.id];

          return (
            <div
              key={def.id}
              style={{
                background: 'var(--vy-bg-surface)',
                borderRadius: '12px',
                border: '1px solid var(--vy-border-subtle)',
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '16px',
                transition: 'border-color 0.15s ease',
              }}
            >
              {/* Header */}
              <div>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          fontSize: '0.95rem',
                          fontWeight: '800',
                          color: 'var(--vy-text-primary)',
                          fontFamily: 'Plus Jakarta Sans, sans-serif',
                        }}
                      >
                        {def.name}
                      </span>
                    </div>
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: '700',
                        color: def.iconColor,
                        letterSpacing: '0.04em',
                      }}
                    >
                      {def.category}
                    </span>
                  </div>

                  {/* Status Pill */}
                  {isConfiguredDb ? (
                    <StatusPill status="CONFIGURED" label="Configured • DB" variant="emerald" />
                  ) : isConfiguredEnv ? (
                    <StatusPill status="CONFIGURED" label="Configured • ENV" variant="gold" />
                  ) : (
                    <StatusPill status="UNCONFIGURED" label="Unconfigured" variant="neutral" />
                  )}
                </div>

                <p
                  style={{
                    fontSize: '0.75rem',
                    color: 'rgba(255, 255, 255, 0.55)',
                    marginTop: '8px',
                    marginBottom: 0,
                    lineHeight: '1.4',
                  }}
                >
                  {def.desc}
                </p>
              </div>

              {/* Form Controls */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {/* API Key Input */}
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.7rem',
                      fontWeight: '700',
                      color: 'rgba(255, 255, 255, 0.6)',
                      marginBottom: '4px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.03em',
                    }}
                  >
                    API Secret / Access Token
                  </label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <div style={{ position: 'relative', flex: 1 }}>
                      <input
                        type={isRevealed ? 'text' : 'password'}
                        value={newKeys[def.id] ?? (isConfigured ? '••••••••••••••••' : '')}
                        onChange={(e) =>
                          setNewKeys((prev) => ({ ...prev, [def.id]: e.target.value }))
                        }
                        placeholder="Paste provider key..."
                        style={{
                          width: '100%',
                          padding: '7px 10px',
                          borderRadius: '6px',
                          background: 'var(--vy-bg-glass)',
                          border: '1px solid var(--vy-border-subtle)',
                          color: 'var(--vy-text-primary)',
                          fontSize: '0.75rem',
                          fontFamily: 'monospace',
                          boxSizing: 'border-box',
                          outline: 'none',
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedKeys((prev) => ({ ...prev, [def.id]: !prev[def.id] }))
                      }
                      style={{
                        padding: '0 8px',
                        background: 'var(--vy-bg-subtle)',
                        border: '1px solid var(--vy-border-subtle)',
                        borderRadius: '6px',
                        color: 'rgba(255, 255, 255, 0.6)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                      }}
                    >
                      {renderSafeIcon(isRevealed ? EyeOff : Eye, { size: 14 })}
                    </button>
                  </div>
                </div>

                {/* Model Selector */}
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '0.7rem',
                      fontWeight: '700',
                      color: 'rgba(255, 255, 255, 0.6)',
                      marginBottom: '4px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.03em',
                    }}
                  >
                    Default Model
                  </label>
                  <select
                    value={providerState.defaultModels?.[def.modelTierKey] || providerState.defaultModel || def.defaultModel}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        providers: {
                          ...prev.providers,
                          [def.id]: {
                            ...prev.providers?.[def.id],
                            defaultModel: e.target.value,
                            defaultModels: {
                              ...(prev.providers?.[def.id]?.defaultModels || {}),
                              [def.modelTierKey || 'balanced']: e.target.value,
                            },
                          },
                        },
                      }))
                    }
                    style={{
                      width: '100%',
                      padding: '7px 10px',
                      borderRadius: '6px',
                      background: 'var(--vy-bg-glass)',
                      border: '1px solid var(--vy-border-subtle)',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.75rem',
                      outline: 'none',
                    }}
                  >
                    {def.models.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Bottom Actions & Ping Status */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: '12px',
                  borderTop: '1px solid var(--vy-border-subtle)',
                }}
              >
                {/* Ping Button */}
                <Button
                  variant="outline"
                  size="xs"
                  icon={RefreshCw}
                  onClick={() => handleTestProvider(def.id)}
                  disabled={isTesting}
                >
                  {isTesting ? 'Pinging...' : 'Test Ping'}
                </Button>

                {/* Ping Result Badge */}
                {ping && (
                  <div
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: '700',
                      fontFamily: 'monospace',
                      color: ping.success ? '#10B981' : '#EF4444',
                    }}
                  >
                    {ping.success ? `200 OK (${ping.latencyMs}ms)` : 'Ping Failed'}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
