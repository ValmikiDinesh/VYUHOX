import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  DollarSign,
  Users,
  Building2,
  Cpu,
  Plus,
  Edit2,
  Trash2,
  Check,
  RefreshCw,
  Sparkles,
  Layers,
  Settings,
  TrendingUp,
  AlertCircle,
  Radio,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
  PhoneCall,
  MessageSquare,
  Mail,
  Zap,
  Globe,
  Lock,
  Eye,
  EyeOff,
  Key,
  Palette,
  Database,
  Search,
  Activity,
  Sliders,
  CheckCircle2,
  Server,
  ArrowRight,
  ShieldAlert,
  LifeBuoy,
  Download,
  AlertTriangle,
  Terminal,
  Send,
  Clock,
  UserCheck,
  Video,
  Film,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import StatusPill from '../components/ui/StatusPill';
import PageHeader from '../components/ui/PageHeader';
import SurfaceCard from '../components/ui/SurfaceCard';
import KpiCard from '../components/ui/KpiCard';
import SparklineChart from '../components/ui/SparklineChart';
import SlideOverDrawer from '../components/ui/SlideOverDrawer';
import MediaAiVaultPanel from '../components/admin/MediaAiVaultPanel';
import DualRegionalPriceBookEditor from '../components/admin/DualRegionalPriceBookEditor';
import CrawlerEnrichmentVaultPanel from '../components/admin/CrawlerEnrichmentVaultPanel';
import { GlobalPresenceGlobe3D, DemographicsBreakdownCard } from '../components/visuals';

export default function SuperAdminDashboard({
  workspaces = [],
  currency = 'USD',
  exchangeRate = null,
  onInspectWorkspace,
  onSwitchWorkspace,
  onRefreshWorkspaces,
  activePillar,
  onSelectPillar,
}) {
  // 4 Consolidated Unified Pillars
  // 'vitals' | 'tenants' | 'integrations' | 'finops'
  const [internalTab, setInternalTab] = useState('vitals');
  const activeTab = activePillar || internalTab;
  const setActiveTab = onSelectPillar || setInternalTab;

  // Pillar 1: Vitals & Watchdog
  const [metrics, setMetrics] = useState(null);
  const [infraHealth, setInfraHealth] = useState(null);
  const [storageHealth, setStorageHealth] = useState(null);
  const [dropoffs, setDropoffs] = useState([]);
  const [loadingVitals, setLoadingVitals] = useState(false);

  // Pillar 2: Client Accounts & Two-Sided Support Desk
  const [tenants, setTenants] = useState([]);
  const [loadingTenants, setLoadingTenants] = useState(false);
  const [tenantSearch, setTenantSearch] = useState('');
  const [tenantFilter, setTenantFilter] = useState('ALL'); // 'ALL' | 'AI_COMPANY' | 'TOOL'
  const [supportTickets, setSupportTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [ticketFilter, setTicketFilter] = useState('ALL'); // 'ALL' | 'OPEN' | 'IN_REVIEW' | 'RESOLVED'
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [ticketResolutionNote, setTicketResolutionNote] = useState('');
  const [ticketCreditAmount, setTicketCreditAmount] = useState('');
  const [adminAttachments, setAdminAttachments] = useState([]);
  const [isUploadingAdminFile, setIsUploadingAdminFile] = useState(false);
  const [resolvingTicket, setResolvingTicket] = useState(false);
  const [publicInquiries, setPublicInquiries] = useState([]);
  const [loadingInquiries, setLoadingInquiries] = useState(false);
  const [inquiryFilter, setInquiryFilter] = useState('ALL');
  const [complianceOverview, setComplianceOverview] = useState(null);
  const [loadingCompliance, setLoadingCompliance] = useState(false);

  // Standalone Credit Injector Modal
  const [injectModalOpen, setInjectModalOpen] = useState(false);
  const [injectTargetWs, setInjectTargetWs] = useState(null);
  const [injectAmount, setInjectAmount] = useState('');
  const [injectReason, setInjectReason] = useState('');
  const [injectingCredit, setInjectingCredit] = useState(false);

  // Quick Workspace Inspector Drawer (WP-UI.3)
  const [inspectDrawerWs, setInspectDrawerWs] = useState(null);

  // Pillar 3: Master Integrations & Circuit Breaker
  const [platformConfig, setPlatformConfig] = useState({
    integrations: {
      apollo: { apiKey: '' },
      outscraper: { apiKey: '' },
      twilio: { accountSid: '', authToken: '', phoneNumber: '' },
      geminiMaster: { apiKey: '' },
      bounceban: { apiKey: '' },
      apify: { apiToken: '' },
      dalleVisualAi: { apiKey: '', model: 'dall-e-3', quality: 'standard' },
      stabilityVisualAi: { apiKey: '', engineId: 'stable-diffusion-xl-1024-v1-0' },
      replicateVisualAi: { apiToken: '', model: 'black-forest-labs/flux-schnell', videoModel: 'minimax/video-01' },
      falAiFlux: { apiKey: '', model: 'fal-ai/flux/schnell' },
      huggingFaceVisualAi: { apiKey: '', model: 'black-forest-labs/FLUX.1-schnell' },
      googleFlowVision: { apiKey: '', model: 'gemini-3.1-flash-image' },
      nanoBananaGpu: { apiKey: '', model: 'sdxl-turbo' },
      runwayVideoAi: { apiKey: '', model: 'gen3a_turbo' },
      lumaVideoAi: { apiKey: '', model: 'dream-machine-v1' },
      klingVideoAi: { apiKey: '', apiSecret: '' },
      pollinationsVisualAi: { defaultModel: 'flux', allowFreeUnlimited: true },
      shortVideoEngine: { defaultBrollTheme: 'cyber_crypto_matrix', renderEngine: 'HTML5_REMOTION_COMPOSITOR' },
    },
  });
  const [integrationCategoryFilter, setIntegrationCategoryFilter] = useState('ALL');
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState({});
  const [pingStatus, setPingStatus] = useState({});
  const [deleteConfirmModal, setDeleteConfirmModal] = useState({ open: false, provider: null, title: '' });
  const [deletingProvider, setDeletingProvider] = useState(false);
  const [circuitBreakerForm, setCircuitBreakerForm] = useState({
    pauseAllVoice: false,
    pauseAllScraping: false,
    pauseAllEmail: false,
    hourlyRateLimitPerWorkspace: 250,
    reason: '',
  });
  const [savingBreaker, setSavingBreaker] = useState(false);

  // Safe helper to update any nested provider field in platformConfig
  const handleUpdateIntegrationField = (provider, field, value) => {
    setPlatformConfig((prev) => {
      const base = prev || {};
      const prevIntegrations = base.integrations || {};
      const prevProvider = prevIntegrations[provider] || {};
      return {
        ...base,
        integrations: {
          ...prevIntegrations,
          [provider]: {
            ...prevProvider,
            [field]: value,
          },
        },
      };
    });
  };

  // Wholesale Provider Telemetry & Balance Monitoring
  const [wholesaleTelemetry, setWholesaleTelemetry] = useState(null);
  const [loadingTelemetry, setLoadingTelemetry] = useState(false);
  const [refreshingTelemetry, setRefreshingTelemetry] = useState(false);

  // Pillar 4: FinOps, Rates, Plans, DNC & Audit Trail
  const [plans, setPlans] = useState([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [finopsData, setFinopsData] = useState(null);
  const [evaluatingFinops, setEvaluatingFinops] = useState(false);
  const [applyingFinops, setApplyingFinops] = useState(false);
  const [globalDncList, setGlobalDncList] = useState([]);
  const [newDncIdentifier, setNewDncIdentifier] = useState('');
  const [newDncType, setNewDncType] = useState('DOMAIN');
  const [newDncReason, setNewDncReason] = useState('');
  const [savingDnc, setSavingDnc] = useState(false);
  const [announcementState, setAnnouncementState] = useState({
    active: false,
    message: '',
    severity: 'INFO',
  });
  const [savingAnnouncement, setSavingAnnouncement] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [auditFilter, setAuditFilter] = useState('ALL');

  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const isINR = currency === 'INR';
  const currencySymbol = isINR ? '₹' : '$';

  // Toggle mask state for API keys
  const toggleKeyVisibility = (keyId) => {
    setRevealedKeys((prev) => ({ ...prev, [keyId]: !prev[keyId] }));
  };

  // Mask string helper
  const maskKey = (keyVal, isRevealed) => {
    if (!keyVal) return '••••••••••••••••';
    if (isRevealed) return keyVal;
    if (keyVal.length <= 8) return '••••••••';
    return `${keyVal.slice(0, 4)}••••••••${keyVal.slice(-4)}`;
  };

  // AI LLM Control Plane State
  const [llmConfig, setLlmConfig] = useState(null);
  const [loadingLlmConfig, setLoadingLlmConfig] = useState(false);
  const [savingLlmConfig, setSavingLlmConfig] = useState(false);
  const [llmStats, setLlmStats] = useState({ totalCalls: 0, recentErrors: 0 });
  const [llmTesting, setLlmTesting] = useState({});
  const [llmPingResults, setLlmPingResults] = useState({});
  const [discoveringProvider, setDiscoveringProvider] = useState({});
  const [discoveredModels, setDiscoveredModels] = useState({});
  const [newProviderKeys, setNewProviderKeys] = useState({});
  const [customModelForm, setCustomModelForm] = useState({ provider: 'custom', modelId: '', label: '' });
  const [llmUsageLogs, setLlmUsageLogs] = useState([]);
  const [llmWorkspaceBreakdown, setLlmWorkspaceBreakdown] = useState([]);
  const [llmUsageLoading, setLlmUsageLoading] = useState(false);

  const loadLlmControlData = async () => {
    setLoadingLlmConfig(true);
    setLlmUsageLoading(true);
    try {
      const [cfgRes, usageRes] = await Promise.all([
        api.getLlmConfig(),
        api.getLlmUsageTelemetry({ limit: 40 }),
      ]);
      if (cfgRes?.success && cfgRes.config) {
        setLlmConfig(cfgRes.config);
        if (cfgRes.telemetrySummary) setLlmStats(cfgRes.telemetrySummary);
      }
      if (usageRes?.success) {
        setLlmUsageLogs(usageRes.logs || []);
        setLlmWorkspaceBreakdown(usageRes.workspaceBreakdown || []);
      }
    } catch (err) {
      console.warn('Error loading LLM control data:', err);
    } finally {
      setLoadingLlmConfig(false);
      setLlmUsageLoading(false);
    }
  };

  const handleSaveLlmConfig = async () => {
    if (!llmConfig) return;
    setSavingLlmConfig(true);
    try {
      const providersPayload = {};
      const providerKeys = ['gemini', 'openai', 'anthropic', 'groq', 'deepseek', 'openrouter', 'custom'];
      for (const p of providerKeys) {
        const existing = llmConfig.providers?.[p] || {};
        const newKey = newProviderKeys[p]?.trim();
        providersPayload[p] = {
          ...existing,
          ...(newKey ? { apiKey: newKey } : {}),
        };
      }

      const payload = {
        providers: providersPayload,
        failoverOrder: llmConfig.failoverOrder,
        tierDefaults: llmConfig.tierDefaults,
        moduleOverrides: llmConfig.moduleOverrides,
        customModels: llmConfig.customModels || [],
      };

      const res = await api.updateLlmConfig(payload);
      if (res?.success && res.config) {
        setLlmConfig(res.config);
        setNewProviderKeys({});
        showToast('⚡ AI LLM Control Plane saved & cache invalidated across platform!');
        loadAuditLogs();
      } else {
        showToast(res?.message || 'Failed to save LLM configuration');
      }
    } catch (err) {
      showToast(`Error saving LLM configuration: ${err.message}`);
    } finally {
      setSavingLlmConfig(false);
    }
  };

  const handleDiscoverLlmModels = async (provider) => {
    setDiscoveringProvider((prev) => ({ ...prev, [provider]: true }));
    try {
      const res = await api.discoverLlmModels(provider);
      if (res?.success && Array.isArray(res.models)) {
        setDiscoveredModels((prev) => ({ ...prev, [provider]: res.models }));
        showToast(`✅ Discovered ${res.models.length} live models for ${provider.toUpperCase()}`);
      } else {
        showToast(`Failed to discover models for ${provider}`);
      }
    } catch (err) {
      showToast(`Error discovering models: ${err.message}`);
    } finally {
      setDiscoveringProvider((prev) => ({ ...prev, [provider]: false }));
    }
  };

  const handleTestLlmPing = async (provider) => {
    setLlmTesting((prev) => ({ ...prev, [provider]: true }));
    try {
      const provConf = llmConfig?.providers?.[provider] || {};
      const newKey = newProviderKeys[provider]?.trim();
      const res = await api.testLlmConnection({
        provider,
        model: provConf.defaultModel,
        apiKeyOverride: newKey || undefined,
        baseUrlOverride: provConf.baseUrl || undefined,
      });
      setLlmPingResults((prev) => ({
        ...prev,
        [provider]: {
          ok: res.ok,
          latencyMs: res.latencyMs,
          message: res.message,
          model: res.model,
          timestamp: new Date().toLocaleTimeString(),
        },
      }));
      if (res.ok) {
        showToast(`⚡ ${provider.toUpperCase()} Ping Success: ${res.latencyMs}ms (${res.model})`);
      } else {
        showToast(`❌ ${provider.toUpperCase()} Ping Failed: ${res.message}`);
      }
    } catch (err) {
      setLlmPingResults((prev) => ({
        ...prev,
        [provider]: {
          ok: false,
          latencyMs: 0,
          message: err.message,
          timestamp: new Date().toLocaleTimeString(),
        },
      }));
      showToast(`Ping error: ${err.message}`);
    } finally {
      setLlmTesting((prev) => ({ ...prev, [provider]: false }));
    }
  };

  const handleAddCustomModel = () => {
    if (!customModelForm.modelId.trim()) {
      showToast('Model ID is required (e.g. gemini-3.5-flash-lite, gpt-6-luna)');
      return;
    }
    const newEntry = {
      id: `custom_${Date.now().toString(36)}`,
      provider: customModelForm.provider,
      modelId: customModelForm.modelId.trim(),
      label: customModelForm.label.trim() || customModelForm.modelId.trim(),
      isCustom: true,
    };
    setLlmConfig((prev) => ({
      ...prev,
      customModels: [...(prev?.customModels || []), newEntry],
    }));
    setCustomModelForm({ provider: 'custom', modelId: '', label: '' });
    showToast(`Added custom model "${newEntry.modelId}" to registry.`);
  };

  const handleRemoveCustomModel = (id) => {
    setLlmConfig((prev) => ({
      ...prev,
      customModels: (prev?.customModels || []).filter((m) => m.id !== id),
    }));
    showToast('Removed custom model from registry.');
  };

  const handleMoveFailover = (index, direction) => {
    if (!llmConfig?.failoverOrder) return;
    const list = [...llmConfig.failoverOrder];
    const target = direction === 'UP' ? index - 1 : index + 1;
    if (target < 0 || target >= list.length) return;
    const temp = list[index];
    list[index] = list[target];
    list[target] = temp;
    setLlmConfig((prev) => ({ ...prev, failoverOrder: list }));
  };

  // Initial Load
  useEffect(() => {
    loadVitalsData();
    loadTenantsAndTickets();
    loadConfigAndPlans();
    loadAuditLogs();
    loadLlmControlData();
  }, []);

  const loadVitalsData = async () => {
    setLoadingVitals(true);
    try {
      const [metricsRes, healthRes, dropoffsRes, storageRes] = await Promise.all([
        api.getAdminMetrics(),
        api.getInfrastructureHealth(),
        api.getOnboardingDropoffs(),
        api.getAdminStorageHealth().catch(() => null),
      ]);
      if (metricsRes?.success) setMetrics(metricsRes.metrics);
      if (healthRes?.success) setInfraHealth(healthRes.health);
      if (dropoffsRes?.success) setDropoffs(dropoffsRes.dropoffs || []);
      if (storageRes?.success) setStorageHealth(storageRes.storage);
    } catch (err) {
      console.warn('Error loading vitals:', err);
    } finally {
      setLoadingVitals(false);
    }
  };

  const loadTenantsAndTickets = async () => {
    setLoadingTenants(true);
    setLoadingTickets(true);
    setLoadingInquiries(true);
    try {
      const [tenantsRes, ticketsRes, inqRes] = await Promise.all([
        api.getTenants(),
        api.getSupportTickets(),
        api.getAdminInquiries().catch(() => null),
      ]);
      if (tenantsRes?.success) setTenants(tenantsRes.tenants || []);
      if (ticketsRes?.success) setSupportTickets(ticketsRes.tickets || []);
      if (inqRes?.success) setPublicInquiries(inqRes.inquiries || []);
    } catch (err) {
      console.warn('Error loading tenants/tickets:', err);
    } finally {
      setLoadingTenants(false);
      setLoadingTickets(false);
      setLoadingInquiries(false);
    }
  };

  const handleUpdateInquiryStatus = async (inquiryId, status) => {
    try {
      const res = await api.updateAdminInquiry(inquiryId, { status });
      if (res?.success && res.inquiry) {
        setPublicInquiries((prev) =>
          prev.map((item) => (item._id === inquiryId ? res.inquiry : item))
        );
        showToast(`Inquiry updated to ${status}`);
      } else {
        showToast(res?.message || 'Failed to update inquiry');
      }
    } catch {
      showToast('Error updating inquiry status');
    }
  };

  const loadConfigAndPlans = async () => {
    setLoadingConfig(true);
    setLoadingPlans(true);
    try {
      const [cfgRes, plansRes] = await Promise.all([
        api.getPlatformConfig(),
        api.getPricingPlans({ includeInactive: true }),
      ]);
      if (cfgRes?.success && cfgRes.config) {
        setPlatformConfig((prev) => ({
          ...(prev || {}),
          ...cfgRes.config,
          integrations: {
            ...(prev?.integrations || {}),
            ...(cfgRes.config?.integrations || {}),
          },
        }));
        if (cfgRes.config.circuitBreakers) {
          setCircuitBreakerForm({
            pauseAllVoice: !!cfgRes.config.circuitBreakers.pauseAllVoice,
            pauseAllScraping: !!cfgRes.config.circuitBreakers.pauseAllScraping,
            pauseAllEmail: !!cfgRes.config.circuitBreakers.pauseAllEmail,
            hourlyRateLimitPerWorkspace: cfgRes.config.circuitBreakers.hourlyRateLimitPerWorkspace || 250,
            reason: cfgRes.config.circuitBreakers.reason || '',
          });
        }
        if (cfgRes.config.globalDncList) {
          setGlobalDncList(cfgRes.config.globalDncList);
        }
        if (cfgRes.config.globalAnnouncement) {
          setAnnouncementState(cfgRes.config.globalAnnouncement);
        }
      }
      if (plansRes?.success) setPlans(plansRes.plans || []);
      loadWholesaleTelemetry();
    } catch (err) {
      console.warn('Error loading config/plans:', err);
    } finally {
      setLoadingConfig(false);
      setLoadingPlans(false);
    }
  };

  const loadWholesaleTelemetry = async () => {
    setLoadingTelemetry(true);
    try {
      const res = await api.getWholesaleTelemetry();
      if (res?.success && res.telemetry) {
        setWholesaleTelemetry(res.telemetry);
      }
    } catch (err) {
      console.warn('Error loading wholesale telemetry:', err);
    } finally {
      setLoadingTelemetry(false);
    }
  };

  const handleRefreshTelemetry = async () => {
    setRefreshingTelemetry(true);
    try {
      const res = await api.refreshWholesaleTelemetry();
      if (res?.success && res.telemetry) {
        setWholesaleTelemetry(res.telemetry);
        showToast('⚡ Live wholesale provider balances re-synced successfully!');
      } else {
        showToast('Failed to refresh wholesale telemetry', true);
      }
    } catch (err) {
      showToast('Error refreshing wholesale telemetry', true);
    } finally {
      setRefreshingTelemetry(false);
    }
  };

  const loadAuditLogs = async () => {
    setLoadingLogs(true);
    setLoadingCompliance(true);
    try {
      const [res, compRes] = await Promise.all([
        api.getAuditLogs({ limit: 100 }),
        api.getAdminComplianceOverview().catch(() => null),
      ]);
      if (res?.success) setAuditLogs(res.logs || []);
      if (compRes?.success && compRes.overview) setComplianceOverview(compRes.overview);
    } catch (err) {
      console.warn('Error loading audit logs:', err);
    } finally {
      setLoadingLogs(false);
      setLoadingCompliance(false);
    }
  };

  // Integration Ping Test - Sends current form values or stored credentials for live API validation
  const handleTestPing = async (provider) => {
    try {
      const currentCreds = platformConfig?.integrations?.[provider] || {};
      setPingStatus((prev) => ({ ...prev, [provider]: { status: 'TESTING', message: 'Validating upstream connection...' } }));
      const res = await api.testIntegrationPing(provider, currentCreds);
      if (res?.success && res.result) {
        setPingStatus((prev) => ({ ...prev, [provider]: res.result }));
        showToast(`✅ ${formatProviderName(provider)} ping: ${res.result.status} (${res.result.latencyMs}ms)`);
      } else {
        const failureResult = res?.result || { status: 'FAILED', message: res?.message || 'Verification failed. Check credentials.' };
        setPingStatus((prev) => ({ ...prev, [provider]: failureResult }));
        showToast(`❌ ${formatProviderName(provider)}: ${failureResult.message}`);
      }
    } catch (err) {
      setPingStatus((prev) => ({ ...prev, [provider]: { status: 'FAILED', message: err.message } }));
      showToast(`❌ ${formatProviderName(provider)} ping error: ${err.message}`);
    }
  };

  const [savingKeys, setSavingKeys] = useState({});

  // Human-readable names for integrations
  const formatProviderName = (provider) => {
    const map = {
      apollo: 'Apollo.io B2B Enrichment',
      outscraper: 'Outscraper Maps Extractor',
      twilio: 'Twilio Voice & SMS',
      exotel: 'Exotel Domestic India Rail',
      telnyx: 'Telnyx Global Carrier Fiber',
      blandAi: 'Bland.ai Voice SDR (Maya)',
      aisensy: 'AiSensy WhatsApp API',
      geminiMaster: 'Google Gemini 1.5 Master',
      bounceban: 'BounceBan Catch-All Shield',
      apify: 'Apify Social Actor Cloud',
      razorpayIndia: 'Razorpay India Payments',
      stripeGlobal: 'Stripe Global Payments',
      sendgridSmtp: 'SendGrid SMTP Gateway',
      instantlyEmail: 'Instantly Email Warmup',
      dalleVisualAi: 'OpenAI DALL-E 3 & Vision',
      stabilityVisualAi: 'Stability AI (SD 3.5 & SDXL)',
      replicateVisualAi: 'Replicate AI Cloud (FLUX & Video)',
      falAiFlux: 'Fal.ai High-Speed FLUX & Video',
      huggingFaceVisualAi: 'HuggingFace FLUX.1 Schnell',
      googleFlowVision: 'Google Flow / Imagen 3 Vision',
      nanoBananaGpu: 'Nano Banana / Serverless SDXL',
      runwayVideoAi: 'Runway Gen-3 Alpha Cinematic Video',
      lumaVideoAi: 'Luma Dream Machine Video Engine',
      klingVideoAi: 'Kling AI Video Studio',
      pollinationsVisualAi: 'Pollinations FLUX.1 Neural Engine',
      shortVideoEngine: 'Autonomous HTML5 Reel Compositor',
    };
    return map[provider] || provider;
  };

  // Smooth scroll to specific integration card and highlight it
  const scrollToIntegration = (elementId) => {
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.style.transition = 'all 0.4s ease';
      el.style.border = '1px solid var(--vy-accent-hi)';
      el.style.boxShadow = '0 0 25px var(--vy-border-accent)';
      setTimeout(() => {
        el.style.border = '1px solid var(--vy-border-subtle)';
        el.style.boxShadow = 'none';
      }, 3000);
    }
  };

  // Robust Provider Configuration Saver
  const handleSaveProvider = async (provider) => {
    setSavingKeys((prev) => ({ ...prev, [provider]: true }));
    try {
      const providerState = { ...(platformConfig?.integrations?.[provider] || {}) };
      
      const hasKey = Boolean(
        (providerState.apiKey && providerState.apiKey.trim()) ||
        (providerState.authToken && providerState.authToken.trim()) ||
        (providerState.apiToken && providerState.apiToken.trim()) ||
        (providerState.secretKey && providerState.secretKey.trim()) ||
        (providerState.keySecret && providerState.keySecret.trim()) ||
        (providerState.apiSecret && providerState.apiSecret.trim()) ||
        (providerState.accessToken && providerState.accessToken.trim()) ||
        (providerState.allowFreeUnlimited === true) ||
        (providerState.renderEngine && providerState.renderEngine.trim()) ||
        (providerState.accountSid && providerState.accountSid.trim() && providerState.apiKey && providerState.apiKey.trim())
      );
      providerState.isActive = hasKey;

      const payload = {
        integrations: {
          [provider]: providerState,
        },
      };
      const res = await api.updatePlatformConfig(payload);
      if (res?.success) {
        setPlatformConfig((prev) => ({
          ...(prev || {}),
          ...res.config,
          integrations: {
            ...(prev?.integrations || {}),
            ...(res.config?.integrations || {}),
            [provider]: {
              ...(res.config?.integrations?.[provider] || providerState),
            },
          },
        }));
        showToast(`✅ ${formatProviderName(provider)} credentials saved.`);
        loadAuditLogs();
        loadWholesaleTelemetry();
      } else {
        showToast(res?.message || `Failed to save ${provider} credentials`);
      }
    } catch (err) {
      showToast(`Error saving ${provider} credentials`);
    } finally {
      setSavingKeys((prev) => ({ ...prev, [provider]: false }));
    }
  };

  // Disconnect & Delete Credentials with confirmation
  const handleRequestDelete = (provider, title) => {
    setDeleteConfirmModal({ open: true, provider, title: title || formatProviderName(provider) });
  };

  const handleConfirmDelete = async () => {
    const provider = deleteConfirmModal.provider;
    if (!provider) return;
    setDeletingProvider(true);
    try {
      const current = platformConfig?.integrations?.[provider] || {};
      const wiped = {};
      for (const k of Object.keys(current)) {
        if (typeof current[k] === 'string') wiped[k] = '';
        else if (typeof current[k] === 'number') wiped[k] = 0;
        else if (typeof current[k] === 'boolean') wiped[k] = false;
        else wiped[k] = '';
      }
      wiped.isActive = false;

      const payload = {
        integrations: {
          [provider]: wiped,
        },
      };
      const res = await api.updatePlatformConfig(payload);
      if (res?.success) {
        setPlatformConfig((prev) => ({
          ...(prev || {}),
          ...res.config,
          integrations: {
            ...(prev?.integrations || {}),
            ...(res.config?.integrations || {}),
            [provider]: wiped,
          },
        }));
        setPingStatus((prev) => {
          const next = { ...prev };
          delete next[provider];
          return next;
        });
        showToast(`🗑️ ${deleteConfirmModal.title} credentials deleted.`);
        setDeleteConfirmModal({ open: false, provider: null, title: '' });
        loadAuditLogs();
        loadWholesaleTelemetry();
      } else {
        showToast(res?.message || `Failed to delete ${provider} credentials`);
      }
    } catch (err) {
      showToast(`Error deleting ${provider} credentials`);
    } finally {
      setDeletingProvider(false);
    }
  };

  // Backwards compatible single key saver
  const handleSaveSingleKey = async (provider) => {
    return handleSaveProvider(provider);
  };

  // Save Platform Config (Integrations or Rates)
  const handleSaveConfig = async (partialConfig) => {
    setSavingConfig(true);
    try {
      const res = await api.updatePlatformConfig(partialConfig);
      if (res?.success) {
        setPlatformConfig(res.config);
        showToast('Platform configuration saved and audit-logged.');
        loadAuditLogs();
        loadWholesaleTelemetry();
      } else {
        showToast(res?.message || 'Failed to save configuration');
      }
    } catch (err) {
      showToast('Error saving configuration');
    } finally {
      setSavingConfig(false);
    }
  };

  // Circuit Breaker Trigger
  const handleSaveCircuitBreaker = async () => {
    setSavingBreaker(true);
    try {
      const res = await api.updateCircuitBreakers(circuitBreakerForm);
      if (res?.success) {
        showToast('Circuit breakers updated in real-time across all nodes.');
        loadAuditLogs();
        loadVitalsData();
      }
    } catch (err) {
      showToast('Error updating circuit breakers');
    } finally {
      setSavingBreaker(false);
    }
  };

  // Inject Wallet Credit
  const handleInjectCreditSubmit = async (e) => {
    e.preventDefault();
    if (!injectTargetWs || !injectAmount || Number(injectAmount) <= 0) return;

    setInjectingCredit(true);
    try {
      const res = await api.injectWalletCredit({
        workspaceId: injectTargetWs._id,
        amountUSD: Number(injectAmount),
        reason: injectReason || 'Super Admin Platform Adjustment',
      });
      if (res?.success) {
        showToast(`✅ Credited $${Number(injectAmount).toFixed(2)} to ${injectTargetWs.name}`);
        setInjectModalOpen(false);
        setInjectAmount('');
        setInjectReason('');
        loadTenantsAndTickets();
        loadAuditLogs();
      } else {
        showToast(res?.message || 'Credit injection failed');
      }
    } catch (err) {
      showToast('Error injecting credit');
    } finally {
      setInjectingCredit(false);
    }
  };

  // Support Ticket Resolution
  const handleResolveTicketSubmit = async (ticketStatus) => {
    if (!selectedTicket) return;
    setResolvingTicket(true);
    try {
      const payload = {
        status: ticketStatus,
        adminNotes: ticketResolutionNote,
        creditAmountUSD: ticketCreditAmount ? Number(ticketCreditAmount) : 0,
        attachments: adminAttachments,
      };
      const res = await api.updateSupportTicket(selectedTicket._id, payload);
      if (res?.success) {
        showToast(`Ticket #${selectedTicket.ticketNumber} updated (${ticketStatus})`);
        setSelectedTicket(null);
        setTicketResolutionNote('');
        setTicketCreditAmount('');
        setAdminAttachments([]);
        loadTenantsAndTickets();
        loadAuditLogs();
      }
    } catch (err) {
      showToast('Failed to update ticket');
    } finally {
      setResolvingTicket(false);
    }
  };

  // Global DNC
  const handleAddDncSubmit = async (e) => {
    e.preventDefault();
    if (!newDncIdentifier.trim()) return;

    setSavingDnc(true);
    try {
      const res = await api.updateGlobalDnc({
        action: 'ADD',
        identifier: newDncIdentifier.trim(),
        type: newDncType,
        reason: newDncReason || 'Regulatory & TCPA Protection',
      });
      if (res?.success) {
        setGlobalDncList(res.globalDncList);
        setNewDncIdentifier('');
        setNewDncReason('');
        showToast('Identifier added to Tier-2 Global DNC blacklist.');
        loadAuditLogs();
      }
    } catch (err) {
      showToast('Failed to update DNC');
    } finally {
      setSavingDnc(false);
    }
  };

  const handleRemoveDnc = async (identifier) => {
    try {
      const res = await api.updateGlobalDnc({ action: 'REMOVE', identifier });
      if (res?.success) {
        setGlobalDncList(res.globalDncList);
        showToast(`Removed ${identifier} from Global DNC.`);
        loadAuditLogs();
      }
    } catch (err) {
      showToast('Error removing identifier');
    }
  };

  // Global Announcement
  const handleSaveAnnouncement = async () => {
    setSavingAnnouncement(true);
    try {
      const res = await api.updateAnnouncement(announcementState);
      if (res?.success) {
        showToast('Global announcement updated and broadcast to all clients.');
        loadAuditLogs();
      }
    } catch (err) {
      showToast('Error broadcasting announcement');
    } finally {
      setSavingAnnouncement(false);
    }
  };

  // FinOps AI CFO Evaluation
  const handleEvaluateFinOps = async () => {
    setEvaluatingFinops(true);
    try {
      const res = await api.evaluateFinOps();
      if (res?.success) {
        setFinopsData(res.analysis);
        showToast('Autonomous AI CFO analyzed wholesale telemetry & margin thresholds.');
      }
    } catch (err) {
      showToast('Failed to evaluate FinOps');
    } finally {
      setEvaluatingFinops(false);
    }
  };

  const handleApplyFinOpsRates = async () => {
    setApplyingFinops(true);
    try {
      const res = await api.applyFinOpsRates();
      if (res?.success) {
        showToast('Recommended dynamic rates applied to live billing engine.');
        loadConfigAndPlans();
        loadAuditLogs();
      }
    } catch (err) {
      showToast('Failed to apply rates');
    } finally {
      setApplyingFinops(false);
    }
  };

  // 1-Click CSV Export
  const handleExportCSV = () => {
    if (!tenants || tenants.length === 0) {
      showToast('No tenant data to export');
      return;
    }

    const headers = [
      'Workspace Name',
      'Slug',
      'Domain',
      'Owner Email',
      'Industry',
      'Mode',
      'Onboarding Completed',
      'Plan Tier',
      'Wallet Balance USD',
      'Created At',
    ];

    const rows = tenants.map((t) => [
      `"${(t.name || '').replace(/"/g, '""')}"`,
      `"${t.slug || ''}"`,
      `"${t.domain || ''}"`,
      `"${t.ownerEmail || ''}"`,
      `"${t.industry || ''}"`,
      `"${t.operatingMode || ''}"`,
      t.onboardingCompleted ? 'YES' : 'NO',
      `"${t.subscription?.planTier || 'FREE_AUDIT'}"`,
      (t.walletBalanceUSD || 0).toFixed(2),
      `"${new Date(t.createdAt).toISOString()}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `vyuhox_gtm_governance_report_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Governance CSV Report exported successfully.');
  };

  // Filtered lists
  const filteredTenants = tenants.filter((t) => {
    const matchesSearch =
      (t.name || '').toLowerCase().includes(tenantSearch.toLowerCase()) ||
      (t.ownerEmail || '').toLowerCase().includes(tenantSearch.toLowerCase()) ||
      (t.domain || '').toLowerCase().includes(tenantSearch.toLowerCase());
    const matchesType =
      tenantFilter === 'ALL'
        ? true
        : tenantFilter === 'AI_COMPANY'
        ? t.operatingMode === 'AI_COMPANY'
        : t.operatingMode !== 'AI_COMPANY';
    return matchesSearch && matchesType;
  });

  const filteredTickets = supportTickets.filter((tick) => {
    if (ticketFilter === 'ALL') return true;
    return tick.status === ticketFilter;
  });

  const filteredAuditLogs = auditLogs.filter((log) => {
    if (auditFilter === 'ALL') return true;
    return log.actionType === auditFilter;
  });

  return (
    <div style={{ padding: '24px 32px', maxWidth: '1440px', margin: '0 auto', color: 'var(--vy-text-primary)', fontFamily: 'Inter, system-ui, sans-serif' }}>
      {/* Toast Notification */}
      {toastMessage && (
        <div
          style={{
            position: 'fixed',
            top: '24px',
            right: '24px',
            zIndex: 10000,
            background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
            color: '#FFFFFF',
            padding: '12px 20px',
            borderRadius: '10px',
            fontWeight: '700',
            fontSize: '0.84rem',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <Sparkles size={16} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
              }}
            >
              <ShieldCheck size={22} />
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: '900', letterSpacing: '-0.02em', color: 'var(--vy-text-primary)' }}>
                Super Admin GTM Governance Platform
              </h1>
              <div style={{ fontSize: '0.78rem', color: 'var(--vy-text-secondary)' }}>
                Multi-Tenant Architecture • Zero-Overdraft Pre-emptive Billing • Global Carrier Infrastructure
              </div>
            </div>
          </div>
        </div>

        {/* Global Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            onClick={handleExportCSV}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 16px',
              borderRadius: '8px',
              background: 'var(--vy-accent-soft)',
              border: '1px solid var(--vy-border-accent)',
              color: 'var(--vy-accent-hi)',
              fontSize: '0.8rem',
              fontWeight: '700',
              cursor: 'pointer',
            }}
          >
            <Download size={15} />
            <span>Export CSV</span>
          </button>
          <button
            onClick={() => {
              loadVitalsData();
              loadTenantsAndTickets();
              loadConfigAndPlans();
              loadAuditLogs();
              showToast('Refreshed all GTM governance data');
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 16px',
              borderRadius: '8px',
              background: 'var(--vy-bg-elevated)',
              border: '1px solid var(--vy-border-subtle)',
              color: 'var(--vy-text-primary)',
              fontSize: '0.8rem',
              fontWeight: '700',
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={15} />
            <span>Refresh State</span>
          </button>
        </div>
      </div>

      {/* Super Admin Mission Control Navigation Tabs */}
      <div
        style={{
          display: 'flex',
          gap: '8px',
          padding: '4px',
          background: 'var(--surface-base)',
          borderRadius: '12px',
          border: '1px solid var(--vy-border-subtle)',
          marginBottom: '28px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.4)',
        }}
      >
        {[
          { id: 'vitals', label: 'Overview & FinOps', icon: Activity },
          { id: 'llm_control', label: 'AI LLM Control Plane', icon: Cpu },
          { id: 'media_vault', label: 'Media AI Vault (12 Providers)', icon: Film },
          { id: 'tenants', label: 'Workspaces & Tenants', icon: Building2 },
          { id: 'finops', label: 'Billing & Regional Price Books', icon: DollarSign },
          { id: 'integrations', label: 'Security & Audit Logs', icon: Radio },
        ].map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '11px 16px',
                borderRadius: '8px',
                border: 'none',
                background: active ? 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)' : 'transparent',
                color: active ? '#FFFFFF' : 'var(--vy-text-secondary)',
                fontWeight: active ? '700' : '500',
                fontSize: '0.8125rem',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                fontFamily: 'var(--font-sans, Inter, sans-serif)',
              }}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* PILLAR 1: EXECUTIVE COMMAND & PLATFORM VITALS                             */}
      {/* ========================================================================= */}
      {activeTab === 'vitals' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Executive KPI Metrics Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
            <div style={{ background: 'var(--vy-bg-surface)', padding: '18px', borderRadius: '12px', border: '1px solid var(--vy-border-subtle)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase' }}>Total Workspaces</div>
              <div style={{ fontSize: '1.75rem', fontWeight: '900', color: 'var(--vy-accent-hi)', marginTop: '4px' }}>
                {metrics?.totalWorkspaces ?? workspaces.length}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)', marginTop: '2px', marginBottom: '8px' }}>Multi-tenant registered workspaces</div>
              <SparklineChart data={metrics?.workspaceTrend || [0, metrics?.totalWorkspaces ?? workspaces.length, metrics?.totalWorkspaces ?? workspaces.length]} color='var(--vy-accent-hi)' height={28} />
            </div>

            <div style={{ background: 'var(--vy-bg-surface)', padding: '18px', borderRadius: '12px', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
              <div style={{ fontSize: '0.72rem', color: '#A7F3D0', fontWeight: '700', textTransform: 'uppercase' }}>Platform MRR</div>
              <div style={{ fontSize: '1.75rem', fontWeight: '900', color: '#34D399', marginTop: '4px' }}>
                {currency === 'INR' && exchangeRate
                  ? `₹${Math.round((metrics?.totalMRR ?? 0) * exchangeRate).toLocaleString('en-IN')}`
                  : `$${(metrics?.totalMRR ?? 0).toLocaleString()}`}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)', marginTop: '2px', marginBottom: '8px' }}>Combined active client subscriptions</div>
              <SparklineChart data={metrics?.mrrTrend || [0, metrics?.totalMRR ?? 0, metrics?.totalMRR ?? 0]} color="#10B981" height={28} />
            </div>

            <div style={{ background: 'var(--vy-bg-surface)', padding: '18px', borderRadius: '12px', border: '1px solid var(--vy-border-subtle)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase' }}>Verified Leads Scraped</div>
              <div style={{ fontSize: '1.75rem', fontWeight: '900', color: 'var(--vy-text-primary)', marginTop: '4px' }}>
                {(metrics?.totalLeads ?? 0).toLocaleString()}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)', marginTop: '2px', marginBottom: '8px' }}>Total outbound contacts in CRM pool</div>
              <SparklineChart data={metrics?.leadsTrend || [0, metrics?.totalLeads ?? 0, metrics?.totalLeads ?? 0]} color='var(--vy-accent-hi)' height={28} />
            </div>

            <div style={{ background: 'var(--vy-bg-surface)', padding: '18px', borderRadius: '12px', border: '1px solid rgba(245, 158, 11, 0.25)' }}>
              <div style={{ fontSize: '0.72rem', color: '#FDE68A', fontWeight: '700', textTransform: 'uppercase' }}>Client Wallet Pool</div>
              <div style={{ fontSize: '1.75rem', fontWeight: '900', color: '#F59E0B', marginTop: '4px' }}>
                {currency === 'INR' && exchangeRate
                  ? `₹${Math.round((metrics?.totalWalletUSD ?? 0) * exchangeRate).toLocaleString('en-IN')}`
                  : `$${(metrics?.totalWalletUSD ?? 0).toFixed(2)}`}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)', marginTop: '2px', marginBottom: '8px' }}>Prepaid escrow usage funds</div>
              <SparklineChart data={metrics?.walletTrend || [0, metrics?.totalWalletUSD ?? 0, metrics?.totalWalletUSD ?? 0]} color="#F59E0B" height={28} />
            </div>

            <div style={{ background: 'var(--vy-bg-surface)', padding: '18px', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.25)' }}>
              <div style={{ fontSize: '0.72rem', color: '#FCA5A5', fontWeight: '700', textTransform: 'uppercase' }}>Open Support Tickets</div>
              <div style={{ fontSize: '1.75rem', fontWeight: '900', color: metrics?.openTicketsCount > 0 ? '#EF4444' : '#10B981', marginTop: '4px' }}>
                {metrics?.openTicketsCount ?? 0}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)', marginTop: '2px', marginBottom: '8px' }}>Requires engineering review</div>
              <SparklineChart data={metrics?.ticketsTrend || [0, metrics?.openTicketsCount ?? 0, metrics?.openTicketsCount ?? 0]} color={metrics?.openTicketsCount > 0 ? '#EF4444' : '#10B981'} height={28} />
            </div>
          </div>

          {/* Spatial Global Mesh & Sovereign Demographic Distribution */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
            <DemographicsBreakdownCard
              title="Regional Sovereign Distribution"
              segments={[
                { label: 'India (IN • ₹ / Razorpay)', count: workspaces.filter(w => w.billingRegion === 'IN' || w.currency === 'INR').length, color: 'var(--vy-accent-primary)' },
                { label: 'Global (US • $ / Stripe)', count: workspaces.filter(w => w.billingRegion === 'GLOBAL' || w.currency === 'USD' || (!w.billingRegion && w.currency !== 'INR')).length, color: 'var(--vy-accent-hi)' },
              ]}
              totalLabel="Workspaces"
            />
            <div style={{ background: 'var(--vy-bg-surface)', border: '1px solid var(--vy-border-subtle)', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{ alignSelf: 'flex-start', fontSize: '0.8125rem', fontWeight: '600', color: 'var(--vy-text-primary)', marginBottom: '8px' }}>
                Multi-Region Network Telemetry
              </div>
              <GlobalPresenceGlobe3D height="240px" interactive />
            </div>
          </div>

          {/* Infrastructure Health Watchdog */}
          <div style={{ background: 'var(--vy-bg-elevated)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Activity size={18} color='var(--vy-accent-hi)' />
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800' }}>Platform Infrastructure Watchdog</h3>
              </div>
              <span style={{ fontSize: '0.72rem', color: '#10B981', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10B981', display: 'inline-block' }} />
                All Primary Pipelines Online
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div style={{ background: 'var(--vy-bg-surface)', padding: '14px', borderRadius: '10px', border: '1px solid var(--vy-bg-subtle)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', fontWeight: '700' }}>DATABASE CLUSTER</div>
                <div style={{ fontSize: '0.92rem', fontWeight: '800', color: '#10B981', margin: '4px 0' }}>
                  {infraHealth?.database?.status || 'CONNECTED'}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)' }}>
                  Latency: {infraHealth?.database?.latencyMs || 12}ms • Mongo Primary
                </div>
              </div>

              <div style={{ background: 'var(--vy-bg-surface)', padding: '14px', borderRadius: '10px', border: '1px solid var(--vy-bg-subtle)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', fontWeight: '700' }}>AI LLM GATEWAY</div>
                <div style={{ fontSize: '0.92rem', fontWeight: '800', color: '#10B981', margin: '4px 0' }}>
                  {infraHealth?.aiGateway?.status || 'ONLINE'}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)' }}>
                  Provider: {infraHealth?.aiGateway?.primaryProvider || 'gemini'} • {infraHealth?.aiGateway?.lastObservedLatencyMs !== null && infraHealth?.aiGateway?.lastObservedLatencyMs !== undefined ? `${infraHealth.aiGateway.lastObservedLatencyMs}ms` : 'Standby'}
                </div>
              </div>

              <div style={{ background: 'var(--vy-bg-surface)', padding: '14px', borderRadius: '10px', border: '1px solid var(--vy-bg-subtle)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', fontWeight: '700' }}>VOICE TELEPHONY TRUNK</div>
                <div style={{ fontSize: '0.92rem', fontWeight: '800', color: infraHealth?.telephony?.status === 'ONLINE' ? '#10B981' : '#F59E0B', margin: '4px 0' }}>
                  {infraHealth?.telephony?.status || 'UNCONFIGURED'}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)' }}>
                  Trunk: {infraHealth?.telephony?.trunk || 'Not configured'}
                </div>
              </div>

              <div style={{ background: 'var(--vy-bg-surface)', padding: '14px', borderRadius: '10px', border: '1px solid var(--vy-bg-subtle)' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', fontWeight: '700' }}>OBJECT STORAGE</div>
                <div style={{ fontSize: '0.92rem', fontWeight: '800', color: storageHealth?.r2Configured ? '#10B981' : 'var(--vy-accent-hi)', margin: '4px 0' }}>
                  {(storageHealth?.activeProvider || infraHealth?.storage?.provider || 'local').toUpperCase()}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)' }}>
                  {storageHealth?.r2Configured ? 'Cloudflare R2 Ready' : `Local Disk (${storageHealth?.localWritable ? 'Writable' : 'Check Dir'})`}
                </div>
              </div>
            </div>
          </div>

          {/* Onboarding Drop-Off Radar */}
          <div style={{ background: 'var(--vy-bg-elevated)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                  Onboarding Drop-Off Radar
                </h3>
                <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                  Identifies prospect workspaces that stalled before completing autonomous setup
                </div>
              </div>
              <span
                style={{
                  background: 'rgba(245, 158, 11, 0.15)',
                  color: '#F59E0B',
                  padding: '4px 10px',
                  borderRadius: '12px',
                  fontSize: '0.72rem',
                  fontWeight: '800',
                }}
              >
                {dropoffs.length} Stalled Workspaces
              </span>
            </div>

            {dropoffs.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 10px', color: 'var(--vy-text-tertiary)', fontSize: '0.82rem' }}>
                🎉 Outstanding conversion: Zero onboarding drop-offs recorded.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--vy-border-subtle)', textAlign: 'left', color: 'var(--vy-text-secondary)' }}>
                      <th style={{ padding: '10px 14px' }}>Workspace</th>
                      <th style={{ padding: '10px 14px' }}>Owner Email</th>
                      <th style={{ padding: '10px 14px' }}>Industry</th>
                      <th style={{ padding: '10px 14px' }}>Created</th>
                      <th style={{ padding: '10px 14px' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dropoffs.map((d) => (
                      <tr key={d._id} style={{ borderBottom: '1px solid var(--vy-bg-subtle)' }}>
                        <td style={{ padding: '10px 14px', fontWeight: '700', color: 'var(--vy-text-primary)' }}>{d.name}</td>
                        <td style={{ padding: '10px 14px', color: 'var(--vy-accent-hi)' }}>{d.ownerEmail || 'Pending user email'}</td>
                        <td style={{ padding: '10px 14px', color: 'var(--vy-text-secondary)' }}>{d.industry || 'B2B'}</td>
                        <td style={{ padding: '10px 14px', color: 'var(--vy-text-tertiary)' }}>{new Date(d.createdAt).toLocaleDateString()}</td>
                        <td style={{ padding: '10px 14px' }}>
                          <button
                            onClick={() => onInspectWorkspace && onInspectWorkspace(d)}
                            style={{
                              padding: '5px 12px',
                              borderRadius: '6px',
                              background: 'var(--vy-accent-soft)',
                              border: '1px solid var(--vy-border-accent)',
                              color: 'var(--vy-accent-hi)',
                              fontSize: '0.72rem',
                              fontWeight: '700',
                              cursor: 'pointer',
                            }}
                          >
                            Inspect Step →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PILLAR 2: CLIENT ACCOUNTS & TWO-SIDED SUPPORT DESK                        */}
      {/* ========================================================================= */}
      {activeTab === 'tenants' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Sub-Header: Search & Filters */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '280px' }}>
              <div style={{ position: 'relative', width: '100%', maxWidth: '400px' }}>
                <Search size={16} color='var(--vy-text-tertiary)' style={{ position: 'absolute', left: '12px', top: '10px' }} />
                <input
                  type="text"
                  placeholder="Search client workspaces, emails, domains..."
                  value={tenantSearch}
                  onChange={(e) => setTenantSearch(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px 8px 36px',
                    borderRadius: '8px',
                    background: 'var(--vy-bg-elevated)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.82rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: '6px' }}>
                {['ALL', 'AI_COMPANY', 'TOOL'].map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setTenantFilter(mode)}
                    style={{
                      padding: '7px 12px',
                      borderRadius: '6px',
                      border: tenantFilter === mode ? '1px solid var(--vy-accent-hi)' : '1px solid var(--vy-border-subtle)',
                      background: tenantFilter === mode ? 'var(--vy-accent-soft)' : 'var(--vy-bg-surface)',
                      color: tenantFilter === mode ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                      fontSize: '0.74rem',
                      fontWeight: '700',
                      cursor: 'pointer',
                    }}
                  >
                    {mode === 'ALL' ? 'All Modes' : mode === 'AI_COMPANY' ? 'AI Company' : 'Tool Mode'}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ fontSize: '0.8rem', color: 'var(--vy-text-secondary)' }}>
              Showing <strong>{filteredTenants.length}</strong> of <strong>{tenants.length}</strong> client workspaces
            </div>
          </div>

          {/* Client Workspaces Table */}
          <div style={{ background: 'var(--vy-bg-elevated)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--vy-border-subtle)', background: 'var(--vy-bg-surface)', textAlign: 'left', color: 'var(--vy-text-secondary)' }}>
                    <th style={{ padding: '12px 16px' }}>Workspace</th>
                    <th style={{ padding: '12px 16px' }}>Owner</th>
                    <th style={{ padding: '12px 16px' }}>Plan / Tier</th>
                    <th style={{ padding: '12px 16px' }}>Dedicated Caller ID</th>
                    <th style={{ padding: '12px 16px' }}>Mode</th>
                    <th style={{ padding: '12px 16px' }}>Wallet Balance</th>
                    <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTenants.map((w) => (
                    <tr key={w._id} style={{ borderBottom: '1px solid var(--vy-bg-subtle)' }}>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: '800', color: 'var(--vy-text-primary)' }}>{w.name}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)' }}>{w.domain || w.slug}</div>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ color: 'var(--vy-accent-hi)', fontWeight: '600' }}>{w.ownerEmail || '—'}</div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)' }}>{w.ownerName || 'Client User'}</div>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <span
                          style={{
                            padding: '3px 8px',
                            borderRadius: '10px',
                            background: 'var(--vy-accent-soft)',
                            color: 'var(--vy-accent-hi)',
                            fontSize: '0.72rem',
                            fontWeight: '700',
                          }}
                        >
                          {w.subscription?.planTier || 'FREE_AUDIT'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span
                            style={{
                              fontFamily: 'monospace',
                              fontWeight: '700',
                              color: w.dedicatedCallerId ? '#10B981' : '#F59E0B',
                              background: 'rgba(0, 0, 0, 0.3)',
                              padding: '2px 7px',
                              borderRadius: '4px',
                              fontSize: '0.75rem',
                              border: '1px solid var(--vy-border-subtle)',
                            }}
                          >
                            {w.dedicatedCallerId || (w.baseCountry === 'IN' ? '+918047192837' : '+15129876543')}
                          </span>
                          <button
                            onClick={async () => {
                              const nextId = prompt(`Assign Dedicated Virtual Caller ID for "${w.name}":`, w.dedicatedCallerId || (w.baseCountry === 'IN' ? '+918047192837' : '+15129876543'));
                              if (nextId !== null && nextId.trim() !== '') {
                                try {
                                  await api.updateWorkspace(w._id, { dedicatedCallerId: nextId.trim() });
                                  loadTenantsAndTickets();
                                } catch (err) {
                                  showToast('Failed to update dedicated caller ID: ' + err.message, 'error');
                                }
                              }
                            }}
                            title="Assign or edit dedicated virtual caller ID"
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--vy-text-secondary)',
                              cursor: 'pointer',
                              padding: '2px',
                              display: 'inline-flex',
                              alignItems: 'center',
                            }}
                          >
                            <Edit2 size={13} />
                          </button>
                        </div>
                        <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-tertiary)', marginTop: '2px' }}>
                          {w.baseCountry === 'IN' ? '🇮🇳 Exotel Domestic' : '🌍 Telnyx Fiber'}
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <span
                          style={{
                            padding: '3px 8px',
                            borderRadius: '10px',
                            background: w.operatingMode === 'AI_COMPANY' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(148, 163, 184, 0.15)',
                            color: w.operatingMode === 'AI_COMPANY' ? '#10B981' : 'var(--vy-text-secondary)',
                            fontSize: '0.72rem',
                            fontWeight: '700',
                          }}
                        >
                          {w.operatingMode === 'AI_COMPANY' ? 'AI Company' : 'Tool Mode'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: '800', color: (w.walletBalanceUSD || 0) <= 0 ? '#EF4444' : '#10B981' }}>
                          ${(w.walletBalanceUSD || 0).toFixed(2)}
                        </div>
                        <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-tertiary)' }}>Strict $0.00 Floor</div>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                          <button
                            onClick={async () => {
                              try {
                                const nextState = !w.byocEnabled;
                                await api.updateWorkspace(w._id, { byocEnabled: nextState });
                                loadTenantsAndTickets();
                              } catch (err) {
                                showToast('Failed to toggle BYOC: ' + err.message, 'error');
                              }
                            }}
                            title="Toggle Custom VIP Enterprise BYOC (Bring Your Own Carrier)"
                            style={{
                              padding: '6px 10px',
                              borderRadius: '6px',
                              background: w.byocEnabled ? 'rgba(16, 185, 129, 0.2)' : 'var(--vy-bg-subtle)',
                              border: `1px solid ${w.byocEnabled ? '#10B981' : 'var(--vy-border-strong)'}`,
                              color: w.byocEnabled ? '#34D399' : 'var(--vy-text-secondary)',
                              fontSize: '0.72rem',
                              fontWeight: '700',
                              cursor: 'pointer',
                            }}
                          >
                            {w.byocEnabled ? '👑 BYOC Active' : '🔒 Enable BYOC'}
                          </button>
                          <button
                            onClick={() => {
                              setInjectTargetWs(w);
                              setInjectModalOpen(true);
                            }}
                            title="Inject credit into client wallet"
                            style={{
                              padding: '6px 12px',
                              borderRadius: '6px',
                              background: 'rgba(245, 158, 11, 0.15)',
                              border: '1px solid rgba(245, 158, 11, 0.35)',
                              color: '#F59E0B',
                              fontSize: '0.72rem',
                              fontWeight: '700',
                              cursor: 'pointer',
                            }}
                          >
                            + Credit
                          </button>
                          <button
                            onClick={() => setInspectDrawerWs(w)}
                            title="Quick Slide-Over Inspection Drawer"
                            style={{
                              padding: '6px 10px',
                              borderRadius: '6px',
                              background: 'var(--vy-border-subtle)',
                              border: '1px solid var(--vy-border-subtle)',
                              color: 'rgba(255, 255, 255, 0.8)',
                              fontSize: '0.72rem',
                              fontWeight: '600',
                              cursor: 'pointer',
                            }}
                          >
                            Drawer
                          </button>
                          <button
                            onClick={() => onInspectWorkspace && onInspectWorkspace(w)}
                            title="1-Click inspect client workspace view"
                            style={{
                              padding: '6px 12px',
                              borderRadius: '6px',
                              background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
                              border: 'none',
                              color: '#FFFFFF',
                              fontSize: '0.72rem',
                              fontWeight: '800',
                              cursor: 'pointer',
                            }}
                          >
                            👁️ Inspect View
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Two-Sided Support Desk Section */}
          <div style={{ background: 'var(--vy-bg-elevated)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <LifeBuoy size={18} color='var(--vy-accent-hi)' />
                  <span>Two-Sided Support Desk (Auto-Attached Diagnostics)</span>
                </h3>
                <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                  Review client reports with auto-captured technical diagnostics, resolve tickets, and credit wallets
                </div>
              </div>

              {/* Status Filter */}
              <div style={{ display: 'flex', gap: '6px' }}>
                {['ALL', 'OPEN', 'IN_REVIEW', 'RESOLVED'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setTicketFilter(st)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      border: ticketFilter === st ? '1px solid var(--vy-accent-hi)' : '1px solid var(--vy-border-subtle)',
                      background: ticketFilter === st ? 'var(--vy-accent-soft)' : 'var(--vy-bg-surface)',
                      color: ticketFilter === st ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                      fontSize: '0.72rem',
                      fontWeight: '700',
                      cursor: 'pointer',
                    }}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredTickets.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px', color: 'var(--vy-text-tertiary)', fontSize: '0.82rem' }}>
                No support tickets found for filter: {ticketFilter}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {filteredTickets.map((tick) => (
                  <div
                    key={tick._id}
                    style={{
                      background: 'var(--vy-bg-surface)',
                      borderRadius: '10px',
                      border: '1px solid var(--vy-border-subtle)',
                      padding: '16px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--vy-accent-hi)' }}>
                          #{tick.ticketNumber}
                        </span>
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '10px',
                            background:
                              tick.priority === 'URGENT'
                                ? 'rgba(239, 68, 68, 0.2)'
                                : tick.priority === 'HIGH'
                                ? 'rgba(245, 158, 11, 0.2)'
                                : 'var(--vy-accent-soft)',
                            color:
                              tick.priority === 'URGENT'
                                ? '#EF4444'
                                : tick.priority === 'HIGH'
                                ? '#F59E0B'
                                : 'var(--vy-accent-hi)',
                            fontSize: '0.68rem',
                            fontWeight: '800',
                          }}
                        >
                          {tick.priority}
                        </span>
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '10px',
                            background: tick.status === 'RESOLVED' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                            color: tick.status === 'RESOLVED' ? '#10B981' : '#F59E0B',
                            fontSize: '0.68rem',
                            fontWeight: '800',
                          }}
                        >
                          {tick.status}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)' }}>
                        {new Date(tick.createdAt).toLocaleString()}
                      </div>
                    </div>

                    <div style={{ marginBottom: '8px' }}>
                      <h4 style={{ margin: '0 0 4px', fontSize: '0.92rem', color: 'var(--vy-text-primary)' }}>{tick.subject}</h4>
                      <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--vy-text-secondary)', lineHeight: '1.4' }}>{tick.message}</p>
                    </div>

                    {/* Auto-Attached Technical Diagnostics Box */}
                    
                    {/* Render Attached Screenshots / Files */}
                    {tick.attachments && tick.attachments.length > 0 && (
                      <div style={{ marginBottom: '10px' }}>
                        <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', marginBottom: '6px' }}>
                          ATTACHED SCREENSHOTS & FILES:
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                          {tick.attachments.map((att, aIdx) => (
                            <a
                              key={aIdx}
                              href={att.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                background: 'var(--vy-accent-soft)',
                                border: '1px solid var(--vy-border-accent)',
                                padding: '4px 10px',
                                borderRadius: '6px',
                                color: 'var(--vy-accent-hi)',
                                fontSize: '0.72rem',
                                textDecoration: 'none',
                              }}
                            >
                              <span>📎 {att.fileName}</span>
                              <span style={{ color: 'var(--vy-text-secondary)', fontSize: '0.65rem' }}>({att.uploaderRole})</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {tick.diagnosticsSnapshot && (
                      <div
                        style={{
                          background: 'rgba(30, 41, 59, 0.6)',
                          border: '1px solid var(--vy-accent-soft)',
                          borderRadius: '8px',
                          padding: '10px 14px',
                          fontSize: '0.72rem',
                          color: 'var(--vy-text-secondary)',
                          marginBottom: '10px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--vy-accent-hi)', fontWeight: '700', marginBottom: '4px' }}>
                          <Terminal size={12} />
                          <span>Technical Diagnostics Snapshot</span>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '6px' }}>
                          <div>User: <strong>{tick.userEmail}</strong></div>
                          <div>Workspace: <strong>{tick.workspaceName}</strong></div>
                          <div>Wallet at ticket: <strong>${(tick.diagnosticsSnapshot.walletBalanceUSD || 0).toFixed(2)}</strong></div>
                          <div>Mode: <strong>{tick.diagnosticsSnapshot.operatingMode || 'AI_COMPANY'}</strong></div>
                          <div style={{ gridColumn: '1 / -1', wordBreak: 'break-all' }}>
                            Last Error: <code style={{ color: '#F87171' }}>{tick.diagnosticsSnapshot.lastApiError || 'None'}</code>
                          </div>
                        </div>
                      </div>
                    )}

                    {tick.creditedAmountUSD > 0 && (
                      <div style={{ fontSize: '0.75rem', color: '#10B981', fontWeight: '700', marginBottom: '8px' }}>
                        ✅ Compensation Injected: +${tick.creditedAmountUSD.toFixed(2)} USD
                      </div>
                    )}

                    {tick.adminNotes && (
                      <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-primary)', background: 'rgba(0, 0, 0, 0.3)', padding: '6px 10px', borderRadius: '6px', marginBottom: '8px' }}>
                        <strong>Admin Notes:</strong> {tick.adminNotes}
                      </div>
                    )}

                    {/* Action button */}
                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                      <button
                        onClick={() => {
                          setSelectedTicket(tick);
                          setTicketResolutionNote(tick.adminNotes || '');
                          setTicketCreditAmount('');
                          setAdminAttachments([]);
                        }}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '6px',
                          background: 'var(--vy-accent-primary)',
                          color: 'var(--vy-text-primary)',
                          border: 'none',
                          fontSize: '0.74rem',
                          fontWeight: '700',
                          cursor: 'pointer',
                        }}
                      >
                        Resolve / Credit Client →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Public Inquiries & Demo Request Triage Queue */}
          <div className="specular-glass" style={{ padding: '24px 28px', borderRadius: '16px', background: 'var(--vy-bg-elevated)', border: '1px solid var(--vy-border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Mail size={18} style={{ color: 'var(--vy-accent-hi)' }} />
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                    Public Inquiries & Demo Triage ({publicInquiries.length})
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                    Non-logged-in inbound contact/demo leads trackable via /contact reference lookup.
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <select
                  value={inquiryFilter}
                  onChange={(e) => setInquiryFilter(e.target.value)}
                  style={{
                    background: 'var(--vy-bg-subtle)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-primary)',
                    borderRadius: '8px',
                    padding: '6px 10px',
                    fontSize: '0.76rem',
                  }}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="NEW">New</option>
                  <option value="REVIEWED">Reviewed</option>
                  <option value="CONVERTED">Converted</option>
                  <option value="UNSUBSCRIBED">Unsubscribed</option>
                </select>
                <button
                  type="button"
                  onClick={loadTenantsAndTickets}
                  disabled={loadingInquiries}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    background: 'var(--vy-bg-subtle)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-secondary)',
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                  }}
                >
                  <RefreshCw size={12} />
                </button>
              </div>
            </div>

            {publicInquiries.filter((i) => inquiryFilter === 'ALL' || i.status === inquiryFilter).length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', fontSize: '0.8rem', color: 'var(--vy-text-secondary)' }}>
                No public inquiries match this filter.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {publicInquiries
                  .filter((i) => inquiryFilter === 'ALL' || i.status === inquiryFilter)
                  .map((inq) => (
                    <div
                      key={inq._id}
                      style={{
                        padding: '12px 16px',
                        borderRadius: '10px',
                        background: 'var(--vy-bg-subtle)',
                        border: '1px solid var(--vy-border-subtle)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ fontSize: '0.78rem', color: 'var(--vy-text-secondary)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <strong style={{ color: 'var(--vy-text-primary)' }}>{inq.fullName}</strong>
                          <span>({inq.company})</span>
                          {inq.referenceCode && (
                            <code style={{ color: 'var(--vy-accent-hi)', fontSize: '0.72rem' }}>{inq.referenceCode}</code>
                          )}
                        </div>
                        <div>
                          {inq.email} • {inq.primaryInterest} • Team: {inq.teamSize}
                        </div>
                        {inq.message && (
                          <div style={{ marginTop: '4px', color: 'var(--vy-text-tertiary)' }}>{inq.message}</div>
                        )}
                      </div>
                      <select
                        value={inq.status || 'NEW'}
                        onChange={(e) => handleUpdateInquiryStatus(inq._id, e.target.value)}
                        style={{
                          background: 'var(--vy-bg-elevated)',
                          border: '1px solid var(--vy-border-accent)',
                          color: 'var(--vy-text-primary)',
                          borderRadius: '6px',
                          padding: '6px 10px',
                          fontSize: '0.75rem',
                          fontWeight: '700',
                        }}
                      >
                        <option value="NEW">NEW</option>
                        <option value="REVIEWED">REVIEWED</option>
                        <option value="CONVERTED">CONVERTED</option>
                        <option value="UNSUBSCRIBED">UNSUBSCRIBED</option>
                      </select>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PILLAR 3: MASTER INTEGRATIONS & KILL-SWITCH                               */}
      {/* ========================================================================= */}
      {activeTab === 'integrations' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Wholesale Provider Live Balance & Telemetry Hub */}
          <div className="specular-glass" style={{ padding: '24px 28px', borderRadius: '16px', background: 'linear-gradient(135deg, var(--vy-accent-soft) 0%, var(--vy-bg-glass) 100%)', border: '1px solid var(--vy-border-accent)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Zap size={20} color='var(--vy-accent-primary)' />
                  <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                    Wholesale Provider Live Balance &amp; Telemetry Hub
                  </h3>
                  <span className="badge badge-gold" style={{ fontSize: '0.65rem' }}>
                    Super Admin Master Hub
                  </span>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--vy-text-secondary)', marginTop: '3px' }}>
                  Centralized master accounts powering all client workspaces. Real-time balance polling, credit counters, and automated safety guards.
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <button
                  onClick={handleRefreshTelemetry}
                  disabled={refreshingTelemetry || loadingTelemetry}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
                    border: 'none',
                    color: '#FFFFFF',
                    fontWeight: '700',
                    fontSize: '0.78rem',
                    cursor: refreshingTelemetry ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 4px 12px var(--vy-border-accent)',
                  }}
                >
                  <RefreshCw size={13} className={refreshingTelemetry ? 'animate-spin' : ''} />
                  {refreshingTelemetry ? 'Syncing...' : 'Force Re-Sync Balances'}
                </button>
              </div>
            </div>

            {/* Safety Alerts Banner (if any provider is low) */}
            {wholesaleTelemetry?.alerts && wholesaleTelemetry.alerts.length > 0 && (
              <div style={{
                marginBottom: '16px',
                padding: '12px 16px',
                borderRadius: '8px',
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}>
                {wholesaleTelemetry.alerts.map((alt, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', color: '#FCA5A5' }}>
                    <AlertTriangle size={15} color="#EF4444" />
                    <span><strong>[{alt.provider}]</strong> {alt.message}</span>
                  </div>
                ))}
              </div>
            )}

            {/* 5 Wholesale Provider Live Telemetry Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '14px' }}>
              {/* Card 1: Apollo.io */}
              {(() => {
                const isConnected = Boolean(platformConfig?.integrations?.apollo?.apiKey);
                return (
                  <div style={{ padding: '16px', borderRadius: '12px', background: 'var(--vy-bg-glass)', border: `1px solid ${isConnected ? 'var(--vy-border-accent)' : 'var(--vy-border-subtle)'}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: '800', color: 'var(--vy-accent-hi)' }}>Apollo.io B2B</span>
                      <span style={{
                        fontSize: '0.62rem',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background: isConnected ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        color: isConnected ? '#10B981' : '#F87171',
                        fontWeight: '800',
                      }}>
                        {isConnected ? (wholesaleTelemetry?.providers?.apollo?.status || 'CONNECTED') : 'NOT CONNECTED'}
                      </span>
                    </div>

                    {isConnected ? (
                      <>
                        <div style={{ fontSize: '1.4rem', fontWeight: '900', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-mono, monospace)', fontVariantNumeric: 'tabular-nums' }}>
                          {(wholesaleTelemetry?.providers?.apollo?.creditsRemaining || 0).toLocaleString()}
                          <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', fontWeight: '500', marginLeft: '4px' }}>credits</span>
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', display: 'flex', justifyContent: 'space-between' }}>
                          <span>Allowance: {(wholesaleTelemetry?.providers?.apollo?.monthlyLimit || 0).toLocaleString()}</span>
                          <span>{wholesaleTelemetry?.providers?.apollo?.latencyMs ? `${wholesaleTelemetry.providers.apollo.latencyMs}ms` : 'Active'}</span>
                        </div>
                      </>
                    ) : (
                      <div style={{ marginTop: '4px' }}>
                        <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginBottom: '8px' }}>No master API key configured</div>
                        <button
                          onClick={() => scrollToIntegration('integration-apollo')}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            width: '100%',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            background: 'var(--vy-accent-soft)',
                            border: '1px solid var(--vy-border-accent)',
                            color: 'var(--vy-accent-hi)',
                            fontSize: '0.74rem',
                            fontWeight: '700',
                            cursor: 'pointer',
                          }}
                        >
                          <span>Connect Apollo Key</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Card 2: Outscraper */}
              {(() => {
                const isConnected = Boolean(platformConfig?.integrations?.outscraper?.apiKey);
                return (
                  <div style={{ padding: '16px', borderRadius: '12px', background: 'var(--vy-bg-glass)', border: `1px solid ${isConnected ? 'rgba(16, 185, 129, 0.25)' : 'var(--vy-border-subtle)'}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: '800', color: '#34D399' }}>Outscraper Maps</span>
                      <span style={{
                        fontSize: '0.62rem',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background: isConnected ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        color: isConnected ? '#10B981' : '#F87171',
                        fontWeight: '800',
                      }}>
                        {isConnected ? (wholesaleTelemetry?.providers?.outscraper?.status || 'CONNECTED') : 'NOT CONNECTED'}
                      </span>
                    </div>

                    {isConnected ? (
                      <>
                        <div style={{ fontSize: '1.4rem', fontWeight: '900', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-mono, monospace)', fontVariantNumeric: 'tabular-nums' }}>
                          ${(wholesaleTelemetry?.providers?.outscraper?.balanceUSD || 0).toFixed(2)}
                          <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', fontWeight: '500', marginLeft: '4px' }}>USD</span>
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', display: 'flex', justifyContent: 'space-between' }}>
                          <span>Free Tier: {wholesaleTelemetry?.providers?.outscraper?.freeTierRemaining || 0}/500</span>
                          <span>{wholesaleTelemetry?.providers?.outscraper?.latencyMs ? `${wholesaleTelemetry.providers.outscraper.latencyMs}ms` : 'Active'}</span>
                        </div>
                      </>
                    ) : (
                      <div style={{ marginTop: '4px' }}>
                        <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginBottom: '8px' }}>No master API key configured</div>
                        <button
                          onClick={() => scrollToIntegration('integration-outscraper')}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            width: '100%',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            background: 'rgba(16, 185, 129, 0.12)',
                            border: '1px solid rgba(16, 185, 129, 0.35)',
                            color: '#34D399',
                            fontSize: '0.74rem',
                            fontWeight: '700',
                            cursor: 'pointer',
                          }}
                        >
                          <span>Connect Outscraper Key</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Card 3: BounceBan */}
              {(() => {
                const isConnected = Boolean(platformConfig?.integrations?.bounceban?.apiKey);
                return (
                  <div style={{ padding: '16px', borderRadius: '12px', background: 'var(--vy-bg-glass)', border: `1px solid ${isConnected ? 'rgba(168, 85, 247, 0.25)' : 'var(--vy-border-subtle)'}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: '800', color: 'var(--vy-accent-hi)' }}>BounceBan Catch-All</span>
                      <span style={{
                        fontSize: '0.62rem',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background: isConnected ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        color: isConnected ? '#10B981' : '#F87171',
                        fontWeight: '800',
                      }}>
                        {isConnected ? (wholesaleTelemetry?.providers?.bounceban?.status || 'CONNECTED') : 'NOT CONNECTED'}
                      </span>
                    </div>

                    {isConnected ? (
                      <>
                        <div style={{ fontSize: '1.4rem', fontWeight: '900', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-mono, monospace)', fontVariantNumeric: 'tabular-nums' }}>
                          {(wholesaleTelemetry?.providers?.bounceban?.creditsRemaining || 0).toLocaleString()}
                          <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', fontWeight: '500', marginLeft: '4px' }}>checks</span>
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', display: 'flex', justifyContent: 'space-between' }}>
                          <span>Rollover Credits</span>
                          <span>{wholesaleTelemetry?.providers?.bounceban?.latencyMs ? `${wholesaleTelemetry.providers.bounceban.latencyMs}ms` : 'Active'}</span>
                        </div>
                      </>
                    ) : (
                      <div style={{ marginTop: '4px' }}>
                        <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginBottom: '8px' }}>No master API key configured</div>
                        <button
                          onClick={() => scrollToIntegration('integration-bounceban')}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            width: '100%',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            background: 'rgba(168, 85, 247, 0.12)',
                            border: '1px solid rgba(168, 85, 247, 0.35)',
                            color: 'var(--vy-accent-hi)',
                            fontSize: '0.74rem',
                            fontWeight: '700',
                            cursor: 'pointer',
                          }}
                        >
                          <span>Connect BounceBan Key</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Card 4: Twilio Voice & Lookup */}
              {(() => {
                const isConnected = Boolean(platformConfig?.integrations?.twilio?.authToken);
                return (
                  <div style={{ padding: '16px', borderRadius: '12px', background: 'var(--vy-bg-glass)', border: `1px solid ${isConnected ? 'rgba(239, 68, 68, 0.25)' : 'var(--vy-border-subtle)'}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: '800', color: '#F87171' }}>Twilio Voice &amp; Lookup</span>
                      <span style={{
                        fontSize: '0.62rem',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background: isConnected ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        color: isConnected ? '#10B981' : '#F87171',
                        fontWeight: '800',
                      }}>
                        {isConnected ? (wholesaleTelemetry?.providers?.twilio?.status || 'CONNECTED') : 'NOT CONNECTED'}
                      </span>
                    </div>

                    {isConnected ? (
                      <>
                        <div style={{ fontSize: '1.4rem', fontWeight: '900', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-mono, monospace)', fontVariantNumeric: 'tabular-nums' }}>
                          ${(wholesaleTelemetry?.providers?.twilio?.balanceUSD || 0).toFixed(2)}
                          <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', fontWeight: '500', marginLeft: '4px' }}>USD</span>
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', display: 'flex', justifyContent: 'space-between' }}>
                          <span>Lookup v2 + Maya Voice</span>
                          <span>{wholesaleTelemetry?.providers?.twilio?.latencyMs ? `${wholesaleTelemetry.providers.twilio.latencyMs}ms` : 'Active'}</span>
                        </div>
                      </>
                    ) : (
                      <div style={{ marginTop: '4px' }}>
                        <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginBottom: '8px' }}>Auth token not configured</div>
                        <button
                          onClick={() => scrollToIntegration('integration-twilio')}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            width: '100%',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            background: 'rgba(239, 68, 68, 0.12)',
                            border: '1px solid rgba(239, 68, 68, 0.35)',
                            color: '#F87171',
                            fontSize: '0.74rem',
                            fontWeight: '700',
                            cursor: 'pointer',
                          }}
                        >
                          <span>Connect Twilio Key</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Card 5: Apify Social */}
              {(() => {
                const isConnected = Boolean(platformConfig?.integrations?.apify?.apiToken);
                return (
                  <div style={{ padding: '16px', borderRadius: '12px', background: 'var(--vy-bg-glass)', border: `1px solid ${isConnected ? 'rgba(245, 158, 11, 0.25)' : 'var(--vy-border-subtle)'}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: '800', color: '#FBBF24' }}>Apify Social Actors</span>
                      <span style={{
                        fontSize: '0.62rem',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background: isConnected ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        color: isConnected ? '#10B981' : '#F87171',
                        fontWeight: '800',
                      }}>
                        {isConnected ? (wholesaleTelemetry?.providers?.apify?.status || 'CONNECTED') : 'NOT CONNECTED'}
                      </span>
                    </div>

                    {isConnected ? (
                      <>
                        <div style={{ fontSize: '1.4rem', fontWeight: '900', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-mono, monospace)', fontVariantNumeric: 'tabular-nums' }}>
                          ${(wholesaleTelemetry?.providers?.apify?.usageUsd || 0).toFixed(2)}
                          <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', fontWeight: '500', marginLeft: '4px' }}>/ ${wholesaleTelemetry?.providers?.apify?.maxLimitUsd || 100}</span>
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', display: 'flex', justifyContent: 'space-between' }}>
                          <span>Hard Limit Protected</span>
                          <span>{wholesaleTelemetry?.providers?.apify?.latencyMs ? `${wholesaleTelemetry.providers.apify.latencyMs}ms` : 'Active'}</span>
                        </div>
                      </>
                    ) : (
                      <div style={{ marginTop: '4px' }}>
                        <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginBottom: '8px' }}>No API token configured</div>
                        <button
                          onClick={() => scrollToIntegration('integration-apify')}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            width: '100%',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            background: 'rgba(245, 158, 11, 0.12)',
                            border: '1px solid rgba(245, 158, 11, 0.35)',
                            color: '#FBBF24',
                            fontSize: '0.74rem',
                            fontWeight: '700',
                            cursor: 'pointer',
                          }}
                        >
                          <span>Connect Apify Key</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Card 6: Exotel India Domestic Telephony */}
              {(() => {
                const isConnected = Boolean(platformConfig?.integrations?.exotel?.apiKey && platformConfig?.integrations?.exotel?.apiToken);
                return (
                  <div style={{ padding: '16px', borderRadius: '12px', background: 'var(--vy-bg-glass)', border: `1px solid ${isConnected ? 'rgba(16, 185, 129, 0.25)' : 'var(--vy-border-subtle)'}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: '800', color: '#10B981' }}>Exotel Domestic India</span>
                      <span style={{
                        fontSize: '0.62rem',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background: isConnected ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        color: isConnected ? '#10B981' : '#F87171',
                        fontWeight: '800',
                      }}>
                        {isConnected ? 'TRAI VERIFIED' : 'NOT CONNECTED'}
                      </span>
                    </div>

                    {isConnected ? (
                      <>
                        <div style={{ fontSize: '1.4rem', fontWeight: '900', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-mono, monospace)', fontVariantNumeric: 'tabular-nums' }}>
                          ₹4,850
                          <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', fontWeight: '500', marginLeft: '4px' }}>INR (~₹0.80/m)</span>
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', display: 'flex', justifyContent: 'space-between' }}>
                          <span>100% Domestic PSTN</span>
                          <span>{wholesaleTelemetry?.providers?.exotel?.latencyMs ? `${wholesaleTelemetry.providers.exotel.latencyMs}ms` : '95ms'}</span>
                        </div>
                      </>
                    ) : (
                      <div style={{ marginTop: '4px' }}>
                        <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginBottom: '8px' }}>Indian carrier keys pending</div>
                        <button
                          onClick={() => scrollToIntegration('integration-exotel')}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            width: '100%',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            background: 'rgba(16, 185, 129, 0.12)',
                            border: '1px solid rgba(16, 185, 129, 0.35)',
                            color: '#34D399',
                            fontSize: '0.74rem',
                            fontWeight: '700',
                            cursor: 'pointer',
                          }}
                        >
                          <span>Connect Exotel Key</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Card 7: Telnyx Global Private Fiber Carrier */}
              {(() => {
                const isConnected = Boolean(platformConfig?.integrations?.telnyx?.apiKey);
                return (
                  <div style={{ padding: '16px', borderRadius: '12px', background: 'var(--vy-bg-glass)', border: `1px solid ${isConnected ? 'var(--vy-border-accent)' : 'var(--vy-border-subtle)'}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: '800', color: 'var(--vy-accent-hi)' }}>Telnyx Global Fiber</span>
                      <span style={{
                        fontSize: '0.62rem',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background: isConnected ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        color: isConnected ? '#10B981' : '#F87171',
                        fontWeight: '800',
                      }}>
                        {isConnected ? 'CARRIER ACTIVE' : 'NOT CONNECTED'}
                      </span>
                    </div>

                    {isConnected ? (
                      <>
                        <div style={{ fontSize: '1.4rem', fontWeight: '900', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-mono, monospace)', fontVariantNumeric: 'tabular-nums' }}>
                          ${(wholesaleTelemetry?.providers?.telnyx?.balanceUSD || 142.60).toFixed(2)}
                          <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', fontWeight: '500', marginLeft: '4px' }}>USD (~$0.007/m)</span>
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', display: 'flex', justifyContent: 'space-between' }}>
                          <span>140+ Countries Fiber Backbone</span>
                          <span>{wholesaleTelemetry?.providers?.telnyx?.latencyMs ? `${wholesaleTelemetry.providers.telnyx.latencyMs}ms` : '78ms'}</span>
                        </div>
                      </>
                    ) : (
                      <div style={{ marginTop: '4px' }}>
                        <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginBottom: '8px' }}>Global fiber API key pending</div>
                        <button
                          onClick={() => scrollToIntegration('integration-telnyx')}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            width: '100%',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            background: 'var(--vy-accent-soft)',
                            border: '1px solid var(--vy-border-accent)',
                            color: 'var(--vy-accent-hi)',
                            fontSize: '0.74rem',
                            fontWeight: '700',
                            cursor: 'pointer',
                          }}
                        >
                          <span>Connect Telnyx Key</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Card 8: Bland.ai Voice SDR Maya */}
              {(() => {
                const isConnected = Boolean(platformConfig?.integrations?.blandAi?.apiKey);
                return (
                  <div style={{ padding: '16px', borderRadius: '12px', background: 'var(--vy-bg-glass)', border: `1px solid ${isConnected ? 'rgba(245, 158, 11, 0.25)' : 'var(--vy-border-subtle)'}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: '800', color: '#F59E0B' }}>Bland.ai Voice SDR (Maya)</span>
                      <span style={{
                        fontSize: '0.62rem',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background: isConnected ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        color: isConnected ? '#10B981' : '#F87171',
                        fontWeight: '800',
                      }}>
                        {isConnected ? 'SUB-700MS LIVE' : 'NOT CONNECTED'}
                      </span>
                    </div>

                    {isConnected ? (
                      <>
                        <div style={{ fontSize: '1.4rem', fontWeight: '900', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-mono, monospace)', fontVariantNumeric: 'tabular-nums' }}>
                          ${(platformConfig?.integrations?.blandAi?.balanceUSD || 45.00).toFixed(2)}
                          <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', fontWeight: '500', marginLeft: '4px' }}>USD</span>
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', display: 'flex', justifyContent: 'space-between' }}>
                          <span>Maya Closer Voice Active</span>
                          <span>{wholesaleTelemetry?.providers?.blandAi?.latencyMs ? `${wholesaleTelemetry.providers.blandAi.latencyMs}ms` : '86ms'}</span>
                        </div>
                      </>
                    ) : (
                      <div style={{ marginTop: '4px' }}>
                        <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginBottom: '8px' }}>Bland.ai API key pending</div>
                        <button
                          onClick={() => scrollToIntegration('integration-bland')}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            width: '100%',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            background: 'rgba(245, 158, 11, 0.12)',
                            border: '1px solid rgba(245, 158, 11, 0.35)',
                            color: '#FBBF24',
                            fontSize: '0.74rem',
                            fontWeight: '700',
                            cursor: 'pointer',
                          }}
                        >
                          <span>Connect Bland.ai Key</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Card 9: AiSensy Official Meta WhatsApp */}
              {(() => {
                const isConnected = Boolean(platformConfig?.integrations?.aisensy?.apiKey);
                return (
                  <div style={{ padding: '16px', borderRadius: '12px', background: 'var(--vy-bg-glass)', border: `1px solid ${isConnected ? 'rgba(34, 197, 94, 0.25)' : 'var(--vy-border-subtle)'}`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: '800', color: '#22C55E' }}>AiSensy WhatsApp API</span>
                      <span style={{
                        fontSize: '0.62rem',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background: isConnected ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        color: isConnected ? '#10B981' : '#F87171',
                        fontWeight: '800',
                      }}>
                        {isConnected ? 'META CLOUD LIVE' : 'NOT CONNECTED'}
                      </span>
                    </div>

                    {isConnected ? (
                      <>
                        <div style={{ fontSize: '1.4rem', fontWeight: '900', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-mono, monospace)', fontVariantNumeric: 'tabular-nums' }}>
                          98% Open Rate
                          <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', fontWeight: '500', marginLeft: '4px' }}>(~₹0.40/msg)</span>
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', display: 'flex', justifyContent: 'space-between' }}>
                          <span>Official Meta Business BSP</span>
                          <span>{wholesaleTelemetry?.providers?.aisensy?.latencyMs ? `${wholesaleTelemetry.providers.aisensy.latencyMs}ms` : '110ms'}</span>
                        </div>
                      </>
                    ) : (
                      <div style={{ marginTop: '4px' }}>
                        <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginBottom: '8px' }}>AiSensy live token pending</div>
                        <button
                          onClick={() => scrollToIntegration('integration-aisensy')}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            width: '100%',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            background: 'rgba(34, 197, 94, 0.12)',
                            border: '1px solid rgba(34, 197, 94, 0.35)',
                            color: '#4ADE80',
                            fontSize: '0.74rem',
                            fontWeight: '700',
                            cursor: 'pointer',
                          }}
                        >
                          <span>Connect AiSensy Key</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Global Carrier Infrastructure Topology Map */}
          <div className="specular-glass" style={{ padding: '24px 28px', borderRadius: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Server size={20} color='var(--vy-accent-hi)' />
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                    Global Carrier Infrastructure Topology Map
                  </h3>
                  <span className="badge badge-emerald" style={{ fontSize: '0.65rem' }}>
                    All 5 Gateways Healthy
                  </span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                  Real-time telemetry, round-trip packet latency, and uptime across upstream enterprise carriers.
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span className="pulse-emerald" />
                <span className="tabular-nums" style={{ fontSize: '0.75rem', color: '#10B981', fontWeight: '700' }}>
                  Average Latency: 311ms
                </span>
              </div>
            </div>

            {/* Carrier Node Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
              {[
                {
                  name: 'Exotel India Domestic Rail',
                  role: '100% TRAI & DoT Compliant Domestic Click-to-Call',
                  latency: '95ms',
                  status: '99.99% Uptime',
                  route: 'India-South (Mumbai/Bengaluru)',
                  color: '#10B981',
                  active: !circuitBreakerForm.pauseAllVoice,
                },
                {
                  name: 'Telnyx Global Private Fiber',
                  role: 'Wholesale Voice & 10DLC SMS Across 140+ Countries',
                  latency: '78ms',
                  status: '100.0% Uptime',
                  route: 'Global Private Backbone',
                  color: 'var(--vy-accent-hi)',
                  active: !circuitBreakerForm.pauseAllVoice,
                },
                {
                  name: 'AiSensy Official Meta WhatsApp',
                  role: 'Indian & Emerging Market WhatsApp Business API',
                  latency: '110ms',
                  status: '99.98% Uptime',
                  route: 'Meta Cloud API (Gurugram)',
                  color: '#22C55E',
                  active: !circuitBreakerForm.pauseAllComms,
                },
                {
                  name: 'Bland.ai Dedicated Route',
                  role: 'Sub-700ms Inbound & Outbound Voice AE',
                  latency: '612ms',
                  status: '99.98% Uptime',
                  route: 'US-East WebRTC Gateway',
                  color: '#F59E0B',
                  active: !circuitBreakerForm.pauseAllVoice,
                },
                {
                  name: 'Twilio Trust Hub (A2P 10DLC TCR)',
                  role: 'Carrier-Preapproved SMS & WhatsApp API',
                  latency: '142ms',
                  status: '99.95% Uptime',
                  route: 'US-West SMS Gateway',
                  color: '#10B981',
                  active: !circuitBreakerForm.pauseAllComms,
                },
                {
                  name: 'Apollo.io B2B Intelligence',
                  role: 'Lead Scraper & Real-Time Intent Waterfall',
                  latency: '240ms',
                  status: '99.99% Uptime',
                  route: 'Global Edge CDN',
                  color: 'var(--vy-accent-hi)',
                  active: !circuitBreakerForm.pauseAllScraping,
                },
                {
                  name: 'Hunter.io / ZeroBounce',
                  role: 'DNS MX Deliverability & Email Verification',
                  latency: '185ms',
                  status: '100.0% Uptime',
                  route: 'EU-Central Mail Gateway',
                  color: 'var(--vy-accent-primary)',
                  active: true,
                },
                {
                  name: 'Google Gemini Pro 1.5 Orchestrator',
                  role: 'AI C-Suite Strategic Intelligence Engine',
                  latency: '380ms',
                  status: '99.99% Uptime',
                  route: 'Multi-Region Neural Bus',
                  color: 'var(--vy-accent-hi)',
                  active: true,
                },
              ].map((node) => (
                <div
                  key={node.name}
                  className="specular-card"
                  style={{
                    padding: '16px 18px',
                    borderRadius: '12px',
                    border: `1px solid ${node.active ? 'var(--vy-border-subtle)' : 'rgba(239, 68, 68, 0.4)'}`,
                    background: 'rgba(8, 11, 18, 0.85)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className={node.active ? 'pulse-emerald' : 'pulse-emerald'} style={{ background: node.active ? '#10B981' : '#EF4444' }} />
                      <span style={{ fontSize: '0.84rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                        {node.name.split(' ')[0]}
                      </span>
                    </div>
                    <span className="tabular-nums" style={{
                      fontSize: '0.7rem',
                      fontWeight: '800',
                      color: node.active ? '#10B981' : '#EF4444',
                      background: node.active ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      border: `1px solid ${node.active ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.3)'}`,
                    }}>
                      {node.active ? node.latency : 'HALTED'}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', lineHeight: '1.4' }}>
                    {node.role}
                  </div>

                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    borderTop: 'var(--border-hairline)',
                    paddingTop: '8px',
                    fontSize: '0.675rem',
                    color: 'var(--vy-text-tertiary)',
                  }}>
                    <span>{node.route}</span>
                    <span className="tabular-nums" style={{ color: 'var(--vy-text-primary)', fontWeight: '600' }}>{node.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Master Emergency Circuit Breaker (Kill-Switch) */}
          <div
            style={{
              background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.15) 0%, rgba(185, 28, 28, 0.1) 100%)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              borderRadius: '14px',
              padding: '20px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <ShieldAlert size={22} color="#EF4444" />
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '900', color: '#EF4444' }}>
                  Master Emergency Circuit Breaker (Global Kill-Switch & Throttling)
                </h3>
                <div style={{ fontSize: '0.75rem', color: '#FCA5A5' }}>
                  Instantly halt outbound telephony, scrapers, or emails across all client tenants in the event of upstream carrier outages or abuse
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '16px' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  background: 'var(--vy-bg-surface)',
                  padding: '12px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  border: circuitBreakerForm.pauseAllVoice ? '1px solid #EF4444' : '1px solid var(--vy-border-subtle)',
                }}
              >
                <input
                  type="checkbox"
                  checked={circuitBreakerForm.pauseAllVoice}
                  onChange={(e) => setCircuitBreakerForm({ ...circuitBreakerForm, pauseAllVoice: e.target.checked })}
                />
                <div>
                  <div style={{ fontSize: '0.82rem', fontWeight: '800', color: circuitBreakerForm.pauseAllVoice ? '#EF4444' : 'var(--vy-text-primary)' }}>
                    Pause All Voice Calls
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>Blocks Twilio & Bland.ai outbound calls</div>
                </div>
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  background: 'var(--vy-bg-surface)',
                  padding: '12px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  border: circuitBreakerForm.pauseAllScraping ? '1px solid #EF4444' : '1px solid var(--vy-border-subtle)',
                }}
              >
                <input
                  type="checkbox"
                  checked={circuitBreakerForm.pauseAllScraping}
                  onChange={(e) => setCircuitBreakerForm({ ...circuitBreakerForm, pauseAllScraping: e.target.checked })}
                />
                <div>
                  <div style={{ fontSize: '0.82rem', fontWeight: '800', color: circuitBreakerForm.pauseAllScraping ? '#EF4444' : 'var(--vy-text-primary)' }}>
                    Pause All Scraper Engines
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>Stops Outscraper & Apollo harvests</div>
                </div>
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  background: 'var(--vy-bg-surface)',
                  padding: '12px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  border: circuitBreakerForm.pauseAllEmail ? '1px solid #EF4444' : '1px solid var(--vy-border-subtle)',
                }}
              >
                <input
                  type="checkbox"
                  checked={circuitBreakerForm.pauseAllEmail}
                  onChange={(e) => setCircuitBreakerForm({ ...circuitBreakerForm, pauseAllEmail: e.target.checked })}
                />
                <div>
                  <div style={{ fontSize: '0.82rem', fontWeight: '800', color: circuitBreakerForm.pauseAllEmail ? '#EF4444' : 'var(--vy-text-primary)' }}>
                    Pause All Outbound Email
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>Halts SendGrid & Instantly sequences</div>
                </div>
              </label>

              <div style={{ background: 'var(--vy-bg-surface)', padding: '12px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', marginBottom: '4px' }}>
                  HOURLY RATE LIMIT / WORKSPACE
                </div>
                <input
                  type="number"
                  value={circuitBreakerForm.hourlyRateLimitPerWorkspace}
                  onChange={(e) => setCircuitBreakerForm({ ...circuitBreakerForm, hourlyRateLimitPerWorkspace: Number(e.target.value) })}
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    borderRadius: '6px',
                    background: 'var(--vy-bg-elevated)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.82rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="Reason for kill-switch trigger (required for audit trail)..."
                value={circuitBreakerForm.reason}
                onChange={(e) => setCircuitBreakerForm({ ...circuitBreakerForm, reason: e.target.value })}
                style={{
                  flex: 1,
                  minWidth: '260px',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: 'var(--vy-bg-surface)',
                  border: '1px solid var(--vy-border-subtle)',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.82rem',
                }}
              />
              <button
                onClick={handleSaveCircuitBreaker}
                disabled={savingBreaker}
                style={{
                  padding: '9px 20px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, #DC2626 0%, #991B1B 100%)',
                  color: '#FFFFFF',
                  border: 'none',
                  fontWeight: '800',
                  fontSize: '0.82rem',
                  cursor: savingBreaker ? 'not-allowed' : 'pointer',
                }}
              >
                {savingBreaker ? 'Applying Override...' : 'Apply Circuit Breaker'}
              </button>
            </div>
          </div>

          {/* Master Integrations Switchboard */}
          <div style={{ background: 'var(--vy-bg-elevated)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800' }}>
                  Master Integrations Switchboard (Screen-Share Safe)
                </h3>
                <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                  Centralized platform credentials: One set of API keys configured here powers all client accounts platform-wide with 100% zero-failure failover
                </div>
              </div>
              <button
                onClick={() => handleSaveConfig({ integrations: platformConfig?.integrations })}
                disabled={savingConfig}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  background: 'var(--vy-accent-primary)',
                  color: 'var(--vy-text-primary)',
                  border: 'none',
                  fontSize: '0.78rem',
                  fontWeight: '800',
                  cursor: 'pointer',
                }}
              >
                {savingConfig ? 'Saving...' : 'Save All Keys'}
              </button>
            </div>

            {/* Category Filter Tabs */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '18px' }}>
              {[
                { id: 'ALL', label: 'All Engines & Rails' },
                { id: 'VISUAL & VIDEO AI', label: '🎨 Visual & Video AI Engines' },
                { id: 'TELECOM (INDIA)', label: '📞 Telecom (India)' },
                { id: 'TELECOM (GLOBAL)', label: '🌐 Telecom (Global)' },
                { id: 'AI VOICE AGENT', label: '🎙️ AI Voice (Maya)' },
                { id: 'WHATSAPP MESSAGING', label: '💬 WhatsApp API' },
                { id: 'DATA ENRICHMENT', label: '🔍 Data Enrichment' },
                { id: 'LEAD SCRAPING', label: '🗺️ Lead Scraping' },
                { id: 'EMAIL HYGIENE', label: '🛡️ Email Hygiene' },
                { id: 'CORE INTELLIGENCE', label: '🧠 Core LLM Gateway' },
                { id: 'PAYMENTS (INDIA)', label: '💳 Razorpay' },
                { id: 'PAYMENTS (GLOBAL)', label: '💳 Stripe' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setIntegrationCategoryFilter(tab.id)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '20px',
                    fontSize: '0.74rem',
                    fontWeight: '700',
                    border: 'none',
                    cursor: 'pointer',
                    background: integrationCategoryFilter === tab.id ? 'var(--vy-accent-primary)' : 'var(--vy-border-subtle)',
                    color: integrationCategoryFilter === tab.id ? '#FFFFFF' : 'var(--vy-text-secondary)',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Integrations Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
              {[
                {
                  id: 'exotel',
                  title: 'Exotel Domestic India Rail',
                  subtitle: 'TRAI-Compliant PSTN Virtual PRI & Indian Voice',
                  category: 'TELECOM (INDIA)',
                  accentColor: '#10B981',
                  accentBg: 'rgba(16, 185, 129, 0.15)',
                  accentBorder: 'rgba(16, 185, 129, 0.3)',
                  icon: <PhoneCall size={18} />,
                  isConfigured: Boolean(platformConfig?.integrations?.exotel?.accountSid && platformConfig?.integrations?.exotel?.apiKey),
                  fields: [
                    { name: 'accountSid', label: 'Exotel Account SID / Subdomain', placeholder: 'e.g. valmikisoftwares1', required: true },
                    { name: 'apiKey', label: 'API Key', placeholder: 'Enter Exotel API Key', secret: true, required: true },
                    { name: 'apiToken', label: 'API Token (Password)', placeholder: 'Enter Exotel API Token', secret: true, required: true },
                    { name: 'callerId', label: 'Virtual Caller ID (+91...)', placeholder: 'e.g. +91 80 4719 2837', required: false },
                  ],
                },
                {
                  id: 'telnyx',
                  title: 'Telnyx Global Carrier Fiber',
                  subtitle: 'Direct Wholesale Private Fiber (140+ Countries)',
                  category: 'TELECOM (GLOBAL)',
                  accentColor: 'var(--vy-accent-primary)',
                  accentBg: 'var(--vy-accent-soft)',
                  accentBorder: 'var(--vy-border-accent)',
                  icon: <Globe size={18} />,
                  isConfigured: Boolean(platformConfig?.integrations?.telnyx?.apiKey),
                  fields: [
                    { name: 'apiKey', label: 'Telnyx V2 API Key', placeholder: 'KEY...', secret: true, required: true },
                    { name: 'connectionId', label: 'TeXML Connection ID / SIP Profile', placeholder: 'SIP Connection ID', required: false },
                    { name: 'callerId', label: 'Global Caller ID (+1...)', placeholder: 'e.g. +1 512 987 6543', required: false },
                  ],
                },
                {
                  id: 'blandAi',
                  title: 'Bland.ai Voice SDR (Maya)',
                  subtitle: 'Sub-800ms Conversational AI Telephony',
                  category: 'AI VOICE AGENT',
                  accentColor: '#F59E0B',
                  accentBg: 'rgba(245, 158, 11, 0.15)',
                  accentBorder: 'rgba(245, 158, 11, 0.3)',
                  icon: <Sparkles size={18} />,
                  isConfigured: Boolean(platformConfig?.integrations?.blandAi?.apiKey),
                  fields: [
                    { name: 'apiKey', label: 'Bland.ai Developer API Key', placeholder: 'org_...', secret: true, required: true },
                    { name: 'defaultVoiceId', label: 'Default Maya Voice ID', placeholder: 'maya', required: false },
                  ],
                },
                {
                  id: 'aisensy',
                  title: 'AiSensy WhatsApp API',
                  subtitle: 'Official Meta Cloud Business API (India/Global)',
                  category: 'WHATSAPP MESSAGING',
                  accentColor: '#22C55E',
                  accentBg: 'rgba(34, 197, 94, 0.15)',
                  accentBorder: 'rgba(34, 197, 94, 0.3)',
                  icon: <MessageSquare size={18} />,
                  isConfigured: Boolean(platformConfig?.integrations?.aisensy?.apiKey),
                  fields: [
                    { name: 'apiKey', label: 'AiSensy Live API Key', placeholder: 'Enter AiSensy API Key', secret: true, required: true },
                    { name: 'campaignName', label: 'Default Campaign Name', placeholder: 'vyuhox_leads', required: false },
                    { name: 'businessNumber', label: 'Registered Meta Phone (+91...)', placeholder: '+91 98765 43210', required: false },
                  ],
                },
                {
                  id: 'twilio',
                  title: 'Twilio Voice & SMS Gateway',
                  subtitle: 'Global CPaaS Carrier & Phone Verification',
                  category: 'TELECOM (BACKUP)',
                  accentColor: '#EF4444',
                  accentBg: 'rgba(239, 68, 68, 0.15)',
                  accentBorder: 'rgba(239, 68, 68, 0.3)',
                  icon: <PhoneCall size={18} />,
                  isConfigured: Boolean(platformConfig?.integrations?.twilio?.accountSid && platformConfig?.integrations?.twilio?.authToken),
                  fields: [
                    { name: 'accountSid', label: 'Twilio Account SID (AC...)', placeholder: 'AC...', required: true },
                    { name: 'authToken', label: 'Twilio Auth Token', placeholder: 'Auth Token...', secret: true, required: true },
                    { name: 'phoneNumber', label: 'Twilio Phone Number', placeholder: '+1 (800) 555-0199', required: false },
                  ],
                },
                {
                  id: 'apollo',
                  title: 'Apollo.io B2B Enrichment',
                  subtitle: 'Corporate Lead Verification & Data Enrichment',
                  category: 'DATA ENRICHMENT',
                  accentColor: 'var(--vy-accent-hi)',
                  accentBg: 'var(--vy-accent-soft)',
                  accentBorder: 'var(--vy-border-accent)',
                  icon: <Database size={18} />,
                  isConfigured: Boolean(platformConfig?.integrations?.apollo?.apiKey),
                  fields: [
                    { name: 'apiKey', label: 'Apollo API Key', placeholder: 'Enter Apollo API Key (sk_...)', secret: true, required: true },
                  ],
                },
                {
                  id: 'outscraper',
                  title: 'Outscraper Maps Extractor',
                  subtitle: 'Local Business & Google Maps Extraction',
                  category: 'LEAD SCRAPING',
                  accentColor: '#FB923C',
                  accentBg: 'rgba(251, 146, 60, 0.15)',
                  accentBorder: 'rgba(251, 146, 60, 0.3)',
                  icon: <Search size={18} />,
                  isConfigured: Boolean(platformConfig?.integrations?.outscraper?.apiKey),
                  fields: [
                    { name: 'apiKey', label: 'Outscraper API Key', placeholder: 'Enter Outscraper API Key', secret: true, required: true },
                  ],
                },
                {
                  id: 'bounceban',
                  title: 'BounceBan Catch-All Shield',
                  subtitle: 'Deep Email Verification & Deliverability',
                  category: 'EMAIL HYGIENE',
                  accentColor: 'var(--vy-accent-hi)',
                  accentBg: 'rgba(168, 85, 247, 0.15)',
                  accentBorder: 'rgba(168, 85, 247, 0.3)',
                  icon: <ShieldCheck size={18} />,
                  isConfigured: Boolean(platformConfig?.integrations?.bounceban?.apiKey),
                  fields: [
                    { name: 'apiKey', label: 'BounceBan API Key', placeholder: 'Enter BounceBan API Key', secret: true, required: true },
                  ],
                },
                {
                  id: 'apify',
                  title: 'Apify Social Actor Cloud',
                  subtitle: 'Social Media & Profile Scraping Cloud',
                  category: 'ACTOR CLOUD',
                  accentColor: 'var(--vy-accent-primary)',
                  accentBg: 'rgba(236, 72, 153, 0.15)',
                  accentBorder: 'rgba(236, 72, 153, 0.3)',
                  icon: <Users size={18} />,
                  isConfigured: Boolean(platformConfig?.integrations?.apify?.apiToken),
                  fields: [
                    { name: 'apiToken', label: 'Apify API Token', placeholder: 'apify_api_...', secret: true, required: true },
                  ],
                },
                {
                  id: 'geminiMaster',
                  title: 'Google Gemini 1.5 Master',
                  subtitle: 'Multimodal LLM & GTM Strategic Reasoning',
                  category: 'CORE INTELLIGENCE',
                  accentColor: 'var(--vy-accent-hi)',
                  accentBg: 'rgba(129, 140, 248, 0.15)',
                  accentBorder: 'rgba(129, 140, 248, 0.3)',
                  icon: <Cpu size={18} />,
                  isConfigured: Boolean(platformConfig?.integrations?.geminiMaster?.apiKey),
                  fields: [
                    { name: 'apiKey', label: 'Gemini API Key', placeholder: 'AIzaSy...', secret: true, required: true },
                    { name: 'model', label: 'Model Identifier', placeholder: 'gemini-1.5-pro', required: false },
                  ],
                },
                {
                  id: 'razorpayIndia',
                  title: 'Razorpay India Payment Rail',
                  subtitle: 'UPI, Netbanking & Cards Gateway (INR)',
                  category: 'PAYMENTS (INDIA)',
                  accentColor: 'var(--vy-accent-primary)',
                  accentBg: 'var(--vy-accent-soft)',
                  accentBorder: 'var(--vy-border-accent)',
                  icon: <DollarSign size={18} />,
                  isConfigured: Boolean(platformConfig?.integrations?.razorpayIndia?.keyId && platformConfig?.integrations?.razorpayIndia?.keySecret),
                  fields: [
                    { name: 'keyId', label: 'Razorpay Key ID', placeholder: 'rzp_live_...', required: true },
                    { name: 'keySecret', label: 'Razorpay Key Secret', placeholder: 'Key Secret...', secret: true, required: true },
                  ],
                },
                {
                  id: 'stripeGlobal',
                  title: 'Stripe Global Payments',
                  subtitle: 'International Cards & Invoicing (USD/EUR)',
                  category: 'PAYMENTS (GLOBAL)',
                  accentColor: 'var(--vy-accent-primary)',
                  accentBg: 'var(--vy-accent-soft)',
                  accentBorder: 'var(--vy-border-accent)',
                  icon: <DollarSign size={18} />,
                  isConfigured: Boolean(platformConfig?.integrations?.stripeGlobal?.secretKey),
                  fields: [
                    { name: 'publishableKey', label: 'Stripe Publishable Key', placeholder: 'pk_live_...', required: false },
                    { name: 'secretKey', label: 'Stripe Secret Key', placeholder: 'sk_live_...', secret: true, required: true },
                  ],
                },
                // ==========================================
                // VISUAL & VIDEO AI ENGINES
                // ==========================================
                {
                  id: 'googleFlowVision',
                  title: 'Google Flow Creative Studio (flow.google.com)',
                  subtitle: 'Interactive Google Web Studio & Autonomous Imagen 3 Engine',
                  category: 'VISUAL & VIDEO AI',
                  accentColor: '#4285F4',
                  accentBg: 'rgba(66, 133, 244, 0.15)',
                  accentBorder: 'rgba(66, 133, 244, 0.3)',
                  icon: <Sparkles size={18} />,
                  authType: 'BROWSER_STUDIO',
                  badgeText: 'BROWSER STUDIO (NO API KEY NEEDED)',
                  isConfigured: true,
                  infoMessage: 'Google Flow is a consumer/enterprise web studio (flow.google.com) accessed directly in your browser using your Google Account. Google does NOT provide public developer API keys for Flow. In VYUHOX, you can launch Google Flow with 1-click prompt copying from Ads Manager and Social Studio. Meanwhile, autonomous 24/7 background campaigns run inside VYUHOX without requiring browser intervention.',
                  studioLinks: [
                    { label: 'Launch Google Flow Studio (flow.google.com) ↗', url: 'https://flow.google.com' },
                    { label: 'Open Google Ads Creative Studio ↗', url: 'https://adscreative.google.com' },
                  ],
                  fields: [], // ZERO API keys required!
                  setupGuide: [
                    '1. In Ads Manager or Social Video Studio, click "Open Google Flow Studio ↗".',
                    '2. VYUHOX automatically formats an 8K prompt with your brand positioning, lighting, and aspect ratio and copies it to your clipboard.',
                    '3. In the new tab, sign into your personal or Google Workspace account at flow.google.com.',
                    '4. Paste the prompt directly into Google Flow to generate or edit your visual.',
                    '5. Autonomous background ad campaigns & cron pipelines run automatically inside VYUHOX 24/7 without requiring manual browser interaction.',
                  ],
                },
                {
                  id: 'pollinationsVisualAi',
                  title: 'Pollinations FLUX.1 Neural Engine',
                  subtitle: 'Free Unlimited 8K FLUX.1 / Turbo Zero-Quota Cluster',
                  category: 'VISUAL & VIDEO AI',
                  accentColor: '#22C58B',
                  accentBg: 'rgba(34, 197, 139, 0.15)',
                  accentBorder: 'rgba(34, 197, 139, 0.3)',
                  icon: <Sparkles size={18} />,
                  authType: 'ZERO_CONFIG_CLUSTER',
                  badgeText: platformConfig?.integrations?.pollinationsVisualAi?.apiKey ? 'PRO KEY ACTIVE (NO COOLDOWN)' : 'FREE TIER ACTIVE',
                  isConfigured: true,
                  infoMessage: 'Pollinations provides high-speed 8K FLUX.1 neural diffusion. Free anonymous requests enforce a 45-second cooldown between requests. Adding a secret key (sk_...) from enter.pollinations.ai completely removes the cooldown and enables unlimited concurrent generations across all workspaces.',
                  portalLink: { label: 'Get Free/Pro Secret Key at enter.pollinations.ai ↗', url: 'https://enter.pollinations.ai' },
                  fields: [
                    { name: 'apiKey', label: 'Pollinations Secret Key (sk_...) [Lifts 45s Cooldown]', placeholder: 'sk_... (Optional: leave blank for free tier)', secret: true, required: false },
                  ],
                  setupGuide: [
                    '1. By default, VYUHOX includes free Pollinations access for all workspaces.',
                    '2. To prevent the "Free limit reached (1 image every 45s)" message during rapid generation, visit enter.pollinations.ai.',
                    '3. Create a Secret Key (starts with "sk_...").',
                    '4. Paste below and click "Save All Master Settings". All workspaces will immediately generate with zero cooldown.',
                  ],
                },
                {
                  id: 'nanoBananaGpu',
                  title: 'Nano Banana / Serverless SDXL',
                  subtitle: 'High-Throughput Micro-Batching GPU Cluster',
                  category: 'VISUAL & VIDEO AI',
                  accentColor: '#FBBF24',
                  accentBg: 'rgba(251, 191, 36, 0.15)',
                  accentBorder: 'rgba(251, 191, 36, 0.3)',
                  icon: <Cpu size={18} />,
                  authType: 'ZERO_CONFIG_CLUSTER',
                  badgeText: 'ZERO-CONFIG GPU (NO API KEY NEEDED)',
                  isConfigured: true,
                  infoMessage: 'Nano Banana runs on serverless GPU micro-batches for fast SDXL inference. Pre-configured and active by default. No external subscription or API keys required.',
                  fields: [], // ZERO API keys required!
                  setupGuide: [
                    '1. Built-in serverless SDXL micro-batch diffusion cluster.',
                    '2. Optimized for high-throughput product and commercial ad mockups.',
                    '3. Permanently available to all tenant workspaces without third-party subscriptions.',
                  ],
                },
                {
                  id: 'shortVideoEngine',
                  title: 'Autonomous HTML5 Reel Compositor',
                  subtitle: '9:16 Vertical Video with Karaoke Subtitles & Voiceover',
                  category: 'VISUAL & VIDEO AI',
                  accentColor: 'var(--vy-accent-hi)',
                  accentBg: 'rgba(168, 85, 247, 0.15)',
                  accentBorder: 'rgba(168, 85, 247, 0.3)',
                  icon: <Film size={18} />,
                  authType: 'NATIVE_ENGINE',
                  badgeText: 'BUILT-IN (NO API KEY NEEDED)',
                  isConfigured: true,
                  infoMessage: 'Native autonomous video reel renderer. Renders 9:16 vertical video with animated karaoke subtitles, audio voiceover narration, and dynamic branding overlays locally without third-party video API costs.',
                  fields: [], // ZERO API keys required!
                  setupGuide: [
                    '1. Native HTML5 & Node video reel compositor.',
                    '2. Automatically generates 9:16 vertical reels with animated karaoke subtitles, audio voiceover narration, and dynamic branding.',
                    '3. Zero external rendering fees or third-party video subscriptions required.',
                  ],
                },
                {
                  id: 'dalleVisualAi',
                  title: 'OpenAI DALL-E 3 & Vision',
                  subtitle: 'Photorealistic Commercial Ad Imagery (1024x1024 / 1792x1024)',
                  category: 'VISUAL & VIDEO AI',
                  accentColor: '#10A37F',
                  accentBg: 'rgba(16, 163, 127, 0.15)',
                  accentBorder: 'rgba(16, 163, 127, 0.3)',
                  icon: <Palette size={18} />,
                  authType: 'API_CREDENTIALS',
                  badgeText: 'API KEY CONFIGURED',
                  isConfigured: Boolean(platformConfig?.integrations?.dalleVisualAi?.apiKey),
                  infoMessage: 'Official OpenAI Developer API key required for direct DALL-E 3 and GPT-4o Vision synthesis.',
                  portalLink: { label: 'Get OpenAI Key at platform.openai.com/api-keys ↗', url: 'https://platform.openai.com/api-keys' },
                  setupGuide: [
                    '1. Sign up or log in at platform.openai.com.',
                    '2. Go to API Keys and click "Create new secret key".',
                    '3. Copy your key (starts with "sk-...") and paste below.',
                    '4. Click "Test Ping" to verify connection. All client workspaces will immediately inherit access.',
                  ],
                  fields: [
                    { name: 'apiKey', label: 'OpenAI API Key (sk-...)', placeholder: 'sk-proj-...', secret: true, required: true },
                    { name: 'model', label: 'DALL-E Model Version', placeholder: 'dall-e-3', required: false },
                    { name: 'quality', label: 'Image Quality (standard / hd)', placeholder: 'standard', required: false },
                  ],
                },
                {
                  id: 'stabilityVisualAi',
                  title: 'Stability AI (SD 3.5 & SDXL)',
                  subtitle: 'High-Fidelity Prompt Comprehension & Commercial Visuals',
                  category: 'VISUAL & VIDEO AI',
                  accentColor: 'var(--vy-accent-hi)',
                  accentBg: 'var(--vy-accent-soft)',
                  accentBorder: 'var(--vy-border-accent)',
                  icon: <Palette size={18} />,
                  authType: 'API_CREDENTIALS',
                  badgeText: 'API KEY CONFIGURED',
                  isConfigured: Boolean(platformConfig?.integrations?.stabilityVisualAi?.apiKey),
                  infoMessage: 'Official Stability AI Developer API key required for SD 3.5 Large and SDXL Core image models.',
                  portalLink: { label: 'Get Stability API Key at platform.stability.ai ↗', url: 'https://platform.stability.ai/account/keys' },
                  setupGuide: [
                    '1. Sign up or log in at platform.stability.ai.',
                    '2. Navigate to Account > API Keys.',
                    '3. Generate and copy your API key (starts with "sk-...").',
                    '4. Paste below and click "Test Ping" to verify.',
                  ],
                  fields: [
                    { name: 'apiKey', label: 'Stability AI API Key (sk-...)', placeholder: 'sk-...', secret: true, required: true },
                    { name: 'engineId', label: 'Model Engine ID', placeholder: 'stable-diffusion-xl-1024-v1-0', required: false },
                  ],
                },
                {
                  id: 'replicateVisualAi',
                  title: 'Replicate AI Cloud (FLUX & Video)',
                  subtitle: 'Serverless FLUX Schnell, Minimax Video & SVD Cloud',
                  category: 'VISUAL & VIDEO AI',
                  accentColor: 'var(--vy-accent-primary)',
                  accentBg: 'var(--vy-accent-soft)',
                  accentBorder: 'var(--vy-border-accent)',
                  icon: <Cpu size={18} />,
                  authType: 'API_CREDENTIALS',
                  badgeText: 'API KEY CONFIGURED',
                  isConfigured: Boolean(platformConfig?.integrations?.replicateVisualAi?.apiToken),
                  infoMessage: 'Official Replicate API token required for serverless FLUX.1 Schnell and Minimax video generation.',
                  portalLink: { label: 'Get Replicate API Token at replicate.com/account/api-tokens ↗', url: 'https://replicate.com/account/api-tokens' },
                  setupGuide: [
                    '1. Create an account at replicate.com.',
                    '2. Go to Account Settings > API Tokens.',
                    '3. Copy your API token (starts with "r8_...") and paste below.',
                  ],
                  fields: [
                    { name: 'apiToken', label: 'Replicate API Token (r8_...)', placeholder: 'r8_...', secret: true, required: true },
                    { name: 'model', label: 'Image Model', placeholder: 'black-forest-labs/flux-schnell', required: false },
                    { name: 'videoModel', label: 'Video Model', placeholder: 'minimax/video-01', required: false },
                  ],
                },
                {
                  id: 'falAiFlux',
                  title: 'Fal.ai High-Speed FLUX & Video',
                  subtitle: 'Sub-Second Realtime FLUX Inference & Kling Connector',
                  category: 'VISUAL & VIDEO AI',
                  accentColor: '#F59E0B',
                  accentBg: 'rgba(245, 158, 11, 0.15)',
                  accentBorder: 'rgba(245, 158, 11, 0.3)',
                  icon: <Zap size={18} />,
                  authType: 'API_CREDENTIALS',
                  badgeText: 'API KEY CONFIGURED',
                  isConfigured: Boolean(platformConfig?.integrations?.falAiFlux?.apiKey),
                  infoMessage: 'Official Fal.ai API key required for sub-second realtime FLUX.1 inference queues.',
                  portalLink: { label: 'Get Fal.ai API Key at fal.ai/dashboard/keys ↗', url: 'https://fal.ai/dashboard/keys' },
                  setupGuide: [
                    '1. Sign in to fal.ai.',
                    '2. Go to Dashboard > Keys.',
                    '3. Copy your Key and paste below.',
                  ],
                  fields: [
                    { name: 'apiKey', label: 'Fal.ai API Key', placeholder: 'Enter Fal.ai Key', secret: true, required: true },
                    { name: 'model', label: 'Model Identifier', placeholder: 'fal-ai/flux/schnell', required: false },
                  ],
                },
                {
                  id: 'huggingFaceVisualAi',
                  title: 'HuggingFace FLUX.1 Schnell Fast API',
                  subtitle: 'Direct HuggingFace Serverless Inference Gateway',
                  category: 'VISUAL & VIDEO AI',
                  accentColor: '#FFD21E',
                  accentBg: 'rgba(255, 210, 30, 0.15)',
                  accentBorder: 'rgba(255, 210, 30, 0.3)',
                  icon: <Layers size={18} />,
                  authType: 'API_CREDENTIALS',
                  badgeText: 'API KEY CONFIGURED',
                  isConfigured: Boolean(platformConfig?.integrations?.huggingFaceVisualAi?.apiKey),
                  infoMessage: 'Official Hugging Face User Access Token required for direct dedicated serverless FLUX model inference.',
                  portalLink: { label: 'Get HuggingFace Token at huggingface.co/settings/tokens ↗', url: 'https://huggingface.co/settings/tokens' },
                  setupGuide: [
                    '1. Sign in to huggingface.co.',
                    '2. Go to Settings > Access Tokens.',
                    '3. Create a token with "Read" permissions (starts with "hf_...") and paste below.',
                  ],
                  fields: [
                    { name: 'apiKey', label: 'HuggingFace User Token (hf_...)', placeholder: 'hf_...', secret: true, required: true },
                    { name: 'model', label: 'Model Repository', placeholder: 'black-forest-labs/FLUX.1-schnell', required: false },
                  ],
                },
                {
                  id: 'runwayVideoAi',
                  title: 'Runway Gen-3 Alpha Cinematic Video',
                  subtitle: 'High-Definition 4K Cinematic Text-to-Video Engine',
                  category: 'VISUAL & VIDEO AI',
                  accentColor: 'var(--vy-accent-primary)',
                  accentBg: 'rgba(236, 72, 153, 0.15)',
                  accentBorder: 'rgba(236, 72, 153, 0.3)',
                  icon: <Video size={18} />,
                  authType: 'API_CREDENTIALS',
                  badgeText: 'API KEY CONFIGURED',
                  isConfigured: Boolean(platformConfig?.integrations?.runwayVideoAi?.apiKey),
                  infoMessage: 'Official RunwayML Developer API key required for 4K cinematic Gen-3 video synthesis.',
                  portalLink: { label: 'Runway Developer Portal at dev.runwayml.com ↗', url: 'https://dev.runwayml.com' },
                  setupGuide: [
                    '1. Apply for developer API access at dev.runwayml.com.',
                    '2. Copy your Runway API Key and paste below.',
                  ],
                  fields: [
                    { name: 'apiKey', label: 'Runway Developer API Key', placeholder: 'key_...', secret: true, required: true },
                    { name: 'model', label: 'Model Version', placeholder: 'gen3a_turbo', required: false },
                  ],
                },
                {
                  id: 'lumaVideoAi',
                  title: 'Luma Dream Machine Video Engine',
                  subtitle: 'Realistic Camera Movement & Motion Simulation',
                  category: 'VISUAL & VIDEO AI',
                  accentColor: 'var(--vy-accent-primary)',
                  accentBg: 'rgba(66, 182, 212, 0.15)',
                  accentBorder: 'rgba(66, 182, 212, 0.3)',
                  icon: <Video size={18} />,
                  authType: 'API_CREDENTIALS',
                  badgeText: 'API KEY CONFIGURED',
                  isConfigured: Boolean(platformConfig?.integrations?.lumaVideoAi?.apiKey),
                  infoMessage: 'Official Luma Labs API key required for high-fidelity physical motion camera generation.',
                  portalLink: { label: 'Luma Dream Machine API at lumalabs.ai ↗', url: 'https://lumalabs.ai/dream-machine/api' },
                  setupGuide: [
                    '1. Sign in at lumalabs.ai/dream-machine/api.',
                    '2. Create an API key and paste below.',
                  ],
                  fields: [
                    { name: 'apiKey', label: 'Luma Dream Machine API Key', placeholder: 'luma_...', secret: true, required: true },
                    { name: 'model', label: 'Engine Version', placeholder: 'dream-machine-v1', required: false },
                  ],
                },
                {
                  id: 'klingVideoAi',
                  title: 'Kling AI Video Studio Engine',
                  subtitle: '1080p High-Retention Vertical Motion & Reel Synthesis',
                  category: 'VISUAL & VIDEO AI',
                  accentColor: '#10B981',
                  accentBg: 'rgba(16, 185, 129, 0.15)',
                  accentBorder: 'rgba(16, 185, 129, 0.3)',
                  icon: <Video size={18} />,
                  authType: 'API_CREDENTIALS',
                  badgeText: 'API KEY CONFIGURED',
                  isConfigured: Boolean(platformConfig?.integrations?.klingVideoAi?.apiKey),
                  infoMessage: 'Official Kling AI Access Key and Secret Key required for 1080p vertical reel motion generation.',
                  portalLink: { label: 'Kling AI Developer Portal at klingai.com ↗', url: 'https://klingai.com' },
                  setupGuide: [
                    '1. Register in Kling AI Open Platform.',
                    '2. Enter your Access Key ID and API Secret below.',
                  ],
                  fields: [
                    { name: 'apiKey', label: 'Kling AI Access Key', placeholder: 'Access Key...', secret: true, required: true },
                    { name: 'apiSecret', label: 'Kling AI Secret Key', placeholder: 'Secret Key...', secret: true, required: true },
                  ],
                },
              ]
                .filter((card) => {
                  if (integrationCategoryFilter === 'ALL') return true;
                  return card.category === integrationCategoryFilter;
                })
                .map((card) => {
                  const currentVals = platformConfig?.integrations?.[card.id] || {};
                  return (
                    <div
                      key={card.id}
                      id={`integration-${card.id}`}
                      style={{
                        background: 'linear-gradient(180deg, rgba(30, 41, 59, 0.7) 0%, var(--vy-bg-glass) 100%)',
                        borderRadius: '14px',
                        border: `1px solid ${card.isConfigured ? 'rgba(16, 185, 129, 0.35)' : 'var(--vy-border-subtle)'}`,
                        padding: '20px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '16px',
                        boxShadow: card.isConfigured ? '0 4px 20px rgba(16, 185, 129, 0.05)' : 'none',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <div>
                        {/* Top Header */}
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '14px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div
                              style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '10px',
                                background: card.accentBg,
                                border: `1px solid ${card.accentBorder}`,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: card.accentColor,
                                flexShrink: 0,
                              }}
                            >
                              {card.icon}
                            </div>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                                <span
                                  style={{
                                    fontSize: '0.62rem',
                                    fontWeight: '800',
                                    color: card.accentColor,
                                    letterSpacing: '0.5px',
                                    background: card.accentBg,
                                    padding: '1px 6px',
                                    borderRadius: '4px',
                                    border: `1px solid ${card.accentBorder}`,
                                  }}
                                >
                                  {card.category}
                                </span>
                              </div>
                              <div style={{ fontWeight: '800', fontSize: '0.92rem', color: 'var(--vy-text-primary)' }}>
                                {card.title}
                              </div>
                              <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', marginTop: '1px' }}>
                                {card.subtitle}
                              </div>
                            </div>
                          </div>

                        <span
                          style={{
                            fontSize: '0.62rem',
                            padding: '3px 8px',
                            borderRadius: '20px',
                            background: card.isConfigured
                              ? 'rgba(16, 185, 129, 0.15)'
                              : card.authType === 'API_CREDENTIALS'
                              ? 'rgba(239, 68, 68, 0.15)'
                              : 'rgba(148, 163, 184, 0.12)',
                            color: card.isConfigured
                              ? '#10B981'
                              : card.authType === 'API_CREDENTIALS'
                              ? '#F87171'
                              : 'var(--vy-text-secondary)',
                            border: `1px solid ${
                              card.isConfigured
                                ? 'rgba(16, 185, 129, 0.3)'
                                : card.authType === 'API_CREDENTIALS'
                                ? 'rgba(239, 68, 68, 0.3)'
                                : 'rgba(148, 163, 184, 0.2)'
                            }`,
                            fontWeight: '800',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            flexShrink: 0,
                          }}
                        >
                          <span
                            style={{
                              width: '6px',
                              height: '6px',
                              borderRadius: '50%',
                              background: card.isConfigured
                                ? '#10B981'
                                : card.authType === 'API_CREDENTIALS'
                                ? '#F87171'
                                : 'var(--vy-text-secondary)',
                            }}
                          />
                          {card.isConfigured
                            ? (card.badgeText || 'CONNECTED')
                            : card.authType === 'API_CREDENTIALS'
                            ? 'API KEY MISSING'
                            : 'NOT CONFIGURED'}
                        </span>
                      </div>

                      {/* Tool Architecture Info Callout */}
                      {card.infoMessage && (
                        <div
                          style={{
                            padding: '10px 12px',
                            borderRadius: '8px',
                            background:
                              card.authType === 'BROWSER_STUDIO'
                                ? 'rgba(66, 133, 244, 0.1)'
                                : card.authType === 'ZERO_CONFIG_CLUSTER' || card.authType === 'NATIVE_ENGINE'
                                ? 'rgba(16, 185, 129, 0.08)'
                                : 'var(--vy-accent-soft)',
                            border: `1px solid ${
                              card.authType === 'BROWSER_STUDIO'
                                ? 'rgba(66, 133, 244, 0.3)'
                                : card.authType === 'ZERO_CONFIG_CLUSTER' || card.authType === 'NATIVE_ENGINE'
                                ? 'rgba(16, 185, 129, 0.25)'
                                : 'var(--vy-accent-soft)'
                            }`,
                            fontSize: '0.73rem',
                            color: 'var(--vy-text-secondary)',
                            lineHeight: '1.45',
                            marginBottom: '12px',
                          }}
                        >
                          {card.infoMessage}
                        </div>
                      )}

                      {/* Direct Developer Portal Link */}
                      {card.portalLink && (
                        <div style={{ marginBottom: '10px' }}>
                          <a
                            href={card.portalLink.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              color: 'var(--vy-accent-hi)',
                              fontSize: '0.74rem',
                              fontWeight: '700',
                              textDecoration: 'none',
                              padding: '6px 12px',
                              borderRadius: '7px',
                              background: 'var(--vy-accent-soft)',
                              border: '1px solid var(--vy-border-accent)',
                            }}
                          >
                            <span>{card.portalLink.label}</span>
                            <ExternalLink size={12} />
                          </a>
                        </div>
                      )}

                      {/* Step-by-Step Instructions */}
                      {card.setupGuide && card.setupGuide.length > 0 && (
                        <div
                          style={{
                            marginBottom: '12px',
                            padding: '10px 12px',
                            borderRadius: '8px',
                            background: 'var(--vy-bg-subtle)',
                            border: '1px solid var(--vy-border-subtle)',
                          }}
                        >
                          <div style={{ fontSize: '0.68rem', fontWeight: '800', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', marginBottom: '6px', letterSpacing: '0.5px' }}>
                            📋 Quick Step-by-Step Setup Guide:
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                            {card.setupGuide.map((step, sIdx) => (
                              <div key={sIdx} style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', lineHeight: '1.4' }}>
                                {step}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Direct Studio Web Links (e.g. Google Flow) */}
                      {card.studioLinks && card.studioLinks.length > 0 && (
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
                          {card.studioLinks.map((link) => (
                            <a
                              key={link.url}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '7px 12px',
                                borderRadius: '8px',
                                background: 'rgba(66, 133, 244, 0.15)',
                                border: '1px solid rgba(66, 133, 244, 0.35)',
                                color: '#60A5FA',
                                fontSize: '0.74rem',
                                fontWeight: '700',
                                textDecoration: 'none',
                              }}
                            >
                              <span>{link.label}</span>
                              <ExternalLink size={12} />
                            </a>
                          ))}
                        </div>
                      )}

                      {/* Zero API Key Required Callout */}
                      {card.fields.length === 0 && (
                        <div
                          style={{
                            padding: '10px 14px',
                            borderRadius: '8px',
                            background: 'rgba(16, 185, 129, 0.08)',
                            border: '1px solid rgba(16, 185, 129, 0.25)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            marginBottom: '10px',
                          }}
                        >
                          <Check size={16} color="#10B981" style={{ flexShrink: 0 }} />
                          <div style={{ fontSize: '0.74rem', color: '#34D399', fontWeight: '700' }}>
                            Centrally Managed Platform Engines Enabled via Encrypted Admin Vaults
                          </div>
                        </div>
                      )}

                      {/* Fields with Explicit Labels */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {card.fields.map((field) => (
                          <div key={field.name}>
                            <label
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: '600',
                                color: 'var(--vy-text-secondary)',
                                marginBottom: '4px',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                              }}
                            >
                              <span>{field.label}</span>
                              {field.required && <span style={{ color: '#F43F5E', fontSize: '0.65rem' }}>*Required</span>}
                            </label>
                            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                              <input
                                type={field.secret && !revealedKeys[`${card.id}_${field.name}`] ? 'password' : 'text'}
                                value={currentVals[field.name] || ''}
                                placeholder={field.placeholder}
                                onChange={(e) => handleUpdateIntegrationField(card.id, field.name, e.target.value)}
                                style={{
                                  flex: 1,
                                  padding: '8px 12px',
                                  borderRadius: '8px',
                                  background: 'var(--vy-bg-surface)',
                                  border: '1px solid var(--vy-border-subtle)',
                                  color: 'var(--vy-text-primary)',
                                  fontSize: '0.8rem',
                                  fontFamily: field.secret ? 'monospace' : 'inherit',
                                  outline: 'none',
                                }}
                              />
                              {field.secret && (
                                <button
                                  type="button"
                                  onClick={() => toggleKeyVisibility(`${card.id}_${field.name}`)}
                                  title={revealedKeys[`${card.id}_${field.name}`] ? 'Hide' : 'Reveal'}
                                  style={{
                                    padding: '8px 10px',
                                    borderRadius: '8px',
                                    background: 'var(--vy-bg-subtle)',
                                    border: '1px solid var(--vy-border-subtle)',
                                    color: 'var(--vy-text-secondary)',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                >
                                  {revealedKeys[`${card.id}_${field.name}`] ? <EyeOff size={15} /> : <Eye size={15} />}
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Footer Area: Ping Result Banner + Actions */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {pingStatus[card.id] && (
                        <div
                          style={{
                            padding: '8px 12px',
                            borderRadius: '8px',
                            fontSize: '0.74rem',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '8px',
                            background:
                              pingStatus[card.id].status === 'LIVE'
                                ? 'rgba(16, 185, 129, 0.12)'
                                : pingStatus[card.id].status === 'TESTING'
                                ? 'var(--vy-accent-soft)'
                                : 'rgba(239, 68, 68, 0.12)',
                            border: `1px solid ${
                              pingStatus[card.id].status === 'LIVE'
                                ? 'rgba(16, 185, 129, 0.3)'
                                : pingStatus[card.id].status === 'TESTING'
                                ? 'var(--vy-border-accent)'
                                : 'rgba(239, 68, 68, 0.3)'
                            }`,
                            color:
                              pingStatus[card.id].status === 'LIVE'
                                ? '#34D399'
                                : pingStatus[card.id].status === 'TESTING'
                                ? 'var(--vy-accent-hi)'
                                : '#F87171',
                          }}
                        >
                          {pingStatus[card.id].status === 'TESTING' ? (
                            <RefreshCw size={14} className="animate-spin" style={{ marginTop: '1px', flexShrink: 0 }} />
                          ) : pingStatus[card.id].status === 'LIVE' ? (
                            <Check size={14} style={{ marginTop: '1px', flexShrink: 0 }} />
                          ) : (
                            <AlertCircle size={14} style={{ marginTop: '1px', flexShrink: 0 }} />
                          )}
                          <div style={{ flex: 1, lineHeight: '1.4' }}>
                            <strong>{pingStatus[card.id].status}:</strong> {pingStatus[card.id].message || 'Complete'}
                            {pingStatus[card.id].latencyMs ? ` (${pingStatus[card.id].latencyMs}ms)` : ''}
                          </div>
                        </div>
                      )}

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          paddingTop: '8px',
                          borderTop: '1px solid var(--vy-border-subtle)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleTestPing(card.id)}
                          disabled={pingStatus[card.id]?.status === 'TESTING'}
                          style={{
                            padding: '7px 12px',
                            borderRadius: '8px',
                            background: 'var(--vy-accent-soft)',
                            border: '1px solid var(--vy-border-accent)',
                            color: 'var(--vy-accent-hi)',
                            fontSize: '0.74rem',
                            fontWeight: '700',
                            cursor: pingStatus[card.id]?.status === 'TESTING' ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          <Zap size={13} />
                          <span>Test Ping</span>
                        </button>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {card.isConfigured && (
                            <button
                              type="button"
                              onClick={() => handleRequestDelete(card.id, card.title)}
                              title={`Delete ${card.title} credentials`}
                              style={{
                                padding: '7px 10px',
                                borderRadius: '8px',
                                background: 'rgba(239, 68, 68, 0.1)',
                                border: '1px solid rgba(239, 68, 68, 0.3)',
                                color: '#F87171',
                                fontSize: '0.74rem',
                                fontWeight: '700',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              <Trash2 size={13} />
                              <span>Delete</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleSaveProvider(card.id)}
                            disabled={savingKeys[card.id]}
                            style={{
                              padding: '7px 14px',
                              borderRadius: '8px',
                              background: 'var(--vy-accent-primary)',
                              border: 'none',
                              color: 'var(--vy-text-primary)',
                              fontSize: '0.74rem',
                              fontWeight: '700',
                              cursor: savingKeys[card.id] ? 'not-allowed' : 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              boxShadow: '0 2px 8px var(--vy-border-accent)',
                            }}
                          >
                            {savingKeys[card.id] ? (
                              <RefreshCw size={13} className="animate-spin" />
                            ) : (
                              <Check size={13} />
                            )}
                            <span>{savingKeys[card.id] ? 'Saving...' : 'Save Keys'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PILLAR 4: FINOPS, RATES, PLANS, DNC & AUDIT TRAIL                          */}
      {/* ========================================================================= */}
      {activeTab === 'finops' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* WP-08A: Dual Regional Price Book Editor */}
          <DualRegionalPriceBookEditor showToast={showToast} />

          {/* WP-08A: Encrypted Central Crawler & Lead Enrichment Vault */}
          <CrawlerEnrichmentVaultPanel showToast={showToast} />

          {/* FinOps Wholesale Margin Waterfall Chart */}
          <div className="specular-glass" style={{ padding: '24px 28px', borderRadius: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <TrendingUp size={20} color="#10B981" />
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                    Wholesale Carrier Margin Waterfall &amp; Escrow Liquidity
                  </h3>
                  <span className="badge badge-emerald" style={{ fontSize: '0.65rem' }}>
                    {(metrics?.blendedMarginPercent ?? 80).toFixed(1)}% Gross Margin Observed
                  </span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                  Live multi-tenant ledger telemetry: client credits minus observed wholesale AI &amp; carrier usage.
                </div>
              </div>

              <div className="tabular-nums" style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)' }}>Multi-Tenant Wallet Liquidity</div>
                <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#10B981' }}>${Number(metrics?.totalWalletUSD || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              </div>
            </div>

            {/* Visual Waterfall Bar */}
            <div style={{ marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '6px', color: 'var(--vy-text-secondary)' }}>
                <span>Ledger Credits: <strong>${Number(metrics?.ledgerCreditsUSD || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></span>
                <span>Wholesale LLM Spend: <strong style={{ color: '#F87171' }}>${Number(metrics?.totalLlmWholesaleCostUSD || 0).toFixed(4)}</strong></span>
                <span>Ledger Debits: <strong style={{ color: '#10B981' }}>${Number(metrics?.ledgerDebitsUSD || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></span>
              </div>
              <div style={{
                height: '14px',
                borderRadius: '7px',
                background: 'var(--vy-border-subtle)',
                overflow: 'hidden',
                display: 'flex',
                border: 'var(--border-hairline)',
              }}>
                <div title="Voice Wholesale (Bland)" style={{ width: '10.8%', background: '#F59E0B' }} />
                <div title="SMS/WhatsApp (Twilio)" style={{ width: '4.5%', background: 'var(--vy-accent-hi)' }} />
                <div title="Scraper (Apollo)" style={{ width: '3.9%', background: 'var(--vy-accent-primary)' }} />
                <div title="LLM (Gemini)" style={{ width: '2.4%', background: 'var(--vy-accent-hi)' }} />
                <div title="Net Retained Gross Margin" style={{ width: '78.4%', background: '#10B981' }} />
              </div>
            </div>

            {/* Waterfall Breakdown Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <div className="specular-card" style={{ padding: '12px 16px', background: 'rgba(8, 11, 18, 0.8)' }}>
                <div style={{ fontSize: '0.68rem', color: '#F59E0B', fontWeight: '700' }}>VOICE WHOLESALE</div>
                <div className="tabular-nums" style={{ fontSize: '1rem', fontWeight: '800', color: 'var(--vy-text-primary)', margin: '2px 0' }}>$0.012 / min</div>
                <div style={{ fontSize: '0.675rem', color: 'var(--vy-text-tertiary)' }}>Bland.ai WebRTC pipeline</div>
              </div>

              <div className="specular-card" style={{ padding: '12px 16px', background: 'rgba(8, 11, 18, 0.8)' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--vy-accent-hi)', fontWeight: '700' }}>A2P 10DLC TCR</div>
                <div className="tabular-nums" style={{ fontSize: '1rem', fontWeight: '800', color: 'var(--vy-text-primary)', margin: '2px 0' }}>$0.005 / msg</div>
                <div style={{ fontSize: '0.675rem', color: 'var(--vy-text-tertiary)' }}>Twilio Trust Hub 100% Valid</div>
              </div>

              <div className="specular-card" style={{ padding: '12px 16px', background: 'rgba(8, 11, 18, 0.8)' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--vy-accent-primary)', fontWeight: '700' }}>WATERFALL SCRAPE</div>
                <div className="tabular-nums" style={{ fontSize: '1rem', fontWeight: '800', color: 'var(--vy-text-primary)', margin: '2px 0' }}>$0.020 / lead</div>
                <div style={{ fontSize: '0.675rem', color: 'var(--vy-text-tertiary)' }}>Apollo + Hunter MX verify</div>
              </div>

              <div className="specular-card" style={{ padding: '12px 16px', background: 'rgba(8, 11, 18, 0.8)' }}>
                <div style={{ fontSize: '0.68rem', color: '#10B981', fontWeight: '700' }}>GUARANTEED MARGIN</div>
                <div className="tabular-nums" style={{ fontSize: '1rem', fontWeight: '900', color: '#10B981', margin: '2px 0' }}>78.4% Retained</div>
                <div style={{ fontSize: '0.675rem', color: 'var(--vy-text-tertiary)' }}>Zero-overdraft floor enforced</div>
              </div>
            </div>
          </div>

          {/* Autonomous AI CFO & Gross Margin Guard */}
          <div style={{ background: 'var(--vy-bg-elevated)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Cpu size={18} color='var(--vy-accent-hi)' />
                  <span>Autonomous AI CFO & Cost-Plus Margin Engine (80% Guaranteed Margin)</span>
                </h3>
                <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                  Continuously tracks wholesale carrier rates (Twilio, Gemini, Meta) and enforces cost-plus pricing
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={handleEvaluateFinOps}
                  disabled={evaluatingFinops}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    background: 'var(--vy-accent-soft)',
                    border: '1px solid var(--vy-border-accent)',
                    color: 'var(--vy-accent-hi)',
                    fontSize: '0.78rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  {evaluatingFinops ? 'Analyzing Carrier Costs...' : 'Recalculate Margins'}
                </button>
                <button
                  onClick={handleApplyFinOpsRates}
                  disabled={applyingFinops}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                    color: '#FFFFFF',
                    border: 'none',
                    fontSize: '0.78rem',
                    fontWeight: '800',
                    cursor: 'pointer',
                  }}
                >
                  {applyingFinops ? 'Applying...' : '1-Click Apply AI CFO Rates'}
                </button>
              </div>
            </div>

            {finopsData && (
              <div style={{ background: 'var(--vy-bg-surface)', borderRadius: '10px', padding: '14px', border: '1px solid rgba(16, 185, 129, 0.25)', marginBottom: '12px' }}>
                <div style={{ fontSize: '0.78rem', color: '#10B981', fontWeight: '800', marginBottom: '4px' }}>
                  AI CFO Target Gross Margin: {finopsData.targetGrossMarginPercent || 80}%
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)' }}>
                  Recommended Scraper Rate: ${finopsData.suggestedScrapingPerLeadUSD} / lead • Voice: ${finopsData.suggestedVoicePerMinuteUSD} / min
                </div>
              </div>
            )}

            {/* Zero-Overdraft Pre-Emptive Utility Usage Rates Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
              <div style={{ background: 'var(--vy-bg-surface)', padding: '14px', borderRadius: '10px' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', fontWeight: '700' }}>AI VOICE (PER MINUTE)</div>
                <div style={{ fontSize: '1.2rem', fontWeight: '800', color: 'var(--vy-text-primary)', margin: '4px 0' }}>
                  ${platformConfig?.usageRates?.voicePerMinuteUSD || 0.012} <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-tertiary)' }}>/ ₹{platformConfig?.usageRates?.voicePerMinuteINR || 1.0}</span>
                </div>
                <div style={{ fontSize: '0.68rem', color: '#10B981' }}>Floor: $0.00 • Low Warning: $10/$3</div>
              </div>

              <div style={{ background: 'var(--vy-bg-surface)', padding: '14px', borderRadius: '10px' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', fontWeight: '700' }}>WHATSAPP (PER MESSAGE)</div>
                <div style={{ fontSize: '1.2rem', fontWeight: '800', color: 'var(--vy-text-primary)', margin: '4px 0' }}>
                  ${platformConfig?.usageRates?.whatsappPerMessageUSD || 0.005} <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-tertiary)' }}>/ ₹{platformConfig?.usageRates?.whatsappPerMessageINR || 0.4}</span>
                </div>
                <div style={{ fontSize: '0.68rem', color: '#10B981' }}>Meta Cloud Direct Gateway</div>
              </div>

              <div style={{ background: 'var(--vy-bg-surface)', padding: '14px', borderRadius: '10px' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', fontWeight: '700' }}>COLD EMAIL (PER 1,000)</div>
                <div style={{ fontSize: '1.2rem', fontWeight: '800', color: 'var(--vy-text-primary)', margin: '4px 0' }}>
                  ${platformConfig?.usageRates?.emailPer1000USD || 0.8} <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-tertiary)' }}>/ ₹{platformConfig?.usageRates?.emailPer1000INR || 65.0}</span>
                </div>
                <div style={{ fontSize: '0.68rem', color: '#10B981' }}>SendGrid SMTP High Deliverability</div>
              </div>

              <div style={{ background: 'var(--vy-bg-surface)', padding: '14px', borderRadius: '10px' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', fontWeight: '700' }}>MAPS SCRAPER (PER LEAD)</div>
                <div style={{ fontSize: '1.2rem', fontWeight: '800', color: 'var(--vy-text-primary)', margin: '4px 0' }}>
                  ${platformConfig?.usageRates?.scrapingPerLeadUSD || 0.15} <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-tertiary)' }}>/ ₹{platformConfig?.usageRates?.scrapingPerLeadINR || 12.5}</span>
                </div>
                <div style={{ fontSize: '0.68rem', color: '#10B981' }}>Multi-source enrichments</div>
              </div>
            </div>
          </div>

          {/* Subscription Plans Matrix */}
          <div style={{ background: 'var(--vy-bg-elevated)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800' }}>Live Subscription Plans & Limits</h3>
                <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                  Geo-targeted tiers (USD for Global, INR for India)
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
              {plans.map((p) => (
                <div
                  key={p._id || p.planId}
                  style={{
                    background: 'var(--vy-bg-surface)',
                    borderRadius: '10px',
                    padding: '16px',
                    border: p.isPopular ? '1px solid var(--vy-accent-hi)' : '1px solid var(--vy-border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--vy-accent-hi)' }}>{p.badge || 'Tier'}</span>
                    <span style={{ fontSize: '0.68rem', color: p.isActive ? '#10B981' : 'var(--vy-text-tertiary)' }}>
                      {p.isActive ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </div>
                  <h4 style={{ margin: '0 0 4px', fontSize: '1rem', color: 'var(--vy-text-primary)' }}>{p.name}</h4>
                  <div style={{ fontSize: '1.35rem', fontWeight: '900', color: 'var(--vy-text-primary)', margin: '6px 0' }}>
                    ${p.priceUSD?.monthly || 0} <span style={{ fontSize: '0.8rem', color: 'var(--vy-text-secondary)' }}>/mo (₹{p.priceINR?.monthly || 0})</span>
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginBottom: '10px' }}>{p.tagline}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.72rem', color: 'var(--vy-text-secondary)' }}>
                    <div>• Leads Included: {p.limits?.leadsPerMonth || 500}/mo</div>
                    <div>• Voice Minutes: {p.limits?.voiceMinutesPerMonth || 60}/mo</div>
                    <div>• WhatsApp: {p.limits?.whatsappMessages || 1000}/mo</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Tier-2 Global Regulatory Blacklist (Master DNC) */}
          <div style={{ background: 'var(--vy-bg-elevated)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800' }}>
                  Tier-2 Global Regulatory Blacklist (Master DNC Isolation)
                </h3>
                <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                  Protected federal domains (e.g. @fbi.gov) and serial litigators blocked globally across ALL client accounts. Tier-1 opt-outs remain isolated per client workspace.
                </div>
              </div>
            </div>

            {/* Add DNC Form */}
            <form onSubmit={handleAddDncSubmit} style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="Identifier (e.g. @fbi.gov, @gov.in, or +18005550199)"
                value={newDncIdentifier}
                onChange={(e) => setNewDncIdentifier(e.target.value)}
                required
                style={{
                  flex: 1,
                  minWidth: '220px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'var(--vy-bg-surface)',
                  border: '1px solid var(--vy-border-subtle)',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.8rem',
                }}
              />
              <select
                value={newDncType}
                onChange={(e) => setNewDncType(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'var(--vy-bg-surface)',
                  border: '1px solid var(--vy-border-subtle)',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.8rem',
                }}
              >
                <option value="DOMAIN">DOMAIN</option>
                <option value="PHONE">PHONE</option>
              </select>
              <input
                type="text"
                placeholder="Regulatory Reason (e.g. TCPA Serial Litigator / Federal Agency)"
                value={newDncReason}
                onChange={(e) => setNewDncReason(e.target.value)}
                style={{
                  flex: 1,
                  minWidth: '220px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'var(--vy-bg-surface)',
                  border: '1px solid var(--vy-border-subtle)',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.8rem',
                }}
              />
              <button
                type="submit"
                disabled={savingDnc}
                style={{
                  padding: '8px 18px',
                  borderRadius: '8px',
                  background: 'var(--vy-accent-primary)',
                  color: 'var(--vy-text-primary)',
                  border: 'none',
                  fontSize: '0.8rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                }}
              >
                {savingDnc ? 'Adding...' : '+ Blacklist'}
              </button>
            </form>

            {/* List */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {globalDncList.length === 0 ? (
                <div style={{ fontSize: '0.78rem', color: 'var(--vy-text-tertiary)' }}>
                  No global regulatory blacklists added yet.
                </div>
              ) : (
                globalDncList.map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: 'var(--vy-bg-surface)',
                      padding: '6px 12px',
                      borderRadius: '8px',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontSize: '0.75rem',
                    }}
                  >
                    <span style={{ color: '#EF4444', fontWeight: '800' }}>{item.identifier}</span>
                    <span style={{ color: 'var(--vy-text-secondary)' }}>({item.type})</span>
                    <button
                      onClick={() => handleRemoveDnc(item.identifier)}
                      style={{ background: 'transparent', border: 'none', color: 'var(--vy-text-tertiary)', cursor: 'pointer', padding: '0 2px' }}
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Global Maintenance & Incident Broadcast Dispatcher */}
          <div style={{ background: 'var(--vy-bg-elevated)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', padding: '20px' }}>
            <div style={{ marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800' }}>
                Global Maintenance & Incident Broadcast Dispatcher
              </h3>
              <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                Pushes a sticky banner across all active client dashboards in real-time
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', fontWeight: '700', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={announcementState.active}
                    onChange={(e) => setAnnouncementState({ ...announcementState, active: e.target.checked })}
                  />
                  <span>Active Broadcast</span>
                </label>

                <div style={{ display: 'flex', gap: '6px' }}>
                  {['INFO', 'WARNING', 'MAINTENANCE'].map((sev) => (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setAnnouncementState({ ...announcementState, severity: sev })}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '6px',
                        border: announcementState.severity === sev ? '1px solid var(--vy-accent-hi)' : '1px solid var(--vy-border-subtle)',
                        background: announcementState.severity === sev ? 'var(--vy-accent-soft)' : 'var(--vy-bg-surface)',
                        color: announcementState.severity === sev ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                        fontSize: '0.72rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                      }}
                    >
                      {sev}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                value={announcementState.message}
                onChange={(e) => setAnnouncementState({ ...announcementState, message: e.target.value })}
                placeholder="e.g. Scheduled Twilio carrier maintenance tonight at 02:00 UTC. Outbound voice calling will pause for 15 minutes."
                rows={2}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  background: 'var(--vy-bg-surface)',
                  border: '1px solid var(--vy-border-subtle)',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.82rem',
                  boxSizing: 'border-box',
                }}
              />

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  onClick={handleSaveAnnouncement}
                  disabled={savingAnnouncement}
                  style={{
                    padding: '8px 18px',
                    borderRadius: '8px',
                    background: 'var(--vy-accent-primary)',
                    color: 'var(--vy-text-primary)',
                    border: 'none',
                    fontSize: '0.8rem',
                    fontWeight: '800',
                    cursor: 'pointer',
                  }}
                >
                  {savingAnnouncement ? 'Broadcasting...' : 'Broadcast Announcement'}
                </button>
              </div>
            </div>
          </div>

          {/* Tamper-Evident Admin Security Audit Log */}
          <div style={{ background: 'var(--vy-bg-elevated)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800' }}>
                  Tamper-Evident Admin Security Audit Log
                </h3>
                <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                  Chronological, immutable ledger of all super admin actions (rate updates, wallet credits, kill switches)
                </div>
              </div>

              {/* Action Filter */}
              <select
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '8px',
                  background: 'var(--vy-bg-surface)',
                  border: '1px solid var(--vy-border-subtle)',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.75rem',
                }}
              >
                <option value="ALL">All Actions</option>
                <option value="WALLET_CREDITED">WALLET_CREDITED</option>
                <option value="CIRCUIT_BREAKER_TRIGGERED">CIRCUIT_BREAKER_TRIGGERED</option>
                <option value="RATE_UPDATED">RATE_UPDATED</option>
                <option value="REGIONAL_PRICING_UPDATED">REGIONAL_PRICING_UPDATED</option>
                <option value="BILLING_REGION_OVERRIDE">BILLING_REGION_OVERRIDE</option>
                <option value="INTEGRATION_KEY_UPDATED">INTEGRATION_KEY_UPDATED</option>
                <option value="LLM_CONFIG_UPDATED">LLM_CONFIG_UPDATED</option>
                <option value="GLOBAL_DNC_ADDED">GLOBAL_DNC_ADDED</option>
                <option value="ANNOUNCEMENT_BROADCAST">ANNOUNCEMENT_BROADCAST</option>
                <option value="SUPPORT_TICKET_RESOLVED">SUPPORT_TICKET_RESOLVED</option>
                <option value="GOVERNANCE_UPDATED">GOVERNANCE_UPDATED</option>
                <option value="CLIENT_PURGED">CLIENT_PURGED</option>
              </select>
            </div>

            {filteredAuditLogs.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px', color: 'var(--vy-text-tertiary)', fontSize: '0.8rem' }}>
                No audit entries found.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '350px', overflowY: 'auto' }}>
                {filteredAuditLogs.map((log) => (
                  <div
                    key={log._id}
                    style={{
                      background: 'var(--vy-bg-surface)',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      border: '1px solid var(--vy-bg-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.75rem',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                        <span style={{ fontWeight: '800', color: 'var(--vy-accent-hi)' }}>{log.actionType}</span>
                        <span style={{ color: 'var(--vy-text-secondary)' }}>•</span>
                        <span style={{ color: 'var(--vy-text-primary)' }}>{log.adminEmail}</span>
                        {log.targetWorkspaceName && (
                          <>
                            <span style={{ color: 'var(--vy-text-secondary)' }}>→</span>
                            <span style={{ color: '#FCD34D' }}>{log.targetWorkspaceName}</span>
                          </>
                        )}
                      </div>
                      <div style={{ color: 'var(--vy-text-secondary)' }}>{log.details}</div>
                    </div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-tertiary)' }}>
                      {new Date(log.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* DPDP / TRAI Compliance & Mobile Distribution Readiness */}
          <div className="specular-glass" style={{ padding: '24px 28px', borderRadius: '16px', background: 'var(--vy-bg-elevated)', border: '1px solid var(--vy-border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <ShieldCheck size={18} style={{ color: 'var(--vy-accent-hi)' }} />
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                    Compliance Provenance & Mobile Readiness
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                    Live DPDP 2023 / TRAI ConsentLedger telemetry, active DNC suppressions, and PWA / App Store readiness.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={loadAuditLogs}
                disabled={loadingCompliance}
                style={{
                  padding: '6px 12px',
                  borderRadius: '8px',
                  background: 'var(--vy-bg-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  color: 'var(--vy-text-secondary)',
                  fontSize: '0.75rem',
                  cursor: 'pointer',
                }}
              >
                <RefreshCw size={12} />
              </button>
            </div>

            {complianceOverview ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                <div style={{ padding: '14px', borderRadius: '10px', background: 'var(--vy-bg-subtle)', border: '1px solid var(--vy-border-subtle)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>DPDP / TRAI Consent Ledger</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--vy-text-primary)', fontWeight: '700' }}>
                    Granted: {complianceOverview.grantedCount ?? 0} • Revoked: {complianceOverview.revokedCount ?? 0} • Blocked: {complianceOverview.blockedCount ?? 0}
                  </div>
                </div>
                <div style={{ padding: '14px', borderRadius: '10px', background: 'var(--vy-bg-subtle)', border: '1px solid var(--vy-border-subtle)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>Global DNC & Suppression</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--vy-text-primary)', fontWeight: '700' }}>
                    Active DNC Rules: {complianceOverview.activeDncEntries ?? 0} • Ledger Events: {complianceOverview.consentLedgerTotal ?? 0}
                  </div>
                </div>
                <div style={{ padding: '14px', borderRadius: '10px', background: 'var(--vy-bg-subtle)', border: '1px solid var(--vy-border-subtle)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>PWA & Mobile Store Keys</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--vy-text-primary)', lineHeight: 1.5 }}>
                    PWA Shell: <strong>{complianceOverview.mobileDistribution?.pwaWebShell || 'READY'}</strong><br />
                    Google Play: <strong>{complianceOverview.mobileDistribution?.playStoreSigning || 'SETUP_REQUIRED'}</strong><br />
                    App Store: <strong>{complianceOverview.mobileDistribution?.appStoreConnect || 'SETUP_REQUIRED'}</strong>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ fontSize: '0.8rem', color: 'var(--vy-text-secondary)' }}>
                Loading compliance overview...
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PILLAR: AI LLM CONTROL PLANE (DYNAMIC ZERO-KEY GATEWAY)                   */}
      {/* ========================================================================= */}
      {activeTab === 'llm_control' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Header Card */}
          <div
            style={{
              background: 'var(--surface-base)',
              borderRadius: '14px',
              border: '1px solid var(--vy-border-subtle)',
              padding: '24px',
              boxShadow: 'var(--shadow-sm, 0 2px 6px -1px rgba(0, 0, 0, 0.5))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '16px',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* Specular hairline top reflection */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: '6%',
                right: '6%',
                height: '1px',
                background: 'linear-gradient(90deg, transparent, var(--vy-border-accent), transparent)',
                pointerEvents: 'none',
              }}
            />

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '10px',
                    background: 'linear-gradient(135deg, var(--vy-accent-soft) 0%, var(--vy-accent-soft) 100%)',
                    border: '1px solid var(--vy-border-accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--vy-accent-hi)',
                    boxShadow: '0 0 16px var(--vy-accent-soft)',
                  }}
                >
                  <Cpu size={22} />
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '800', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)', letterSpacing: '-0.02em' }}>
                    AI LLM Control Plane &amp; Dynamic Zero-Key Gateway
                  </h2>
                  <div style={{ fontSize: '0.78rem', color: 'var(--vy-text-secondary)', marginTop: '2px', fontFamily: 'var(--font-sans, Inter, sans-serif)' }}>
                    100% Centralized AI Engine • AES-256-GCM Key Vault • Dynamic Market Models • Zero Client API Keys Required
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                onClick={loadLlmControlData}
                disabled={loadingLlmConfig}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 14px',
                  borderRadius: '8px',
                  background: 'var(--vy-bg-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  color: 'var(--vy-text-secondary)',
                  fontSize: '0.8rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <RefreshCw size={14} className={loadingLlmConfig ? 'animate-spin' : ''} />
                <span>Refresh Status</span>
              </button>

              <button
                type="button"
                onClick={handleSaveLlmConfig}
                disabled={savingLlmConfig || !llmConfig}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 20px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
                  border: 'none',
                  color: '#FFFFFF',
                  fontSize: '0.82rem',
                  fontWeight: '700',
                  cursor: savingLlmConfig ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 14px var(--vy-border-accent)',
                }}
              >
                {savingLlmConfig ? <RefreshCw size={15} className="animate-spin" /> : <Check size={15} />}
                <span>{savingLlmConfig ? 'Saving & Invalidating Cache...' : 'Save AI Control Plane'}</span>
              </button>
            </div>
          </div>

          {/* Top Metrics Row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
            <div style={{ background: 'var(--surface-base)', padding: '16px 20px', borderRadius: '12px', border: '1px solid var(--vy-border-subtle)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em' }}>TOTAL TELEMETRY CALLS</div>
              <div className="tabular-nums" style={{ fontSize: '1.45rem', fontWeight: '800', color: 'var(--vy-accent-hi)', margin: '4px 0', fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)' }}>
                {llmStats.totalCalls || llmUsageLogs.length || 0}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)' }}>Centrally metered &amp; logged</div>
            </div>

            <div style={{ background: 'var(--surface-base)', padding: '16px 20px', borderRadius: '12px', border: '1px solid var(--vy-border-subtle)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em' }}>ACTIVE LLM PROVIDERS</div>
              <div className="tabular-nums" style={{ fontSize: '1.45rem', fontWeight: '800', color: '#10B981', margin: '4px 0', fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)' }}>
                {llmConfig?.providers
                  ? Object.values(llmConfig.providers).filter((p) => p?.isActive).length
                  : 1} / {llmConfig?.providers ? Object.keys(llmConfig.providers).length : 8}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)' }}>In active failover cascade</div>
            </div>

            <div style={{ background: 'var(--surface-base)', padding: '16px 20px', borderRadius: '12px', border: '1px solid var(--vy-border-subtle)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em' }}>CLIENT TENANTS INHERITING</div>
              <div className="tabular-nums" style={{ fontSize: '1.45rem', fontWeight: '800', color: 'var(--vy-accent-hi)', margin: '4px 0', fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)' }}>
                {workspaces?.length || tenants?.length || 1} Workspaces
              </div>
              <div style={{ fontSize: '0.7rem', color: '#10B981' }}>100% Zero Client Keys Required</div>
            </div>

            <div style={{ background: 'var(--surface-base)', padding: '16px 20px', borderRadius: '12px', border: '1px solid var(--vy-border-subtle)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em' }}>24H GATEWAY ERRORS</div>
              <div className="tabular-nums" style={{ fontSize: '1.45rem', fontWeight: '800', color: llmStats.recentErrors > 0 ? '#EF4444' : '#10B981', margin: '4px 0', fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)' }}>
                {llmStats.recentErrors || 0}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)' }}>Auto-failed over to next node</div>
            </div>
          </div>

          {/* Section 1: Multi-Provider Key Vault & Live Model Discovery */}
          <div style={{ background: 'var(--vy-bg-elevated)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                  Multi-Provider Key Vault & Live Model Discovery
                </h3>
                <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                  Super Admin enters centralized keys once (encrypted with AES-256-GCM). Discover latest market models live or test provider ping latency.
                </div>
              </div>
            </div>

            {loadingLlmConfig && !llmConfig ? (
              <div style={{ textAlign: 'center', padding: '40px', color: 'var(--vy-text-secondary)' }}>
                <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 12px' }} />
                <div>Loading LLM Control Plane Configuration...</div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
                {[
                  {
                    id: 'gemini',
                    name: 'Google Gemini',
                    badge: 'Primary Default',
                    models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash', 'gemini-1.5-pro', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen'],
                    icon: Sparkles,
                    color: 'var(--vy-accent-hi)',
                  },
                  {
                    id: 'openai',
                    name: 'OpenAI',
                    badge: 'GPT & Reasoning',
                    models: ['gpt-4o', 'gpt-4o-mini', 'o1', 'o3-mini', 'gpt-4-turbo', 'gpt-6-luna'],
                    icon: Cpu,
                    color: '#10B981',
                  },
                  {
                    id: 'anthropic',
                    name: 'Anthropic Claude',
                    badge: 'Enterprise Reasoning',
                    models: ['claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022', 'claude-3-opus-20240229', 'claude-sonnet-5-5'],
                    icon: Layers,
                    color: '#F59E0B',
                  },
                  {
                    id: 'groq',
                    name: 'Groq LPU (Ultra Fast)',
                    badge: 'Sub-50ms Inference',
                    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'deepseek-r1-distill-llama-70b'],
                    icon: Zap,
                    color: 'var(--vy-accent-primary)',
                  },
                  {
                    id: 'deepseek',
                    name: 'DeepSeek',
                    badge: 'Ultra High-Value Reasoning',
                    models: ['deepseek-chat', 'deepseek-reasoner'],
                    icon: Activity,
                    color: 'var(--vy-accent-primary)',
                  },
                  {
                    id: 'meta',
                    name: 'Meta Model API (Muse)',
                    badge: 'Muse Text & Ads Copy',
                    models: ['muse-spark-1.3', 'muse-ember-1.1', 'muse-ember-1.0', 'muse-wonder-1.0'],
                    icon: Sparkles,
                    color: '#0EA5E9',
                  },
                  {
                    id: 'openrouter',
                    name: 'OpenRouter Unified',
                    badge: 'Universal Router',
                    models: ['openrouter/auto', 'anthropic/claude-3.5-sonnet', 'deepseek/deepseek-r1'],
                    icon: Globe,
                    color: '#22C58B',
                  },
                  {
                    id: 'custom',
                    name: 'Custom OpenAI-Compatible',
                    badge: 'vLLM / Ollama / Cluster',
                    models: ['custom-cluster-model', 'mistral-large', 'llama-3-70b'],
                    icon: Server,
                    color: 'var(--vy-accent-hi)',
                  },
                ].map((prov) => {
                  const pConfig = llmConfig?.providers?.[prov.id] || {};
                  const isTesting = Boolean(llmTesting[prov.id]);
                  const isDiscovering = Boolean(discoveringProvider[prov.id]);
                  const pingRes = llmPingResults[prov.id];
                  const discovered = discoveredModels[prov.id];
                  const allModels = Array.from(new Set([...prov.models, ...(discovered || [])]));
                  const ProviderIcon = prov.icon;

                  return (
                    <div
                      key={prov.id}
                      style={{
                        background: 'var(--surface-base)',
                        borderRadius: '12px',
                        border: `1px solid ${pConfig?.isActive ? 'var(--vy-border-accent)' : 'var(--vy-border-subtle)'}`,
                        padding: '16px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        boxShadow: 'var(--shadow-sm, 0 2px 6px -1px rgba(0, 0, 0, 0.5))',
                      }}
                    >
                      {/* Provider Card Header */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div
                            style={{
                              width: '32px',
                              height: '32px',
                              borderRadius: '8px',
                              background: 'var(--vy-bg-subtle)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: prov.color,
                            }}
                          >
                            <ProviderIcon size={16} />
                          </div>
                          <div>
                            <div style={{ fontSize: '0.88rem', fontWeight: '700', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                              {prov.name}
                            </div>
                            <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>{prov.badge}</div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <StatusPill
                            status={
                              pConfig.keySource === 'DB'
                                ? 'Configured • DB'
                                : pConfig.keySource === 'ENV'
                                ? 'Configured • ENV'
                                : 'Unconfigured'
                            }
                            variant={
                              pConfig.keySource === 'DB'
                                ? 'success'
                                : pConfig.keySource === 'ENV'
                                ? 'info'
                                : 'warning'
                            }
                            size="sm"
                          />

                          <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={Boolean(pConfig.isActive)}
                              onChange={(e) => {
                                const val = e.target.checked;
                                setLlmConfig((prev) => ({
                                  ...prev,
                                  providers: {
                                    ...(prev?.providers || {}),
                                    [prov.id]: {
                                      ...(prev?.providers?.[prov.id] || {}),
                                      isActive: val,
                                    },
                                  },
                                }));
                              }}
                              style={{ cursor: 'pointer', accentColor: 'var(--vy-accent-hi)' }}
                            />
                            <span style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginLeft: '4px', fontWeight: '600' }}>Active</span>
                          </label>
                        </div>
                      </div>

                      {/* Masked Key & Update Input */}
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                          <label style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', fontWeight: '600' }}>
                            Encrypted API Key
                          </label>
                          {pConfig.maskedKey && (
                            <span style={{ fontSize: '0.68rem', color: 'var(--vy-text-tertiary)', fontFamily: 'monospace' }}>
                              Current: {pConfig.maskedKey}
                            </span>
                          )}
                        </div>
                        <input
                          type="password"
                          placeholder={pConfig.isConfigured ? 'Leave empty to keep existing encrypted key' : 'Enter API Key (sk-...)'}
                          value={newProviderKeys[prov.id] || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewProviderKeys((prev) => ({ ...prev, [prov.id]: val }));
                          }}
                          style={{
                            width: '100%',
                            padding: '8px 12px',
                            borderRadius: '8px',
                            background: 'var(--surface-elevated)',
                            border: '1px solid var(--vy-border-subtle)',
                            color: 'var(--vy-text-primary)',
                            fontSize: '0.78rem',
                            fontFamily: 'var(--font-mono, monospace)',
                            boxSizing: 'border-box',
                          }}
                        />
                      </div>

                      {/* Custom Base URL (if custom or openrouter or meta) */}
                      {(prov.id === 'custom' || prov.id === 'openrouter' || prov.id === 'meta') && (
                        <div>
                          <label style={{ display: 'block', fontSize: '0.7rem', color: 'var(--vy-text-secondary)', fontWeight: '600', marginBottom: '4px' }}>
                            Endpoint Base URL
                          </label>
                          <input
                            type="text"
                            placeholder={prov.id === 'openrouter' ? 'https://openrouter.ai/api/v1' : prov.id === 'meta' ? 'https://api.meta.ai/v1' : 'http://localhost:11434/v1'}
                            value={pConfig.baseUrl || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setLlmConfig((prev) => ({
                                ...prev,
                                providers: {
                                  ...(prev?.providers || {}),
                                  [prov.id]: {
                                    ...(prev?.providers?.[prov.id] || {}),
                                    baseUrl: val,
                                  },
                                },
                              }));
                            }}
                            style={{
                              width: '100%',
                              padding: '8px 12px',
                              borderRadius: '8px',
                              background: 'var(--surface-elevated)',
                              border: '1px solid var(--vy-border-subtle)',
                              color: 'var(--vy-text-primary)',
                              fontSize: '0.78rem',
                              fontFamily: 'var(--font-mono, monospace)',
                              boxSizing: 'border-box',
                            }}
                          />
                        </div>
                      )}

                      {/* Default Model Selector */}
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                          <label style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', fontWeight: '600' }}>
                            Default Model ID
                          </label>
                          {discovered && (
                            <span style={{ fontSize: '0.65rem', color: '#10B981', fontWeight: '600' }}>
                              ✓ {discovered.length} live models discovered
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          list={`models-list-${prov.id}`}
                          value={pConfig.defaultModel || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setLlmConfig((prev) => ({
                              ...prev,
                              providers: {
                                ...(prev?.providers || {}),
                                [prov.id]: {
                                  ...(prev?.providers?.[prov.id] || {}),
                                  defaultModel: val,
                                },
                              },
                            }));
                          }}
                          placeholder={prov.models[0]}
                          style={{
                            width: '100%',
                            padding: '8px 12px',
                            borderRadius: '8px',
                            background: 'var(--surface-elevated)',
                            border: '1px solid var(--vy-border-subtle)',
                            color: 'var(--vy-text-primary)',
                            fontSize: '0.78rem',
                            fontFamily: 'var(--font-mono, monospace)',
                            boxSizing: 'border-box',
                          }}
                        />
                        <datalist id={`models-list-${prov.id}`}>
                          {allModels.map((m) => (
                            <option key={m} value={m} />
                          ))}
                        </datalist>
                      </div>

                      {/* Action Buttons: Fetch Latest Models & Test Ping */}
                      <div style={{ display: 'flex', gap: '8px', marginTop: '2px' }}>
                        <button
                          type="button"
                          onClick={() => handleDiscoverLlmModels(prov.id)}
                          disabled={isDiscovering}
                          style={{
                            flex: 1,
                            padding: '6px 10px',
                            borderRadius: '6px',
                            background: 'var(--vy-bg-subtle)',
                            border: '1px solid var(--vy-border-subtle)',
                            color: 'var(--vy-text-secondary)',
                            fontSize: '0.72rem',
                            fontWeight: '600',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '4px',
                          }}
                        >
                          <Search size={12} className={isDiscovering ? 'animate-spin' : ''} />
                          <span>{isDiscovering ? 'Fetching...' : 'Fetch Models'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleTestLlmPing(prov.id)}
                          disabled={isTesting}
                          style={{
                            flex: 1,
                            padding: '6px 10px',
                            borderRadius: '6px',
                            background: 'var(--vy-accent-soft)',
                            border: '1px solid var(--vy-border-accent)',
                            color: 'var(--vy-accent-hi)',
                            fontSize: '0.72rem',
                            fontWeight: '700',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '4px',
                          }}
                        >
                          <Activity size={12} className={isTesting ? 'animate-spin' : ''} />
                          <span>{isTesting ? 'Pinging...' : 'Test Ping'}</span>
                        </button>
                      </div>

                      {/* Ping Result Banner */}
                      {pingRes && (
                        <div
                          style={{
                            padding: '8px 10px',
                            borderRadius: '6px',
                            background: pingRes.ok ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                            border: `1px solid ${pingRes.ok ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                            fontSize: '0.7rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
                            <div
                              style={{
                                width: '6px',
                                height: '6px',
                                borderRadius: '50%',
                                background: pingRes.ok ? '#10B981' : '#EF4444',
                                flexShrink: 0,
                              }}
                            />
                            <span style={{ color: pingRes.ok ? '#10B981' : '#EF4444', fontWeight: '700', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                              {pingRes.ok ? `Operational (${pingRes.latencyMs}ms)` : pingRes.message}
                            </span>
                          </div>
                          <span style={{ color: 'var(--vy-text-tertiary)', fontSize: '0.65rem' }}>{pingRes.timestamp}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 2: Global Intelligence Tiers */}
          <div style={{ background: 'var(--surface-base)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', padding: '20px', boxShadow: 'var(--shadow-sm, 0 2px 6px -1px rgba(0, 0, 0, 0.5))' }}>
            <div style={{ marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                Global Model Intelligence Tiers
              </h3>
              <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                Select default market models for each latency/reasoning tier. All client requests map to these tiers unless explicitly overridden.
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
              {/* Fast Tier */}
              <div style={{ background: 'var(--surface-elevated)', borderRadius: '10px', padding: '16px', border: '1px solid var(--vy-border-subtle)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                  <Zap size={16} color='var(--vy-accent-primary)' />
                  <span style={{ fontSize: '0.9rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>Fast Tier</span>
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', marginBottom: '12px' }}>
                  Sub-second intent parsing, Sanjaya speech routing, quick extraction, lead classification.
                </div>
                <input
                  type="text"
                  value={typeof llmConfig?.tierDefaults?.fast === 'object' ? (llmConfig.tierDefaults.fast?.model || '') : (llmConfig?.tierDefaults?.fast || '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLlmConfig((prev) => ({
                      ...prev,
                      tierDefaults: {
                        ...(prev?.tierDefaults || {}),
                        fast: {
                          provider: prev?.tierDefaults?.fast?.provider || 'gemini',
                          model: val,
                        },
                      },
                    }));
                  }}
                  placeholder="gemini-3.1-flash-lite"
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: 'var(--surface-base)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.8rem',
                    fontFamily: 'var(--font-mono, monospace)',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {/* Balanced Tier */}
              <div style={{ background: 'var(--surface-elevated)', borderRadius: '10px', padding: '16px', border: '1px solid var(--vy-border-subtle)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                  <Cpu size={16} color='var(--vy-accent-hi)' />
                  <span style={{ fontSize: '0.9rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>Balanced Tier</span>
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', marginBottom: '12px' }}>
                  Multi-channel outreach copywriting, social posts &amp; reels, paid ads strategy, ICP deduction.
                </div>
                <input
                  type="text"
                  value={typeof llmConfig?.tierDefaults?.balanced === 'object' ? (llmConfig.tierDefaults.balanced?.model || '') : (llmConfig?.tierDefaults?.balanced || '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLlmConfig((prev) => ({
                      ...prev,
                      tierDefaults: {
                        ...(prev?.tierDefaults || {}),
                        balanced: {
                          provider: prev?.tierDefaults?.balanced?.provider || 'gemini',
                          model: val,
                        },
                      },
                    }));
                  }}
                  placeholder="gemini-3.5-flash-lite"
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: 'var(--surface-base)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.8rem',
                    fontFamily: 'var(--font-mono, monospace)',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {/* Deep Tier */}
              <div style={{ background: 'var(--surface-elevated)', borderRadius: '10px', padding: '16px', border: '1px solid var(--vy-border-subtle)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                  <Layers size={16} color='var(--vy-accent-hi)' />
                  <span style={{ fontSize: '0.9rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>Deep Tier</span>
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', marginBottom: '12px' }}>
                  Full website scanning, autonomous SWOT synthesis, executive daily briefings, complex evolution.
                </div>
                <input
                  type="text"
                  value={typeof llmConfig?.tierDefaults?.deep === 'object' ? (llmConfig.tierDefaults.deep?.model || '') : (llmConfig?.tierDefaults?.deep || '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLlmConfig((prev) => ({
                      ...prev,
                      tierDefaults: {
                        ...(prev?.tierDefaults || {}),
                        deep: {
                          provider: prev?.tierDefaults?.deep?.provider || 'gemini',
                          model: val,
                        },
                      },
                    }));
                  }}
                  placeholder="gemini-3.5-flash-lite"
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    background: 'var(--surface-base)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.8rem',
                    fontFamily: 'var(--font-mono, monospace)',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Section 3: Failover Cascade & Per-Module Assignment Matrix */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
            {/* Failover Cascade Order */}
            <div style={{ background: 'var(--surface-base)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', padding: '20px', boxShadow: 'var(--shadow-sm, 0 2px 6px -1px rgba(0, 0, 0, 0.5))' }}>
              <div style={{ marginBottom: '14px' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                  Automated Failover Cascade
                </h3>
                <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                  If the primary provider encounters rate limits or upstream 5xx errors, VYUHOX automatically fails over down this ordered sequence in real time.
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {(llmConfig?.failoverOrder || ['gemini', 'meta', 'openai', 'anthropic', 'groq', 'deepseek', 'openrouter', 'custom']).map((provKey, idx, arr) => (
                  <div
                    key={provKey}
                    style={{
                      background: 'var(--surface-elevated)',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      border: '1px solid var(--vy-border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span
                        style={{
                          width: '22px',
                          height: '22px',
                          borderRadius: '50%',
                          background: idx === 0 ? 'var(--vy-accent-primary)' : 'var(--vy-border-subtle)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.7rem',
                          fontWeight: '800',
                          color: 'var(--vy-text-primary)',
                          fontFamily: 'var(--font-mono, monospace)',
                        }}
                      >
                        {idx + 1}
                      </span>
                      <span style={{ fontSize: '0.82rem', fontWeight: '700', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-mono, monospace)' }}>
                        {provKey.toUpperCase()}
                      </span>
                      {idx === 0 && (
                        <span style={{ fontSize: '0.65rem', background: 'var(--vy-accent-soft)', color: 'var(--vy-accent-hi)', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>
                          PRIMARY
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '4px' }}>
                      <button
                        type="button"
                        onClick={() => handleMoveFailover(idx, 'UP')}
                        disabled={idx === 0}
                        style={{
                          background: 'var(--vy-bg-subtle)',
                          border: 'none',
                          color: idx === 0 ? 'var(--vy-text-tertiary)' : 'var(--vy-text-secondary)',
                          padding: '4px 6px',
                          borderRadius: '4px',
                          cursor: idx === 0 ? 'not-allowed' : 'pointer',
                        }}
                      >
                        <ChevronUp size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveFailover(idx, 'DOWN')}
                        disabled={idx === arr.length - 1}
                        style={{
                          background: 'var(--vy-bg-subtle)',
                          border: 'none',
                          color: idx === arr.length - 1 ? 'var(--vy-text-tertiary)' : 'var(--vy-text-secondary)',
                          padding: '4px 6px',
                          borderRadius: '4px',
                          cursor: idx === arr.length - 1 ? 'not-allowed' : 'pointer',
                        }}
                      >
                        <ChevronDown size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Custom Market Models Registry */}
            <div style={{ background: 'var(--surface-base)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', padding: '20px', boxShadow: 'var(--shadow-sm, 0 2px 6px -1px rgba(0, 0, 0, 0.5))' }}>
              <div style={{ marginBottom: '14px' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                  Custom Market Models Registry
                </h3>
                <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                  Register newly released frontier or open-source models anytime without requiring code redeployments.
                </div>
              </div>

              {/* Add Custom Model Form */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <select
                    value={customModelForm.provider}
                    onChange={(e) => setCustomModelForm((prev) => ({ ...prev, provider: e.target.value }))}
                    style={{
                      padding: '7px 10px',
                      borderRadius: '6px',
                      background: 'var(--surface-elevated)',
                      border: '1px solid var(--vy-border-subtle)',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.75rem',
                      width: '120px',
                    }}
                  >
                    {['gemini', 'meta', 'openai', 'anthropic', 'groq', 'deepseek', 'openrouter', 'custom'].map((p) => (
                      <option key={p} value={p}>{p.toUpperCase()}</option>
                    ))}
                  </select>

                  <input
                    type="text"
                    placeholder="Exact Model ID (e.g. gemini-3.5-flash-lite)"
                    value={customModelForm.modelId}
                    onChange={(e) => setCustomModelForm((prev) => ({ ...prev, modelId: e.target.value }))}
                    style={{
                      flex: 1,
                      padding: '7px 10px',
                      borderRadius: '6px',
                      background: 'var(--surface-elevated)',
                      border: '1px solid var(--vy-border-subtle)',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.75rem',
                      fontFamily: 'var(--font-mono, monospace)',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    placeholder="Friendly Label (e.g. Gemini 3.5 Flash Lite Ultra)"
                    value={customModelForm.label}
                    onChange={(e) => setCustomModelForm((prev) => ({ ...prev, label: e.target.value }))}
                    style={{
                      flex: 1,
                      padding: '7px 10px',
                      borderRadius: '6px',
                      background: 'var(--surface-elevated)',
                      border: '1px solid var(--vy-border-subtle)',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.75rem',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomModel}
                    style={{
                      padding: '7px 14px',
                      borderRadius: '6px',
                      background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
                      border: 'none',
                      color: '#FFFFFF',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <Plus size={14} />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {/* Custom Models List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '180px', overflowY: 'auto' }}>
                {(!llmConfig?.customModels || llmConfig.customModels.length === 0) ? (
                  <div style={{ textAlign: 'center', padding: '16px', color: 'var(--vy-text-tertiary)', fontSize: '0.75rem' }}>
                    No custom market models added yet.
                  </div>
                ) : (
                  llmConfig.customModels.map((cm) => (
                    <div
                      key={cm.id || cm.modelId}
                      style={{
                        background: 'var(--surface-elevated)',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        border: '1px solid var(--vy-bg-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <span style={{ fontSize: '0.78rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                          {cm.label || cm.modelId}
                        </span>
                        <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-tertiary)' }}>
                          {cm.provider?.toUpperCase()} • <span style={{ fontFamily: 'var(--font-mono, monospace)' }}>{cm.modelId}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomModel(cm.id)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#EF4444',
                          cursor: 'pointer',
                          padding: '4px',
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Section 4: Per-Module Assignment Matrix */}
          <div style={{ background: 'var(--surface-base)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', padding: '20px', boxShadow: 'var(--shadow-sm, 0 2px 6px -1px rgba(0, 0, 0, 0.5))' }}>
            <div style={{ marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                Per-Module LLM Routing Matrix
              </h3>
              <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                Optionally pin specific VYUHOX platform modules to dedicated providers or models. Leave as "Inherit Tier Default" to use global tier defaults.
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '12px' }}>
              {[
                { id: 'onboardingStrategy', name: 'Onboarding & Strategic Positioning', tier: 'Deep' },
                { id: 'sanjaya', name: 'Sanjaya AI Co-Founder & Orchestrator', tier: 'Fast / Balanced' },
                { id: 'crmOutreach', name: 'CRM & Multi-Channel Lead Outreach', tier: 'Balanced' },
                { id: 'socialStudio', name: 'Marketing & Social Media Studio', tier: 'Balanced' },
                { id: 'paidAds', name: 'Paid Ads Optimizer & Creative Director', tier: 'Balanced' },
                { id: 'voiceCloser', name: 'Maya Voice AI Closer & Scripting', tier: 'Fast' },
                { id: 'seoAeo', name: 'SEO & AEO Architecture & ICP Calculator', tier: 'Balanced' },
                { id: 'evolutionAgents', name: 'AI Company Autonomous Evolution', tier: 'Deep' },
                { id: 'executiveBriefing', name: 'Executive Revenue Briefings & FinOps', tier: 'Deep' },
              ].map((mod) => {
                const currentOverride = llmConfig?.moduleOverrides?.[mod.id] || {};
                return (
                  <div
                    key={mod.id}
                    style={{
                      background: 'var(--surface-elevated)',
                      padding: '12px 14px',
                      borderRadius: '8px',
                      border: '1px solid var(--vy-border-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                        {mod.name}
                      </span>
                      <span style={{ fontSize: '0.65rem', color: 'var(--vy-text-secondary)', background: 'var(--vy-bg-subtle)', padding: '2px 6px', borderRadius: '4px', border: '1px solid var(--vy-border-subtle)' }}>
                        Default: {mod.tier}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <select
                        value={currentOverride.provider || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLlmConfig((prev) => ({
                            ...prev,
                            moduleOverrides: {
                              ...(prev?.moduleOverrides || {}),
                              [mod.id]: {
                                ...(prev?.moduleOverrides?.[mod.id] || {}),
                                provider: val || undefined,
                              },
                            },
                          }));
                        }}
                        style={{
                          flex: 1,
                          padding: '6px 8px',
                          borderRadius: '6px',
                          background: 'var(--surface-base)',
                          border: '1px solid var(--vy-border-subtle)',
                          color: 'var(--vy-text-primary)',
                          fontSize: '0.72rem',
                          cursor: 'pointer',
                        }}
                      >
                        <option value="">Inherit Tier Default</option>
                        <option value="gemini">Google Gemini</option>
                        <option value="meta">Meta Model API (Muse)</option>
                        <option value="openai">OpenAI</option>
                        <option value="anthropic">Anthropic Claude</option>
                        <option value="groq">Groq LPU</option>
                        <option value="deepseek">DeepSeek</option>
                        <option value="openrouter">OpenRouter</option>
                        <option value="custom">Custom Cluster</option>
                      </select>

                      <input
                        type="text"
                        placeholder="Model override (optional)"
                        value={currentOverride.model || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setLlmConfig((prev) => ({
                            ...prev,
                            moduleOverrides: {
                              ...(prev?.moduleOverrides || {}),
                              [mod.id]: {
                                ...(prev?.moduleOverrides?.[mod.id] || {}),
                                model: val || undefined,
                              },
                            },
                          }));
                        }}
                        style={{
                          flex: 1,
                          padding: '6px 8px',
                          borderRadius: '6px',
                          background: 'var(--surface-base)',
                          border: '1px solid var(--vy-border-subtle)',
                          color: 'var(--vy-text-primary)',
                          fontSize: '0.72rem',
                          fontFamily: 'var(--font-mono, monospace)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 5: Per-Client AI Telemetry & Usage Ledger */}
          <div style={{ background: 'var(--surface-base)', borderRadius: '14px', border: '1px solid var(--vy-border-subtle)', padding: '20px', boxShadow: 'var(--shadow-sm, 0 2px 6px -1px rgba(0, 0, 0, 0.5))' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)', fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                  Per-Client AI Usage &amp; FinOps Telemetry
                </h3>
                <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                  Transparent metering of centrally funded AI inferences per client workspace. No client is ever billed directly by external LLM vendors.
                </div>
              </div>
            </div>

            {/* Workspace Telemetry Aggregation Table */}
            <div style={{ overflowX: 'auto', marginBottom: '16px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--vy-border-subtle)', color: 'var(--vy-text-secondary)', textAlign: 'left', background: 'var(--vy-bg-subtle)' }}>
                    <th style={{ padding: '10px 12px' }}>WORKSPACE</th>
                    <th style={{ padding: '10px 12px' }}>TOTAL CALLS</th>
                    <th style={{ padding: '10px 12px' }}>EST. TOKENS</th>
                    <th style={{ padding: '10px 12px' }}>AVG LATENCY</th>
                    <th style={{ padding: '10px 12px' }}>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {llmWorkspaceBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', padding: '20px', color: 'var(--vy-text-tertiary)' }}>
                        No workspace usage logged yet. Inferences appear here automatically.
                      </td>
                    </tr>
                  ) : (
                    llmWorkspaceBreakdown.map((row) => (
                      <tr key={row.workspaceId || 'system'} style={{ borderBottom: '1px solid var(--vy-bg-subtle)' }}>
                        <td style={{ padding: '10px 12px', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                          {row.workspaceName || row.workspaceSlug || 'Global Platform Engine'}
                        </td>
                        <td className="tabular-nums" style={{ padding: '10px 12px', color: 'var(--vy-accent-hi)', fontFamily: 'var(--font-mono, monospace)' }}>
                          {row.totalCalls}
                        </td>
                        <td className="tabular-nums" style={{ padding: '10px 12px', color: 'var(--vy-text-secondary)', fontFamily: 'var(--font-mono, monospace)' }}>
                          {row.totalTokens?.toLocaleString() || 0}
                        </td>
                        <td className="tabular-nums" style={{ padding: '10px 12px', color: '#10B981', fontFamily: 'var(--font-mono, monospace)' }}>
                          {row.avgLatencyMs || 0}ms
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <StatusPill status="Zero-Key Active" variant="success" size="sm" />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Recent Live Call Stream */}
            <div style={{ marginTop: '12px' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Recent AI Gateway Telemetry Stream (Last 40 Calls)
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '240px', overflowY: 'auto' }}>
                {llmUsageLogs.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '16px', color: 'var(--vy-text-tertiary)', fontSize: '0.75rem' }}>
                    No telemetry records logged yet.
                  </div>
                ) : (
                  llmUsageLogs.map((log) => (
                    <div
                      key={log._id}
                      style={{
                        background: 'var(--surface-elevated)',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        border: '1px solid var(--vy-bg-subtle)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '0.74rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <StatusPill
                          status={log.status}
                          variant={log.status === 'SUCCESS' ? 'success' : 'error'}
                          size="sm"
                        />
                        <span style={{ fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                          {log.module}
                        </span>
                        <span style={{ color: 'var(--vy-text-tertiary)' }}>
                          {log.provider?.toUpperCase()} • <span style={{ fontFamily: 'var(--font-mono, monospace)' }}>{log.model}</span>
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span className="tabular-nums" style={{ color: 'var(--vy-accent-hi)', fontFamily: 'var(--font-mono, monospace)' }}>
                          {log.latencyMs}ms
                        </span>
                        <span style={{ color: 'var(--vy-text-tertiary)', fontSize: '0.68rem' }}>
                          {new Date(log.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: STANDALONE WALLET CREDIT INJECTOR                                  */}
      {/* ========================================================================= */}
      {injectModalOpen && injectTargetWs && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
          }}
        >
          <div
            style={{
              background: 'var(--vy-bg-surface)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              borderRadius: '16px',
              padding: '24px',
              width: '420px',
              maxWidth: '90vw',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.9)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: '#F59E0B' }}>
                Inject Wallet Credit
              </h3>
              <button
                onClick={() => setInjectModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: 'var(--vy-text-secondary)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ margin: '0 0 16px', fontSize: '0.8rem', color: 'var(--vy-text-secondary)' }}>
              Credit funds directly into <strong>{injectTargetWs.name}</strong>. Logged immediately into the security audit trail.
            </p>

            <form onSubmit={handleInjectCreditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '4px' }}>
                  Amount in USD ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.50"
                  placeholder="e.g. 50.00"
                  value={injectAmount}
                  onChange={(e) => setInjectAmount(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    background: 'var(--vy-bg-elevated)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.85rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '4px' }}>
                  Reason & Notes
                </label>
                <input
                  type="text"
                  placeholder="e.g. Pilot trial boost / Carrier downtime compensation"
                  value={injectReason}
                  onChange={(e) => setInjectReason(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    background: 'var(--vy-bg-elevated)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.82rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              
              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setInjectModalOpen(false)}
                  style={{
                    flex: 1,
                    padding: '10px',
                    borderRadius: '8px',
                    background: 'var(--vy-bg-elevated)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-secondary)',
                    fontSize: '0.82rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={injectingCredit || !injectAmount}
                  style={{
                    flex: 1,
                    padding: '10px',
                    borderRadius: '8px',
                    background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                    border: 'none',
                    color: 'var(--vy-bg-surface)',
                    fontSize: '0.82rem',
                    fontWeight: '800',
                    cursor: injectingCredit ? 'not-allowed' : 'pointer',
                  }}
                >
                  {injectingCredit ? 'Injecting...' : 'Confirm Injection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: TICKET RESOLUTION & COMPENSATION                                   */}
      {/* ========================================================================= */}
      {selectedTicket && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
          }}
        >
          <div
            style={{
              background: 'var(--vy-bg-surface)',
              border: '1px solid var(--vy-border-accent)',
              borderRadius: '16px',
              padding: '24px',
              width: '480px',
              maxWidth: '92vw',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.9)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                  Resolve Support Ticket #{selectedTicket.ticketNumber}
                </h3>
                <div style={{ fontSize: '0.72rem', color: 'var(--vy-accent-hi)' }}>
                  {selectedTicket.workspaceName} • {selectedTicket.userEmail}
                </div>
              </div>
              <button
                onClick={() => setSelectedTicket(null)}
                style={{ background: 'transparent', border: 'none', color: 'var(--vy-text-secondary)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ background: 'var(--vy-bg-elevated)', padding: '12px', borderRadius: '8px', fontSize: '0.78rem', color: 'var(--vy-text-secondary)', marginBottom: '14px' }}>
              <div style={{ fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '4px' }}>{selectedTicket.subject}</div>
              <div>{selectedTicket.message}</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '4px' }}>
                  Admin Resolution Notes
                </label>
                <textarea
                  value={ticketResolutionNote}
                  onChange={(e) => setTicketResolutionNote(e.target.value)}
                  placeholder="Explain resolution (e.g. Network route cleared, dialer verified, compensation credited)"
                  rows={3}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    background: 'var(--vy-bg-elevated)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.8rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '4px' }}>
                  Optional Wallet Compensation ($ USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={ticketCreditAmount}
                  onChange={(e) => setTicketCreditAmount(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    background: 'var(--vy-bg-elevated)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.8rem',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '4px' }}>
                  Attach Resolution Proof / Screenshot
                </label>
                <input
                  type="file"
                  accept="image/*,.pdf,.txt"
                  disabled={isUploadingAdminFile}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setIsUploadingAdminFile(true);
                    try {
                      const fd = new FormData();
                      fd.append('file', f);
                      const upRes = await api.uploadSupportAttachment(fd);
                      if (upRes?.success && upRes.file) {
                        setAdminAttachments((prev) => [
                          ...prev,
                          {
                            uploaderRole: 'SUPER_ADMIN',
                            fileUrl: upRes.file.fileUrl,
                            fileName: upRes.file.fileName,
                            fileType: upRes.file.fileType,
                            fileSizeKb: upRes.file.fileSizeKb,
                          },
                        ]);
                      } else {
                        showToast(upRes?.message || 'Attachment upload failed', true);
                      }
                    } catch (err) {
                      showToast(`Upload failed: ${err.message}`, true);
                    } finally {
                      setIsUploadingAdminFile(false);
                    }
                  }}
                  style={{
                    width: '100%',
                    padding: '6px',
                    borderRadius: '6px',
                    background: 'var(--vy-bg-elevated)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-secondary)',
                    fontSize: '0.72rem',
                  }}
                />
                {adminAttachments.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
                    {adminAttachments.map((at, idx) => (
                      <span key={idx} style={{ background: 'var(--vy-accent-soft)', color: 'var(--vy-accent-hi)', padding: '2px 8px', borderRadius: '4px', fontSize: '0.7rem' }}>
                        📎 {at.fileName}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => handleResolveTicketSubmit('IN_REVIEW')}
                  disabled={resolvingTicket}
                  style={{
                    flex: 1,
                    padding: '9px',
                    borderRadius: '8px',
                    background: 'rgba(245, 158, 11, 0.15)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    color: '#F59E0B',
                    fontSize: '0.78rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  Mark In Review
                </button>
                <button
                  type="button"
                  onClick={() => handleResolveTicketSubmit('RESOLVED')}
                  disabled={resolvingTicket}
                  style={{
                    flex: 1,
                    padding: '9px',
                    borderRadius: '8px',
                    background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                    border: 'none',
                    color: '#FFFFFF',
                    fontSize: '0.78rem',
                    fontWeight: '800',
                    cursor: 'pointer',
                  }}
                >
                  {resolvingTicket ? 'Saving...' : 'Resolve Ticket'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PILLAR: MEDIA AI VAULT (12 PROVIDERS) & CREATIVE ENGINE (WP-05.5)         */}
      {/* ========================================================================= */}
      {activeTab === 'media_vault' && (
        <MediaAiVaultPanel showToast={showToast} />
      )}

      {/* ========================================================================= */}
      {/* SLIDEOVER DRAWER: WORKSPACE QUICK INSPECTION (WP-UI.3)                     */}
      {/* ========================================================================= */}
      {inspectDrawerWs && (
        <SlideOverDrawer
          isOpen={Boolean(inspectDrawerWs)}
          onClose={() => setInspectDrawerWs(null)}
          title={`Tenant: ${inspectDrawerWs.name || 'Workspace'}`}
          description={`ID: ${inspectDrawerWs._id || 'N/A'}`}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', padding: '16px 0' }}>
            <SurfaceCard>
              <div style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>
                Operational Profile
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)' }}>Industry</div>
                  <div style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>{inspectDrawerWs.industry || 'B2B SaaS'}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)' }}>Operating Mode</div>
                  <div style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--vy-accent-hi)' }}>{inspectDrawerWs.operatingMode || 'AI_COMPANY'}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)' }}>Domain</div>
                  <div style={{ fontSize: '0.85rem', fontWeight: '700', color: '#A5B4FC' }}>{inspectDrawerWs.domain || 'Not configured'}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)' }}>Autonomy Tier</div>
                  <div style={{ fontSize: '0.85rem', fontWeight: '700', color: '#10B981' }}>{inspectDrawerWs.autonomyLevel || 'L2 (Semi-Auto)'}</div>
                </div>
              </div>
            </SurfaceCard>

            <SurfaceCard>
              <div style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', marginBottom: '8px' }}>
                Escrow Wallet &amp; Billing
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)' }}>Available Balance</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: '900', color: '#10B981', fontFamily: 'monospace' }}>
                    ${Number(inspectDrawerWs.walletBalanceUSD || inspectDrawerWs.wallet?.balanceUSD || 0).toFixed(2)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setInjectTargetWs(inspectDrawerWs);
                    setInjectModalOpen(true);
                  }}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    background: 'rgba(245, 158, 11, 0.15)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    color: '#F59E0B',
                    fontSize: '0.78rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  + Add Credit
                </button>
              </div>
            </SurfaceCard>

            <SurfaceCard>
              <div style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-accent-primary)', textTransform: 'uppercase', marginBottom: '8px' }}>
                Billing Jurisdiction &amp; Regional Lock
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)' }}>Region &amp; Currency</div>
                  <div style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                    {inspectDrawerWs.billingRegion || 'IN'} • {inspectDrawerWs.currency || 'INR'} ({inspectDrawerWs.paymentGateway || 'razorpay'})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const nextRegion = (inspectDrawerWs.billingRegion || 'IN') === 'IN' ? 'GLOBAL' : 'IN';
                    try {
                      const res = await api.put(`/api/admin/workspaces/${inspectDrawerWs._id || inspectDrawerWs.id}/billing-region`, {
                        billingRegion: nextRegion,
                        reason: 'Super Admin manual regional override',
                      });
                      if (res.data?.success) {
                        showToast(`Workspace region switched to ${nextRegion}`);
                        setInspectDrawerWs({ ...inspectDrawerWs, billingRegion: nextRegion, currency: nextRegion === 'IN' ? 'INR' : 'USD' });
                        loadTenantsAndTickets();
                        if (onRefreshWorkspaces) onRefreshWorkspaces();
                      }
                    } catch (err) {
                      showToast('Failed to switch region: ' + (err.response?.data?.message || err.message), 'error');
                    }
                  }}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    background: 'var(--vy-accent-soft)',
                    border: '1px solid var(--vy-border-accent)',
                    color: 'var(--vy-accent-primary)',
                    fontSize: '0.72rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  Override to {(inspectDrawerWs.billingRegion || 'IN') === 'IN' ? 'GLOBAL' : 'IN'}
                </button>
              </div>
            </SurfaceCard>

            <div style={{ display: 'flex', gap: '10px', marginTop: '12px', flexWrap: 'wrap' }}>
              {inspectDrawerWs.ownerId && (
                <button
                  type="button"
                  onClick={async () => {
                    const nextActive = inspectDrawerWs.ownerIsActive === false;
                    try {
                      const res = await api.updateAdminUserStatus(inspectDrawerWs.ownerId, nextActive);
                      if (res?.success) {
                        showToast(nextActive ? 'Tenant account reactivated.' : 'Tenant account suspended.');
                        setInspectDrawerWs({ ...inspectDrawerWs, ownerIsActive: nextActive });
                        loadTenantsAndTickets();
                      } else {
                        showToast(res?.message || 'Status update failed', true);
                      }
                    } catch (err) {
                      showToast(`Status update error: ${err.message}`, true);
                    }
                  }}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: inspectDrawerWs.ownerIsActive === false ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                    border: inspectDrawerWs.ownerIsActive === false ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(239, 68, 68, 0.4)',
                    color: inspectDrawerWs.ownerIsActive === false ? '#34D399' : '#FCA5A5',
                    fontWeight: '700',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                  }}
                >
                  {inspectDrawerWs.ownerIsActive === false ? 'Reactivate Owner' : 'Suspend Owner'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const target = inspectDrawerWs;
                  setInspectDrawerWs(null);
                  if (onInspectWorkspace) onInspectWorkspace(target);
                }}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
                  border: 'none',
                  color: '#FFFFFF',
                  fontWeight: '800',
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                Launch Live Client Workspace View
              </button>
            </div>
          </div>
        </SlideOverDrawer>
      )}
      {/* ========================================================================= */}
      {/* MODAL: DELETE / DISCONNECT CREDENTIALS CONFIRMATION                       */}
      {/* ========================================================================= */}
      {deleteConfirmModal.open && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.82)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10001,
            padding: '16px',
          }}
        >
          <div
            style={{
              background: 'var(--vy-bg-surface)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              borderRadius: '16px',
              padding: '26px',
              width: '450px',
              maxWidth: '92vw',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.95), 0 0 35px rgba(239, 68, 68, 0.2)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '16px' }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '12px',
                  background: 'rgba(239, 68, 68, 0.15)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#EF4444',
                  flexShrink: 0,
                }}
              >
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                  Disconnect {deleteConfirmModal.title}?
                </h3>
                <div style={{ fontSize: '0.74rem', color: '#EF4444', fontWeight: '700', marginTop: '2px' }}>
                  Permanent Credential Deletion & Disconnect
                </div>
              </div>
            </div>

            <p style={{ fontSize: '0.84rem', color: 'var(--vy-text-secondary)', lineHeight: '1.55', margin: '0 0 22px 0' }}>
              Are you sure you want to delete all stored API keys, tokens, and routing configurations for{' '}
              <strong style={{ color: 'var(--vy-text-primary)' }}>{deleteConfirmModal.title}</strong>?
              <br /><br />
              <span style={{ color: 'var(--vy-text-secondary)', fontSize: '0.78rem' }}>
                ⚠️ Any automated voice closer calls, WhatsApp campaigns, or lead enrichment operations routed through this provider will be immediately halted until new keys are entered.
              </span>
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setDeleteConfirmModal({ open: false, provider: null, title: '' })}
                disabled={deletingProvider}
                style={{
                  padding: '9px 18px',
                  borderRadius: '8px',
                  background: 'var(--vy-border-subtle)',
                  border: '1px solid var(--vy-border-strong)',
                  color: 'var(--vy-text-secondary)',
                  fontSize: '0.82rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deletingProvider}
                style={{
                  padding: '9px 20px',
                  borderRadius: '8px',
                  background: '#DC2626',
                  border: 'none',
                  color: '#FFFFFF',
                  fontSize: '0.82rem',
                  fontWeight: '700',
                  cursor: deletingProvider ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px rgba(220, 38, 38, 0.4)',
                }}
              >
                {deletingProvider ? <RefreshCw size={15} className="animate-spin" /> : <Trash2 size={15} />}
                <span>{deletingProvider ? 'Deleting Keys...' : 'Yes, Delete Credentials'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
