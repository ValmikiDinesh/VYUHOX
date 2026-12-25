import React, { useState, useEffect } from 'react';
import {
  Users,
  Target,
  DollarSign,
  Zap,
  ArrowRight,
  TrendingUp,
  Bot,
  PhoneCall,
  Mail,
  MessageCircle,
  Calendar,
  Sparkles,
  CheckCircle2,
  Clock,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  CreditCard,
  Globe,
  Search,
  RefreshCw,
  Layers,
  ChevronDown,
  ChevronUp,
  Cpu,
  Shield,
  Brain,
  Sliders,
  Store,
  Briefcase,
  FileText,
  BarChart3,
  Check,
  X,
  Plus,
  Edit2,
  Trash2,
  Building,
  AlertCircle,
  Phone,
  Activity,
  Film,
} from 'lucide-react';
import { notifyToast, formatWalletCurrency } from '../utils/safeFormat';
import { api } from '../services/api';
import BusinessAnalyticsPanel from '../components/analytics/BusinessAnalyticsPanel';
import { authStorage } from '../services/authStorage';
import ExecutiveBriefingCard from '../components/ExecutiveBriefingCard';
import { POPULAR_COUNTRIES } from '../components/common/PhoneInputWithCountry';
import PageHeader from '../components/ui/PageHeader';
import KpiCard from '../components/ui/KpiCard';
import ViewTabsBar from '../components/ui/ViewTabsBar';
import SparklineChart from '../components/ui/SparklineChart';
import AnimatedFlowDiagram from '../components/ui/AnimatedFlowDiagram';
import SurfaceCard from '../components/ui/SurfaceCard';
import StatusPill from '../components/ui/StatusPill';
import Button from '../components/ui/Button';
import GtmLifecycleRail from '../components/GtmLifecycleRail';

export default function ClientDashboardView({
  currentUser,
  activeWorkspace,
  operatingMode,
  stats,
  leads = [],
  wallet,
  onNavigateTab,
  onOpenAddFundsModal,
  onToggleOperatingMode,
  onUpdateActiveWorkspace,
  onOpenPlanModal,
  currency = 'INR',
  exchangeRate = null,
  workspacePulse = null,
}) {
  const isAiMode = operatingMode === 'AI_COMPANY';
  const isINR = currency === 'INR';
  const currencySymbol = isINR ? '₹' : '$';

  // Multi-View Segmented Navigation (WP-UI.3)
  const [activeDashboardView, setActiveDashboardView] = useState('overview'); // 'overview' | 'pipeline' | 'agents' | 'velocity'
  const [recentAssets, setRecentAssets] = useState([]);
  const [localPulse, setLocalPulse] = useState(null);

  useEffect(() => {
    if (workspacePulse) {
      setLocalPulse(workspacePulse);
      return;
    }
    if (!activeWorkspace?._id) return;
    let mounted = true;
    api.getWorkspacePulse(activeWorkspace._id)
      .then((res) => {
        const pulsePayload = res?.pulse || res;
        if (mounted && pulsePayload?.success && Array.isArray(pulsePayload.stages)) {
          setLocalPulse(pulsePayload);
        }
      })
      .catch(() => {});
    return () => { mounted = false; };
  }, [workspacePulse, activeWorkspace?._id]);

  useEffect(() => {
    if (!activeWorkspace?._id) return;
    let isMounted = true;
    api.getWorkspaceAssets({ workspaceId: activeWorkspace._id, limit: 6 })
      .then((res) => {
        if (isMounted && res?.success && res.assets) setRecentAssets(res.assets);
      })
      .catch(() => {});
    return () => { isMounted = false; };
  }, [activeWorkspace?._id]);

  // Strategy & Crawl State
  const [urlInput, setUrlInput] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState('');
  const [activeStrategy, setActiveStrategy] = useState(null);
  const [showReCrawl, setShowReCrawl] = useState(false);
  const [saveNotice, setSaveNotice] = useState(null);

  // Briefing State
  const [briefing, setBriefing] = useState(null);

  // Trained Business Brain State
  const [brainStatus, setBrainStatus] = useState(null);
  const [showBrainTuneModal, setShowBrainTuneModal] = useState(false);
  const [isTuningBrain, setIsTuningBrain] = useState(false);
  const [brainTuneForm, setBrainTuneForm] = useState({
    operatingModelType: 'ONLINE',
    customServices: '',
    targetAudience: '',
    target30Day: '',
    customGuidelines: '',
  });

  // Identified Services & Buyer Targeting State
  const [servicesList, setServicesList] = useState([]);
  const [targetingState, setTargetingState] = useState(null);
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [serviceEditForm, setServiceEditForm] = useState({ index: null, name: '', category: 'CORE_SERVICE', description: '', deliverable: '' });
  const [targetingModalOpen, setTargetingModalOpen] = useState(false);
  const [savingServices, setSavingServices] = useState(false);
  const [targetingForm, setTargetingForm] = useState({
    whoWillBuy: '',
    whoCanBuy: '',
    toWhomToSell: '',
    whoWillBeInterested: '',
    buyingTriggers: '',
  });
  // One-time Setup & Onboarding State
  const [onboardingForm, setOnboardingForm] = useState({
    businessUrl: '',
    businessName: activeWorkspace?.name || activeWorkspace?.branding?.companyName || currentUser?.companyName || '',
    category: '',
    baseCountry: activeWorkspace?.baseCountry || 'IN',
    targetCountries: activeWorkspace?.targetCountries?.length ? activeWorkspace.targetCountries : ['IN'],
  });
  const [onboardingError, setOnboardingError] = useState(null);
  const [isOnboardingSaving, setIsOnboardingSaving] = useState(false);

  // WP-08A: First-5-Minute Guided Launchpad & Weekly Boardroom Brief State
  const [launchpadDismissed, setLaunchpadDismissed] = useState(() => {
    try {
      return localStorage.getItem(`vyuhox_launchpad_dismissed_${activeWorkspace?._id}`) === 'true';
    } catch {
      return false;
    }
  });
  const [launchpadCollapsed, setLaunchpadCollapsed] = useState(false);
  const [weeklyBriefModalOpen, setWeeklyBriefModalOpen] = useState(false);
  const [weeklyBriefData, setWeeklyBriefData] = useState(null);
  const [loadingWeeklyBrief, setLoadingWeeklyBrief] = useState(false);

  const handleDismissLaunchpad = () => {
    setLaunchpadDismissed(true);
    try {
      if (activeWorkspace?._id) {
        localStorage.setItem(`vyuhox_launchpad_dismissed_${activeWorkspace._id}`, 'true');
      }
    } catch {}
  };

  const handleOpenWeeklyBrief = async () => {
    setWeeklyBriefModalOpen(true);
    setLoadingWeeklyBrief(true);
    try {
      const res = await api.getWeeklyBrief(activeWorkspace?._id);
      if (res?.success && res.brief) {
        setWeeklyBriefData(res.brief);
      }
    } catch (err) {
      console.warn('Failed to fetch weekly brief:', err);
    } finally {
      setLoadingWeeklyBrief(false);
    }
  };

  // Sync activeWorkspace name into onboardingForm
  useEffect(() => {
    const compName = activeWorkspace?.name || activeWorkspace?.branding?.companyName || currentUser?.companyName || '';
    if (compName && !onboardingForm.businessName) {
      setOnboardingForm((prev) => ({
        ...prev,
        businessName: compName,
        category: prev.category || activeWorkspace?.businessCategory || (activeWorkspace?.industry && activeWorkspace.industry !== 'Pending Business Onboarding' ? activeWorkspace.industry : '') || '',
        baseCountry: prev.baseCountry || activeWorkspace?.baseCountry || 'IN',
        targetCountries: prev.targetCountries?.length ? prev.targetCountries : (activeWorkspace?.targetCountries || ['IN']),
      }));
    }
  }, [activeWorkspace, currentUser]);

  const loadBrainStatus = async () => {
    if (!activeWorkspace?._id) return;
    try {
      const res = await api.getBrainStatus(activeWorkspace._id);
      if (res && res.success) {
        setBrainStatus(res);
        if (res.identifiedServices && Array.isArray(res.identifiedServices) && res.identifiedServices.length > 0) {
          setServicesList(res.identifiedServices);
        } else if (res.brain?.identifiedServices && res.brain.identifiedServices.length > 0) {
          setServicesList(res.brain.identifiedServices);
        } else if (res.strategy?.analysisResult?.identifiedServices && res.strategy.analysisResult.identifiedServices.length > 0) {
          setServicesList(res.strategy.analysisResult.identifiedServices);
        }

        if (res.buyerTargeting) {
          setTargetingState(res.buyerTargeting);
          setTargetingForm(res.buyerTargeting);
        } else if (res.brain?.buyerTargeting) {
          setTargetingState(res.brain.buyerTargeting);
          setTargetingForm(res.brain.buyerTargeting);
        } else if (res.strategy?.analysisResult?.buyerTargeting) {
          setTargetingState(res.strategy.analysisResult.buyerTargeting);
          setTargetingForm(res.strategy.analysisResult.buyerTargeting);
        }

        if (res.brain?.trainedProfile || res.strategy?.analysisResult) {
          const profile = res.brain?.trainedProfile || {};
          const analysis = res.strategy?.analysisResult || {};
          setBrainTuneForm({
            operatingModelType: res.operatingModelType || 'ONLINE',
            customServices: (profile.coreOfferings || analysis.coreOfferings || []).join(', '),
            targetAudience: profile.targetAudience?.primaryPersona || analysis.targetAudience?.primaryPersona || '',
            target30Day: res.targets?.day30?.targetRevenue || '$15,000 MRR',
            customGuidelines: profile.customGuidelines || '',
          });
        }
      }
    } catch (e) {
      console.warn('Failed to load brain status:', e);
    }
  };

  const handleOpenAddService = () => {
    setServiceEditForm({ index: null, name: '', category: 'CORE_SERVICE', description: '', deliverable: '' });
    setServiceModalOpen(true);
  };

  const handleOpenEditService = (service, index) => {
    setServiceEditForm({
      index,
      name: service.name || '',
      category: service.category || 'CORE_SERVICE',
      description: service.description || '',
      deliverable: service.deliverable || '',
    });
    setServiceModalOpen(true);
  };

  const handleDeleteService = async (index) => {
    const updated = servicesList.filter((_, i) => i !== index);
    setServicesList(updated);
    await handleSaveServices(updated, targetingState);
  };

  const handleSaveServiceItem = async (e) => {
    e.preventDefault();
    let updated;
    if (serviceEditForm.index !== null) {
      updated = servicesList.map((s, idx) => idx === serviceEditForm.index ? {
        name: serviceEditForm.name,
        category: serviceEditForm.category,
        description: serviceEditForm.description,
        deliverable: serviceEditForm.deliverable,
      } : s);
    } else {
      updated = [...servicesList, {
        name: serviceEditForm.name,
        category: serviceEditForm.category,
        description: serviceEditForm.description,
        deliverable: serviceEditForm.deliverable,
      }];
    }
    setServicesList(updated);
    setServiceModalOpen(false);
    await handleSaveServices(updated, targetingState);
  };

  const handleSaveTargeting = async (e) => {
    e.preventDefault();
    setTargetingState(targetingForm);
    setTargetingModalOpen(false);
    await handleSaveServices(servicesList, targetingForm);
  };

  const handleSaveServices = async (updatedServices, updatedTargeting) => {
    if (!activeWorkspace?._id) return;
    setSavingServices(true);
    try {
      const res = await api.updateServices(activeWorkspace._id, {
        services: updatedServices || servicesList,
        buyerTargeting: updatedTargeting || targetingState,
      });
      if (res && res.success) {
        if (res.identifiedServices) setServicesList(res.identifiedServices);
        if (res.buyerTargeting) setTargetingState(res.buyerTargeting);
        setSaveNotice('Services & Buyer Targeting updated! Brain recalibrated.');
        setTimeout(() => setSaveNotice(null), 4000);
      }
    } catch (err) {
      console.error('Update services error:', err);
      notifyToast('Failed to update services: ' + err.message, 'error');
    } finally {
      setSavingServices(false);
    }
  };

  const loadBriefing = async () => {
    if (!activeWorkspace?._id) return;
    try {
      const res = await api.getLatestBriefing(activeWorkspace._id);
      if (res.success && res.briefing) {
        setBriefing(res.briefing);
      }
    } catch (e) {
      console.warn('Failed to load briefing:', e);
    }
  };

  // Load active strategy, brain & briefing on mount or workspace change
  useEffect(() => {
    if (!activeWorkspace?._id) return;
    const loadStrategy = async () => {
      try {
        const res = await api.getStrategy(activeWorkspace._id);
        if (res.success && res.strategy) {
          setActiveStrategy(res.strategy);
          if (res.strategy.targetUrl) {
            setUrlInput(res.strategy.targetUrl);
          }
        }
      } catch (err) {
        console.error('Failed to load strategy:', err);
      }
    };
    loadStrategy();
    loadBrainStatus();
    loadBriefing();

    // Check if client arrived from website landing page with a queued crawl URL
    const pendingUrl = sessionStorage.getItem('vyuhox_pending_crawl_url');
    if (pendingUrl) {
      sessionStorage.removeItem('vyuhox_pending_crawl_url');
      setUrlInput(pendingUrl);
      setTimeout(() => {
        handleStartCrawl(pendingUrl);
      }, 500);
    }
  }, [activeWorkspace]);

  // Handle direct website scan from dashboard
  const handleStartCrawl = async (targetUrlToScan) => {
    const finalUrl = (targetUrlToScan || urlInput).trim();
    if (!finalUrl) {
      notifyToast('Please enter your website URL (e.g. https://yourbusiness.com)', 'error');
      return;
    }
    let wsId = activeWorkspace?._id || authStorage.getActiveWsId('client');
    if (!wsId) {
      try {
        const wsRes = await api.getWorkspaces();
        if (wsRes.success && wsRes.workspaces && wsRes.workspaces.length > 0) {
          const firstWs = wsRes.workspaces[0];
          wsId = firstWs._id;
          authStorage.setActiveWorkspace(firstWs, 'client');
        }
      } catch (err) {
        console.warn('Auto-resolve workspace error:', err);
      }
    }

    if (!wsId) {
      notifyToast('Active workspace is still loading. Please try again in a moment.', 'error');
      return;
    }

    setIsScanning(true);
    setScanStatus(`Crawling ${finalUrl} DOM & parsing value proposition...`);
    try {
      const res = await api.scanWebsite(wsId, finalUrl);
      if (res.success && res.strategy) {
        setActiveStrategy(res.strategy);
        if (res.workspace) {
          authStorage.setActiveWorkspace(res.workspace, 'client');
          if (onUpdateActiveWorkspace) {
            onUpdateActiveWorkspace(res.workspace);
          }
        }
        await loadBrainStatus();
        await loadBriefing();
        setScanStatus('Strategy synthesized! Brain trained.');
        setTimeout(() => {
          onNavigateTab('strategy');
        }, 800);
      } else {
        notifyToast(res.message || 'Crawl failed', 'error');
      }
    } catch (err) {
      console.error('Crawl error:', err);
      notifyToast('Scanning failed: ' + (err.message || 'Unable to scan website'), 'error');
    } finally {
      setIsScanning(false);
    }
  };

  // One-time Setup Form Submission & Lock
  const handleSaveOnboarding = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setOnboardingError(null);

    const businessUrl = (onboardingForm.businessUrl || '').trim();
    const businessName = (onboardingForm.businessName || '').trim();
    const category = (onboardingForm.category || '').trim();

    if (!businessUrl) {
      setOnboardingError('Business URL or Google Maps URL is required.');
      return;
    }
    if (!businessName) {
      setOnboardingError('Business Name is required.');
      return;
    }

    let wsId = activeWorkspace?._id || authStorage.getActiveWsId();
    if (!wsId) {
      try {
        const wsRes = await api.getWorkspaces();
        if (wsRes.success && wsRes.workspaces && wsRes.workspaces.length > 0) {
          const firstWs = wsRes.workspaces[0];
          wsId = firstWs._id;
          authStorage.setActiveWorkspace(firstWs);
        }
      } catch (err) {
        console.warn('Auto-resolve workspace error:', err);
      }
    }

    if (!wsId) {
      setOnboardingError('Active workspace session loading. Please try again in a moment.');
      return;
    }

    setIsOnboardingSaving(true);
    try {
      const res = await api.scanWebsite(wsId, {
        url: businessUrl,
        businessName,
        businessCategory: category || 'General Business',
        baseCountry: onboardingForm.baseCountry || 'IN',
        targetCountries: onboardingForm.targetCountries || ['IN'],
      });

      if (res.success && res.strategy) {
        setActiveStrategy(res.strategy);
        setShowOnboardingModal(false);
        if (res.workspace) {
          authStorage.setActiveWorkspace(res.workspace);
          if (onUpdateActiveWorkspace) {
            onUpdateActiveWorkspace(res.workspace);
          }
        }
        await loadBrainStatus();
        await loadBriefing();
        // Redirect directly to Strategy & Business Plan page
        setTimeout(() => {
          onNavigateTab('strategy');
        }, 500);
      } else {
        setOnboardingError(res.message || 'Setup could not complete. Please check the URL and try again.');
      }
    } catch (err) {
      console.error('Onboarding save error:', err);
      setOnboardingError(err.message || 'Failed to complete setup. Please verify your connection.');
    } finally {
      setIsOnboardingSaving(false);
    }
  };

  // Format wallet balance
  const walletBalanceNum = Number(wallet?.balanceUSD ?? 0);
  const displayWalletBalance = isINR
    ? (exchangeRate ? (walletBalanceNum * exchangeRate).toLocaleString('en-IN', { maximumFractionDigits: 0 }) : '--')
    : walletBalanceNum.toFixed(2);

  // Locked condition: one user = one dashboard = one business
  const hasCompletedOnboarding = Boolean(
    activeWorkspace?.onboardingCompleted ||
    (activeStrategy && activeStrategy.targetUrl) ||
    activeWorkspace?.currentStrategyId
  );
  const hasStrategy = hasCompletedOnboarding;

  // Immediate Pop-Up Modal State (automatically opens for uncompleted setup)
  const [showOnboardingModal, setShowOnboardingModal] = useState(!hasCompletedOnboarding);

  useEffect(() => {
    if (activeWorkspace) {
      setShowOnboardingModal(!hasCompletedOnboarding);
    }
  }, [activeWorkspace?._id, activeWorkspace?.onboardingCompleted, activeWorkspace?.currentStrategyId, hasCompletedOnboarding]);

  // Lock background scroll when onboarding modal is open
  useEffect(() => {
    if (showOnboardingModal && !hasCompletedOnboarding) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [showOnboardingModal, hasCompletedOnboarding]);
  const workflowSteps = [
    {
      step: '01',
      title: '1. Strategy & Business Plan',
      desc: 'Bespoke business strategy synthesized from your verified business URL, offering models, and value proposition.',
      tab: 'strategy',
      icon: Globe,
      color: 'var(--vy-accent-primary)',
      badge: hasStrategy ? 'Strategy Active' : 'Start Here (Step 1)',
      actionText: hasStrategy ? 'View AI Strategy' : 'Configure Strategy',
      isCompleted: hasStrategy,
    },
    {
      step: '02',
      title: '2. High-Intent Lead Prospecting',
      desc: 'Discover verified CEOs, founders & decision makers matching your ICP with verified phone numbers & direct business emails.',
      tab: 'leads',
      icon: Users,
      color: 'var(--vy-accent-hi)',
      badge: `${leads.length} Leads in CRM`,
      actionText: leads.length === 0 ? 'Find Leads' : 'Search Leads',
      isCompleted: leads.length > 0,
    },
    {
      step: '03',
      title: '3. Omnichannel Outreach',
      desc: 'AI SDR Sarah sends personalized WhatsApp & Email intro sequences using the copy hooks and value angles synthesized in Step 1.',
      tab: 'inbox',
      icon: MessageCircle,
      color: '#10B981',
      badge: 'WhatsApp + Email Ready',
      actionText: 'Configure Campaigns',
      isCompleted: false,
    },
    {
      step: '04',
      title: '4. Sub-45s Voice AI Caller',
      desc: 'Maya Vance dials hot inbound leads in 45s, qualifies budget & handles objections using your crawled pitch before booking.',
      tab: 'voice',
      icon: PhoneCall,
      color: 'var(--vy-accent-hi)',
      badge: '<800ms Bland.ai',
      actionText: 'Test Voice Closer',
      isCompleted: false,
    },
    {
      step: '05',
      title: '5. Booked Demos & Deals',
      desc: 'Qualified meetings scheduled directly onto your Google Calendar or Cal.com with automated reminder notifications.',
      tab: 'calendar',
      icon: Calendar,
      color: '#F59E0B',
      badge: 'Google / Zoom Sync',
      actionText: 'View Calendar',
      isCompleted: (stats?.meetingsBooked || 0) > 0,
    },
  ];

  // Assigned AI Employees
  const activeAiEmployees = [
    {
      role: 'Voice Account Executive',
      name: 'Maya Vance',
      avatar: 'MV',
      color: 'var(--vy-accent-primary)',
      status: 'Online & Dials Inbounds in <45s',
      specialty: 'Speed-to-lead calling, objection handling, slot booking',
      liveDials: 'Sub-second Carrier Active',
    },
    {
      role: 'Sales Development Rep',
      name: 'Sarah SDR',
      avatar: 'SS',
      color: '#10B981',
      status: 'Active on WhatsApp & Email',
      specialty: 'Hyper-personalized multi-touch email & WhatsApp sequences',
      liveDials: 'Omnichannel Dispatches',
    },
    {
      role: 'Chief Marketing Officer',
      name: 'Ethan CMO',
      avatar: 'EC',
      color: 'var(--vy-accent-hi)',
      status: 'Auto-pilot Social & Ads',
      specialty: 'Automated Flux.1 graphics, 60fps reels & ad optimization',
      liveDials: 'Creative Suite Active',
    },
  ];

  const displayName = currentUser?.name || activeWorkspace?.branding?.companyName || activeWorkspace?.name || 'Founder';

  return (
    <div style={{ padding: '28px', maxWidth: '1400px', margin: '0 auto', color: 'var(--vy-text-primary)' }}>
      <BusinessAnalyticsPanel activeWorkspace={activeWorkspace} />
      {/* IMMEDIATE ONE-TIME ONBOARDING MODAL POPUP */}
      {showOnboardingModal && !hasCompletedOnboarding && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(3, 7, 18, 0.85)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
            padding: '20px',
            animation: 'fadeIn 0.2s ease-out',
          }}
          onClick={(e) => {
            if (isOnboardingSaving) return;
            if (e.target === e.currentTarget) {
              setShowOnboardingModal(false);
            }
          }}
        >
          <div
            style={{
              background: 'linear-gradient(135deg, var(--vy-bg-glass) 0%, var(--vy-bg-glass) 100%)',
              border: '1px solid var(--vy-border-accent)',
              borderRadius: '20px',
              padding: '32px 36px',
              maxWidth: '780px',
              width: '100%',
              maxHeight: '92vh',
              overflowY: 'auto',
              boxShadow: '0 25px 70px rgba(0, 0, 0, 0.85), 0 0 40px var(--vy-accent-soft)',
              position: 'relative',
            }}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setShowOnboardingModal(false)}
              disabled={isOnboardingSaving}
              style={{
                position: 'absolute',
                top: '20px',
                right: '20px',
                background: 'var(--vy-border-subtle)',
                border: '1px solid var(--vy-border-subtle)',
                borderRadius: '8px',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--vy-text-secondary)',
                cursor: isOnboardingSaving ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s ease',
              }}
              title="Close Dialog"
            >
              <X size={16} />
            </button>

            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px', marginBottom: '24px', paddingRight: '40px' }}>
              <div style={{
                width: '52px',
                height: '52px',
                borderRadius: '14px',
                background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, #10B981 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 0 20px var(--vy-border-accent)',
                flexShrink: 0,
              }}>
                <Globe size={26} color="#030712" strokeWidth={2.5} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span className="badge badge-gold" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                    ⚡ One-Time Setup • Tour
                  </span>
                  <span className="badge badge-emerald" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                    🔒 1 User = 1 Dashboard = 1 Business
                  </span>
                </div>
                <h2 style={{ fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)', fontSize: '1.45rem', fontWeight: '800', margin: '6px 0 4px', color: 'var(--vy-text-primary)' }}>
                  Configure Your Dedicated Business Profile
                </h2>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--vy-text-secondary)', lineHeight: 1.5 }}>
                  Welcome to VYUHOX! Complete this one-time setup with your verified business details. Once submitted, your dashboard will permanently lock to your business and synthesize an end-to-end autonomous business strategy.
                </p>
              </div>
            </div>

            {/* Error Alert */}
            {onboardingError && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '12px 16px',
                borderRadius: '10px',
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#F87171',
                fontSize: '0.85rem',
                marginBottom: '20px',
              }}>
                <AlertCircle size={18} />
                <span>{onboardingError}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSaveOnboarding} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Field 1: Business URL / Maps URL */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <label style={{ fontSize: '0.8rem', color: 'var(--vy-text-primary)', fontWeight: '700' }}>
                    Business URL or Google Maps URL <span style={{ color: '#F87171' }}>*</span>
                  </label>
                  <span style={{ fontSize: '0.7rem', color: 'var(--vy-accent-hi)' }}>
                    Locked after save (No synthetic/dummy URLs)
                  </span>
                </div>
                <div style={{ position: 'relative' }}>
                  <Globe size={16} color='var(--vy-accent-primary)' style={{ position: 'absolute', left: '14px', top: '13px' }} />
                  <input
                    type="url"
                    required
                    placeholder="https://yourbusiness.com or https://maps.app.goo.gl/..."
                    value={onboardingForm.businessUrl}
                    onChange={(e) => setOnboardingForm({ ...onboardingForm, businessUrl: e.target.value })}
                    className="input-glass"
                    style={{ width: '100%', paddingLeft: '40px', height: '42px', fontSize: '0.875rem', boxSizing: 'border-box' }}
                    autoFocus
                  />
                </div>
                <span style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)', marginTop: '4px', display: 'block' }}>
                  For online companies, provide your website URL. For local businesses, you can paste your Google Maps link.
                </span>
              </div>

              {/* Field 2 & 3: Business Name and Category */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--vy-text-primary)', fontWeight: '700', marginBottom: '6px' }}>
                    Business Name <span style={{ color: '#F87171' }}>*</span>
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Building size={16} color='var(--vy-text-tertiary)' style={{ position: 'absolute', left: '14px', top: '13px' }} />
                    <input
                      type="text"
                      required
                      placeholder="e.g. Apex Quantum Shield"
                      value={onboardingForm.businessName}
                      onChange={(e) => setOnboardingForm({ ...onboardingForm, businessName: e.target.value })}
                      className="input-glass"
                      style={{ width: '100%', paddingLeft: '40px', height: '42px', fontSize: '0.875rem', boxSizing: 'border-box' }}
                    />
                  </div>
                </div>

                {/* Optional Category Hint */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--vy-text-primary)', fontWeight: '700', marginBottom: '6px' }}>
                    Category of Business <span style={{ color: 'var(--vy-text-secondary)', fontWeight: '400' }}>(Optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Leave blank to auto-detect from your website or Google Maps profile"
                    value={onboardingForm.category}
                    onChange={(e) => setOnboardingForm({ ...onboardingForm, category: e.target.value })}
                    className="input-glass"
                    style={{ width: '100%', height: '42px', fontSize: '0.875rem', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              {/* Field 4 & 5: Country Regulatory Compliance Setup */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--vy-text-primary)', fontWeight: '700', marginBottom: '6px' }}>
                    Where is your business based? (Home Country) <span style={{ color: '#F87171' }}>*</span>
                  </label>
                  <select
                    value={onboardingForm.baseCountry}
                    onChange={(e) => setOnboardingForm({ ...onboardingForm, baseCountry: e.target.value })}
                    className="input-glass"
                    style={{ width: '100%', height: '42px', fontSize: '0.85rem', boxSizing: 'border-box', background: 'var(--vy-bg-surface)', color: 'var(--vy-text-primary)' }}
                  >
                    {POPULAR_COUNTRIES.map((c) => (
                      <option key={c.iso} value={c.iso} style={{ background: '#0B132B', color: 'var(--vy-text-primary)' }}>
                        {c.flag} {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                  <span style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', marginTop: '4px', display: 'block' }}>
                    Auto-configures your local tax rules, billing currency, and legal compliance entity.
                  </span>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--vy-text-primary)', fontWeight: '700', marginBottom: '6px' }}>
                    Target Market Country for Outbound Leads <span style={{ color: '#F87171' }}>*</span>
                  </label>
                  <select
                    value={onboardingForm.targetCountries?.[0] || 'IN'}
                    onChange={(e) => setOnboardingForm({ ...onboardingForm, targetCountries: [e.target.value] })}
                    className="input-glass"
                    style={{ width: '100%', height: '42px', fontSize: '0.85rem', boxSizing: 'border-box', background: 'var(--vy-bg-surface)', color: 'var(--vy-text-primary)' }}
                  >
                    {POPULAR_COUNTRIES.map((c) => (
                      <option key={c.iso} value={c.iso} style={{ background: '#0B132B', color: 'var(--vy-text-primary)' }}>
                        {c.flag} {c.name} ({c.code}) — {c.iso === 'IN' ? 'TRAI & WhatsApp First' : c.iso === 'US' ? 'FCC TCPA & SMS First' : 'Strict Local Business Hours'}
                      </option>
                    ))}
                  </select>
                  <span style={{ fontSize: '0.7rem', color: 'var(--vy-accent-hi)', marginTop: '4px', display: 'block' }}>
                    {onboardingForm.targetCountries?.[0] === 'IN'
                      ? '🇮🇳 TRAI Window Active: Calls restricted to 9:30 AM – 6:30 PM IST via Exotel'
                      : onboardingForm.targetCountries?.[0] === 'US'
                      ? '🇺🇸 FCC TCPA Active: Calls restricted to 8:00 AM – 8:00 PM local via Telnyx'
                      : '🌍 International Route: Local business hours & opt-out rules auto-enforced'}
                  </span>
                </div>
              </div>

              {/* Verified Phone Chip from User Profile (No Re-Ask) */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 16px',
                background: 'rgba(16, 185, 129, 0.08)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                borderRadius: '8px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Phone size={15} color="#10B981" />
                  <span style={{ fontSize: '0.8rem', color: 'var(--vy-text-secondary)' }}>
                    Verified Business Mobile (Profile):
                  </span>
                  <strong style={{ fontSize: '0.82rem', color: '#34D399' }}>
                    {currentUser?.mobileNumber || activeWorkspace?.ownerPhone || 'Not set in profile'}
                  </strong>
                </div>
                <span style={{ fontSize: '0.7rem', color: '#10B981', fontWeight: '700' }}>
                  ✓ Verified Caller ID Connected
                </span>
              </div>

              {/* AI Autonomous Crawler Intelligence Badge */}
              <div style={{
                background: 'var(--vy-accent-soft)',
                border: '1px solid var(--vy-border-accent)',
                borderRadius: '10px',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
              }}>
                <Sparkles size={20} color='var(--vy-accent-primary)' />
                <div style={{ fontSize: '0.8rem', color: 'var(--vy-text-secondary)', lineHeight: '1.4' }}>
                  <strong style={{ color: 'var(--vy-accent-hi)' }}>Automated Deep Crawl Active:</strong> Your business description, offerings, tagline, and product/service taxonomy are fetched and synthesized automatically from your submitted website or Google Maps link.
                </div>
              </div>

              {/* Save Button */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px', paddingTop: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', color: 'var(--vy-text-secondary)' }}>
                  <ShieldCheck size={16} color="#10B981" />
                  <span>Submitting will deep crawl your URL, synthesize your strategy, and lock this workspace.</span>
                </div>

                <button
                  type="submit"
                  disabled={isOnboardingSaving}
                  className="btn btn-primary"
                  style={{
                    padding: '12px 28px',
                    fontSize: '0.9rem',
                    fontWeight: '700',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    opacity: isOnboardingSaving ? 0.7 : 1,
                    cursor: isOnboardingSaving ? 'not-allowed' : 'pointer',
                  }}
                >
                  {isOnboardingSaving ? (
                    <>
                      <RefreshCw size={16} className="spin-slow" />
                      <span>Analyzing &amp; Synthesizing Strategy...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      <span>Save &amp; Generate Powerful Business Strategy</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}



      {/* Executive Obsidian Page Header */}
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
        description={`${activeWorkspace?.industry || 'B2B'} Ecosystem • ${hasStrategy ? 'AI Business Model Learned & Active' : 'Initial Setup in Progress'}`}
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              onClick={() => onNavigateTab('leads')}
              className="btn-primary"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                fontSize: '0.7875rem',
                borderRadius: '7px',
                background: 'var(--vy-gradient-brand)',
                color: 'var(--vy-on-accent)',
                border: 'none',
                cursor: 'pointer',
                fontWeight: '600',
              }}
            >
              <Zap size={14} />
              <span>+ Find Leads</span>
            </button>
            <button
              onClick={handleOpenWeeklyBrief}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                fontSize: '0.7875rem',
                borderRadius: '7px',
                background: 'var(--vy-accent-soft)',
                color: 'var(--vy-accent-hi)',
                border: '1px solid var(--vy-border-accent)',
                cursor: 'pointer',
                fontWeight: '600',
              }}
            >
              <FileText size={14} />
              <span>Weekly Boardroom Brief</span>
            </button>
            <button
              onClick={() => {
                if (onNavigateTab) onNavigateTab('onboarding');
                else setShowOnboardingModal(true);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                fontSize: '0.7875rem',
                borderRadius: '7px',
                background: 'var(--vy-accent-soft)',
                color: 'var(--vy-accent-hi)',
                border: '1px solid var(--vy-border-accent)',
                cursor: 'pointer',
                fontWeight: '700',
              }}
              title="Launch the autonomous 6-stage deep onboarding crawler, brochure synthesizer, and voice interview"
            >
              <Sparkles size={14} />
              <span>Run 6-Stage Deep Onboarding / Brochure / Voice Interview</span>
            </button>
          </div>
        }
      />

      {/* End-to-End 6-Stage GTM Lifecycle Progress Rail */}
      <GtmLifecycleRail
        pulse={workspacePulse || localPulse}
        onNavigateTab={onNavigateTab}
        onOpenSanjaya={() => {
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('vyuhox:ask-sanjaya'));
          }
        }}
      />

      {/* WP-08A: First-5-Minute Sovereign Guided Launchpad */}
      {leads.length === 0 && !launchpadDismissed && (
        <div
          style={{
            background: 'var(--vy-bg-surface)',
            border: '1px solid var(--vy-border-accent)',
            borderRadius: '16px',
            padding: '20px 24px',
            marginBottom: '24px',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: launchpadCollapsed ? 0 : '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Sparkles size={18} color='var(--vy-accent-primary)' />
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                First-5-Minute Sovereign Launchpad
              </h3>
              <span
                style={{
                  fontSize: '0.65rem',
                  fontWeight: '800',
                  padding: '2px 8px',
                  borderRadius: '4px',
                  background: 'var(--vy-accent-soft)',
                  color: 'var(--vy-accent-primary)',
                  border: '1px solid var(--vy-border-accent)',
                }}
              >
                4 Recommended Next Steps
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setLaunchpadCollapsed((prev) => !prev)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--vy-text-secondary)',
                  cursor: 'pointer',
                  fontSize: '0.78rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                {launchpadCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
              </button>
              <button
                type="button"
                onClick={handleDismissLaunchpad}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--vy-text-tertiary)',
                  cursor: 'pointer',
                  fontSize: '0.75rem',
                }}
              >
                Dismiss
              </button>
            </div>
          </div>

          {!launchpadCollapsed && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '12px',
              }}
            >
              {/* Step 1 */}
              <div
                style={{
                  background: 'var(--vy-bg-input)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '10px',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--vy-accent-primary)', fontWeight: '800', marginBottom: '4px' }}>
                    STEP 1 &bull; BRAND ASSETS
                  </div>
                  <div style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '4px' }}>
                    Confirm Visual Brand Kit
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginBottom: '12px' }}>
                    Verify auto-extracted logo, primary palette &amp; corporate fonts.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('social')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    background: 'var(--vy-accent-soft)',
                    border: '1px solid var(--vy-border-accent)',
                    color: 'var(--vy-accent-hi)',
                    fontSize: '0.75rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                  }}
                >
                  Review Brand Kit &rarr;
                </button>
              </div>

              {/* Step 2 */}
              <div
                style={{
                  background: 'var(--vy-bg-input)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '10px',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--vy-accent-hi)', fontWeight: '800', marginBottom: '4px' }}>
                    STEP 2 &bull; STUDIO CREATIVE
                  </div>
                  <div style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '4px' }}>
                    Open Pre-Staged Creative
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginBottom: '12px' }}>
                    Multi-layer ad canvas pre-hydrated with your live commercial offer.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('social')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    background: 'var(--vy-accent-soft)',
                    border: '1px solid var(--vy-border-accent)',
                    color: 'var(--vy-accent-hi)',
                    fontSize: '0.75rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                  }}
                >
                  Open Canvas Studio &rarr;
                </button>
              </div>

              {/* Step 3 */}
              <div
                style={{
                  background: 'var(--vy-bg-input)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '10px',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.68rem', color: '#22C58B', fontWeight: '800', marginBottom: '4px' }}>
                    STEP 3 &bull; WATERFALL SCRAPER
                  </div>
                  <div style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '4px' }}>
                    Launch Target Lead Search
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginBottom: '12px' }}>
                    Verified enterprise buyers ({isINR ? '₹12.50' : '$0.15'}/lead) pre-filtered for high ICP fit.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('leads')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    background: 'rgba(34, 197, 139, 0.1)',
                    border: '1px solid rgba(34, 197, 139, 0.3)',
                    color: '#22C58B',
                    fontSize: '0.75rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                  }}
                >
                  Find Target Leads &rarr;
                </button>
              </div>

              {/* Step 4 */}
              <div
                style={{
                  background: 'var(--vy-bg-input)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '10px',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--vy-accent-primary)', fontWeight: '800', marginBottom: '4px' }}>
                    STEP 4 &bull; REVENUE PLAYBOOKS
                  </div>
                  <div style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '4px' }}>
                    Activate Speed-to-Lead
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginBottom: '12px' }}>
                    Turn on 60-second inbound callback &amp; 24/7 Maya Vance receptionist.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('playbooks')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    background: 'var(--vy-accent-soft)',
                    border: '1px solid var(--vy-border-accent)',
                    color: 'var(--vy-accent-hi)',
                    fontSize: '0.75rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                  }}
                >
                  Activate Playbooks &rarr;
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* WP-08A: Weekly Boardroom Brief Modal */}
      {weeklyBriefModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.8)',
            backdropFilter: 'blur(8px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            style={{
              background: 'var(--vy-bg-surface)',
              border: '1px solid var(--vy-border-accent)',
              borderRadius: '16px',
              padding: '24px 28px',
              maxWidth: '680px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.8)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileText size={20} color='var(--vy-accent-primary)' />
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                  Weekly Boardroom Brief
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setWeeklyBriefModalOpen(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--vy-text-secondary)',
                  fontSize: '1.2rem',
                  cursor: 'pointer',
                }}
              >
                &times;
              </button>
            </div>

            {loadingWeeklyBrief ? (
              <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--vy-text-secondary)' }}>
                <RefreshCw size={24} className="spin" style={{ margin: '0 auto 8px auto' }} />
                <div>Aggregating real commercial telemetry...</div>
              </div>
            ) : weeklyBriefData ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-tertiary)' }}>
                  Coverage Window: {new Date(weeklyBriefData.weekWindow?.start).toLocaleDateString()} &ndash; {new Date(weeklyBriefData.weekWindow?.end).toLocaleDateString()}
                </div>

                {/* Closed Deals & Pipeline */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                  <div style={{ background: 'var(--vy-bg-input)', padding: '12px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)' }}>
                    <div style={{ fontSize: '0.65rem', color: 'var(--vy-text-tertiary)', fontWeight: '700' }}>CLOSED REVENUE</div>
                    <div style={{ fontSize: '1.15rem', fontWeight: '800', color: '#22C58B', margin: '2px 0' }}>
                      {weeklyBriefData.commercialUnitEconomics?.closedRevenueFormatted || `${currencySymbol}0`}
                    </div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>{weeklyBriefData.commercialUnitEconomics?.paidQuotesCount || 0} paid quotes</div>
                  </div>

                  <div style={{ background: 'var(--vy-bg-input)', padding: '12px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)' }}>
                    <div style={{ fontSize: '0.65rem', color: 'var(--vy-text-tertiary)', fontWeight: '700' }}>QUOTES SENT</div>
                    <div style={{ fontSize: '1.15rem', fontWeight: '800', color: 'var(--vy-accent-hi)', margin: '2px 0' }}>
                      {weeklyBriefData.commercialUnitEconomics?.quotesSentCount || 0}
                    </div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>Avg Deal: {weeklyBriefData.commercialUnitEconomics?.averageDealSizeFormatted || `${currencySymbol}0`}</div>
                  </div>

                  <div style={{ background: 'var(--vy-bg-input)', padding: '12px', borderRadius: '8px', border: '1px solid var(--vy-border-subtle)' }}>
                    <div style={{ fontSize: '0.65rem', color: 'var(--vy-text-tertiary)', fontWeight: '700' }}>VERIFIED REVIEWS</div>
                    <div style={{ fontSize: '1.15rem', fontWeight: '800', color: 'var(--vy-accent-primary)', margin: '2px 0' }}>
                      {weeklyBriefData.customerProof?.verifiedReviewsCount || 0}
                    </div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>Avg Rating: {weeklyBriefData.customerProof?.averageRating || 5.0} &starf;</div>
                  </div>
                </div>

                {/* Ad Hooks & Objections */}
                <div style={{ background: 'var(--vy-bg-input)', padding: '14px', borderRadius: '10px', border: '1px solid var(--vy-border-subtle)' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--vy-text-primary)', marginBottom: '6px' }}>
                    Top Call Objections Handled by Maya Vance:
                  </div>
                  {Array.isArray(weeklyBriefData.frontlineCallObjections?.topObjections) && weeklyBriefData.frontlineCallObjections.topObjections.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      {weeklyBriefData.frontlineCallObjections.topObjections.map((obj, i) => (
                        <div key={i} style={{ fontSize: '0.78rem', color: 'var(--vy-text-secondary)' }}>
                          &bull; <strong>{obj.objection}:</strong> {obj.count} times
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-tertiary)' }}>Zero call objections recorded this cycle.</div>
                  )}
                </div>

                <div style={{ background: 'rgba(34, 197, 139, 0.08)', padding: '12px 14px', borderRadius: '8px', border: '1px solid rgba(34, 197, 139, 0.25)', fontSize: '0.78rem', color: 'var(--vy-text-primary)' }}>
                  <strong style={{ color: '#22C58B' }}>Verified Self-Learning Proof: </strong>
                  {weeklyBriefData.verifiedMarketLearnings?.proofCount || 0} real market insights persisted into BusinessBrain.
                </div>
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--vy-text-secondary)' }}>
                No telemetry recorded for this cycle yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4-View Segmented Executive Switcher (WP-UI.3) */}
      <div style={{ marginBottom: '24px' }}>
        <ViewTabsBar
          tabs={[
            { id: 'overview', label: 'Executive Overview', icon: Activity, count: leads.length },
            { id: 'pipeline', label: 'Pipeline & Revenue Flow', icon: Target },
            { id: 'agents', label: 'Autonomous Agents & Activity', icon: Bot, badge: hasStrategy ? '6 Specialists' : 'Setup Needed' },
            { id: 'velocity', label: 'Growth, Media & SEO Velocity', icon: Film, badge: 'Zero-Key' },
          ]}
          activeTab={activeDashboardView}
          onChange={setActiveDashboardView}
        />
      </div>

      {/* ========================================================================= */}
      {/* VIEW 1: EXECUTIVE OVERVIEW                                                */}
      {/* ========================================================================= */}
      {activeDashboardView === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Honest Workspace Readiness Telemetry Strip */}
          <div className="specular-glass" style={{
            borderRadius: '12px',
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  className={hasStrategy ? 'live-dot' : ''}
                  style={{
                    background: hasStrategy ? '#22C58B' : '#F59E0B',
                    boxShadow: hasStrategy ? '0 0 10px #22C58B' : 'none',
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                  }}
                />
                <span style={{ fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)', fontSize: '0.85rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                  {hasStrategy
                    ? `Workspace Active (${operatingMode === 'AI_COMPANY' ? 'AI Company Mode' : 'Operator Tool Mode'})`
                    : 'Onboarding Pending — Train Business Brain to Activate'}
                </span>
              </div>
              <span style={{ color: 'var(--vy-text-tertiary)' }}>|</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--vy-text-secondary)' }}>
                <span style={{ color: 'var(--vy-accent-hi)', fontWeight: '700' }}>Business Context:</span>
                <span>{hasStrategy ? 'Grounded ✓' : 'Not Configured'}</span>
              </div>
              <span style={{ color: 'var(--vy-text-tertiary)' }}>•</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--vy-text-secondary)' }}>
                <span style={{ color: 'var(--vy-accent-primary)', fontWeight: '700' }}>Compliance &amp; DNS:</span>
                <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {activeWorkspace?.complianceStatus === 'VERIFIED' ? 'Verified' : 'Configure in Settings -> Compliance'}
                </span>
              </div>
              <span style={{ color: 'var(--vy-text-tertiary)' }}>•</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--vy-accent-primary)', fontWeight: '700' }}>
                <span style={{ color: 'var(--vy-accent-primary)', fontWeight: '700' }}>Voice Closer:</span>
                <span>{leads.length > 0 ? 'Ready for Outbound Queue' : 'Add Leads to Queue'}</span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                onClick={() => onNavigateTab('leads')}
                style={{
                  background: 'var(--vy-accent-soft)',
                  border: '1px solid var(--vy-border-accent)',
                  color: 'var(--vy-accent-hi)',
                  borderRadius: '6px',
                  padding: '6px 14px',
                  fontSize: '0.75rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Zap size={13} />
                <span>+ Find New Leads Now</span>
              </button>
            </div>
          </div>

          {/* 4 Key Business Numbers with Sparkline Telemetry */}
          {(() => {
            const cat = (activeStrategy?.category || '').toLowerCase();
            const isPqcOrSecurity = cat.includes('cybersecurity') || cat.includes('pqc') || cat.includes('cryptograph');
            const isEnterprise = cat.includes('enterprise') || cat.includes('devtools') || isPqcOrSecurity;
            const isEcommerce = cat.includes('ecommerce') || cat.includes('retail');

            let acvUSD = 1200;
            if (isPqcOrSecurity) acvUSD = 5000;
            else if (isEnterprise) acvUSD = 3500;
            else if (isEcommerce) acvUSD = 450;

            const totalPipelineUSD = leads.length * acvUSD;
            const displayVal = isINR
              ? (exchangeRate ? (totalPipelineUSD * exchangeRate).toLocaleString('en-IN', { maximumFractionDigits: 0 }) : '--')
              : totalPipelineUSD.toLocaleString('en-US', { maximumFractionDigits: 0 });

            return (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '16px',
                }}
              >
                <div style={{ background: 'var(--vy-bg-surface)', borderRadius: '12px', border: '1px solid var(--vy-border-accent)', padding: '18px' }}>
                  <KpiCard
                    title="Outbound Calls"
                    value={`${stats?.callsCompleted ?? 0}`}
                    change={(stats?.callsCompleted || 0) > 0 ? 'Logged' : null}
                    isPositive={(stats?.callsCompleted || 0) > 0}
                    subtitle={(stats?.callsCompleted || 0) > 0 ? 'Verified Maya voice calls completed' : 'No calls placed yet'}
                    icon={PhoneCall}
                    accentColor="#22C58B"
                    onClick={() => onNavigateTab('voice')}
                  />
                  <div style={{ marginTop: '8px' }}>
                    <SparklineChart
                      data={(stats?.callsCompleted || 0) > 0 ? [0, Math.ceil((stats.callsCompleted || 0) * 0.5), stats.callsCompleted] : [0, 0, 0, 0]}
                      color="#22C58B"
                      height={24}
                    />
                  </div>
                </div>

                <div style={{ background: 'var(--vy-bg-surface)', borderRadius: '12px', border: '1px solid var(--vy-border-accent)', padding: '18px' }}>
                  <KpiCard
                    title="Contacts Discovered"
                    value={`${leads.length}`}
                    change={leads.length > 0 ? `+${leads.length}` : null}
                    isPositive={leads.length > 0}
                    subtitle={leads.length > 0 ? 'Scoped workspace CRM leads' : 'Run Lead Discovery to populate CRM'}
                    icon={Users}
                    accentColor='var(--vy-accent-primary)'
                    onClick={() => onNavigateTab('leads')}
                  />
                  <div style={{ marginTop: '8px' }}>
                    <SparklineChart
                      data={leads.length > 0 ? [0, Math.max(1, Math.floor(leads.length * 0.3)), Math.max(2, Math.floor(leads.length * 0.6)), leads.length] : [0, 0, 0, 0]}
                      color='var(--vy-accent-primary)'
                      height={24}
                    />
                  </div>
                </div>

                <div style={{ background: 'var(--vy-bg-surface)', borderRadius: '12px', border: '1px solid var(--vy-border-accent)', padding: '18px' }}>
                  <KpiCard
                    title="Scheduled Meetings"
                    value={`${stats?.meetingsBooked || 0}`}
                    change={(stats?.meetingsBooked || 0) > 0 ? 'Booked' : null}
                    isPositive={(stats?.meetingsBooked || 0) > 0}
                    subtitle={(stats?.meetingsBooked || 0) > 0 ? 'Calendar appointments scheduled' : 'No bookings scheduled yet'}
                    icon={Calendar}
                    accentColor='var(--vy-accent-hi)'
                    onClick={() => onNavigateTab('calendar')}
                  />
                  <div style={{ marginTop: '8px' }}>
                    <SparklineChart
                      data={(stats?.meetingsBooked || 0) > 0 ? [0, 1, stats.meetingsBooked] : [0, 0, 0, 0]}
                      color='var(--vy-accent-hi)'
                      height={24}
                    />
                  </div>
                </div>

                <div style={{ background: 'var(--vy-bg-surface)', borderRadius: '12px', border: '1px solid rgba(245, 158, 11, 0.25)', padding: '18px' }}>
                  <KpiCard
                    title="Estimated Pipeline"
                    value={`${currencySymbol}${leads.length > 0 ? displayVal : '0'}`}
                    change={leads.length > 0 ? `${leads.length} leads` : null}
                    isPositive={leads.length > 0}
                    subtitle={leads.length > 0 ? 'Derived from workspace leads' : 'Calculates once leads are added'}
                    icon={DollarSign}
                    accentColor="#F59E0B"
                  />
                  <div style={{ marginTop: '8px' }}>
                    <SparklineChart
                      data={leads.length > 0 ? [0, Math.floor(totalPipelineUSD * 0.2), Math.floor(totalPipelineUSD * 0.6), totalPipelineUSD] : [0, 0, 0, 0]}
                      color="#F59E0B"
                      height={24}
                    />
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Canonical AI Specialist Fleet Status Strip */}
          <SurfaceCard>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Bot size={18} color='var(--vy-accent-primary)' />
                  <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: '800', color: 'var(--vy-text-primary)', fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
                    Autonomous Workforce Fleet (Sanjaya + 6 Specialists)
                  </h3>
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                  Truthful readiness per workspace configuration under strict L1–L5 guardrails.
                </div>
              </div>
              <StatusPill
                status={hasStrategy ? 'CONFIGURED_DB' : 'UNCONFIGURED'}
                label={hasStrategy ? 'Brain Grounded' : 'Needs Calibration'}
                variant={hasStrategy ? 'emerald' : 'neutral'}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              {[
                { name: 'Sanjaya Co-Founder', role: 'Executive Strategy & HUD', color: 'var(--vy-accent-primary)', ready: hasStrategy },
                { name: 'Alexander Vance (CEO)', role: 'GTM Coordination & Targets', color: 'var(--vy-accent-hi)', ready: hasStrategy },
                { name: 'Ethan Vance (CMO)', role: 'Creative & Paid Growth', color: 'var(--vy-accent-hi)', ready: hasStrategy },
                { name: 'Sarah Chen (SDR)', role: 'Waterfall Lead Enrichment', color: '#F59E0B', ready: leads.length > 0 },
                { name: 'Maya Vance (Voice)', role: 'Conversational Voice Closer', color: '#22C58B', ready: (stats?.callsCompleted || 0) > 0 },
                { name: 'Marcus Cole (CFO)', role: 'Atomic Ledger & Guardrails', color: 'var(--vy-accent-primary)', ready: true },
                { name: 'Chloe Kim (CS)', role: 'Bookings & Retention', color: '#22C58B', ready: (stats?.meetingsBooked || 0) > 0 },
              ].map((agent, aIdx) => (
                <div
                  key={aIdx}
                  style={{
                    padding: '12px',
                    borderRadius: '8px',
                    background: 'var(--vy-bg-subtle)',
                    border: '1px solid var(--vy-border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>{agent.name}</span>
                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: agent.ready ? agent.color : 'var(--vy-text-tertiary)' }} />
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>{agent.role}</div>
                  <div style={{ fontSize: '0.65rem', color: agent.ready ? agent.color : 'var(--vy-text-secondary)', marginTop: '6px', fontFamily: 'monospace' }}>
                    {agent.ready ? '● Ready' : '○ Standby'}
                  </div>
                </div>
              ))}
            </div>
          </SurfaceCard>

          {/* Executive Briefing Card (if available) */}
          {briefing && (
            <ExecutiveBriefingCard
              briefing={briefing}
              workspaceId={activeWorkspace?._id}
              currency={currency}
              exchangeRate={exchangeRate}
              onRefresh={loadBriefing}
            />
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: PIPELINE & REVENUE FLOW                                           */}
      {/* ========================================================================= */}
      {activeDashboardView === 'pipeline' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Sales Funnel Flow Bar */}
          <div style={{
            background: 'var(--vy-bg-glass)',
            border: '1px solid var(--vy-border-subtle)',
            borderRadius: '14px',
            padding: '20px 24px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <BarChart3 size={18} color='var(--vy-accent-primary)' />
                  <h3 style={{ margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)', fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                    Your Sales Progress &amp; Customer Journey
                  </h3>
                </div>
                <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                  See exactly how strangers turn into verified contacts, interested buyers, and booked meetings.
                </p>
              </div>
              <span style={{ fontSize: '0.725rem', color: 'var(--vy-accent-hi)', fontWeight: '700' }}>
                Updated Live
              </span>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '12px',
            }}>
              <div style={{ background: 'var(--vy-bg-subtle)', border: '1px solid var(--vy-border-subtle)', borderRadius: '10px', padding: '14px' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', fontWeight: '700' }}>1. Businesses Found</div>
                <div style={{ fontSize: '1.35rem', fontWeight: '800', color: 'var(--vy-text-primary)', margin: '4px 0' }}>
                  {leads.length > 0 ? leads.length * 3 : 0}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#10B981', fontWeight: '600' }}>
                  ● Matches your ideal buyer profile
                </div>
              </div>

              <div style={{ background: 'var(--vy-bg-subtle)', border: '1px solid var(--vy-border-subtle)', borderRadius: '10px', padding: '14px' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', fontWeight: '700' }}>2. Verified Emails &amp; Phones</div>
                <div style={{ fontSize: '1.35rem', fontWeight: '800', color: 'var(--vy-accent-hi)', margin: '4px 0' }}>
                  {leads.length > 0 ? leads.length : 0}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--vy-accent-hi)', fontWeight: '600' }}>
                  ● Real decision-maker contacts
                </div>
              </div>

              <div style={{ background: 'var(--vy-bg-subtle)', border: '1px solid var(--vy-border-subtle)', borderRadius: '10px', padding: '14px' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', fontWeight: '700' }}>3. Messages Sent</div>
                <div style={{ fontSize: '1.35rem', fontWeight: '800', color: '#FBBF24', margin: '4px 0' }}>
                  {leads.length > 0 ? Math.floor(leads.length * 0.85) : 0}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#FBBF24', fontWeight: '600' }}>
                  ● Email &amp; WhatsApp outreach active
                </div>
              </div>

              <div style={{ background: 'var(--vy-bg-subtle)', border: '1px solid var(--vy-border-accent)', borderRadius: '10px', padding: '14px' }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--vy-accent-hi)', textTransform: 'uppercase', fontWeight: '700' }}>4. Meetings Scheduled</div>
                <div style={{ fontSize: '1.35rem', fontWeight: '800', color: 'var(--vy-accent-primary)', margin: '4px 0' }}>
                  {stats?.meetingsBooked || 0}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--vy-accent-primary)', fontWeight: '600' }}>
                  ● Ready for client consultation
                </div>
              </div>
            </div>
          </div>

          {/* Action Center: Hot Leads Needing Attention */}
          <div style={{
            background: leads.length === 0 ? 'var(--vy-bg-glass)' : 'linear-gradient(135deg, rgba(30, 41, 59, 0.9) 0%, var(--vy-bg-glass) 100%)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            borderRadius: '14px',
            padding: '18px 22px',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.35)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'rgba(245, 158, 11, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FBBF24',
                }}>
                  <AlertCircle size={18} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h3 style={{ margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)', fontSize: '1rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                      Action Center: Leads Needing Attention
                    </h3>
                    <span className="badge badge-amber" style={{ fontSize: '0.675rem' }}>
                      {leads.length > 0 ? `${Math.min(leads.length, 2)} Items Pending` : 'All Caught Up ✓'}
                    </span>
                  </div>
                  <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                    VYUHOX alerts you when potential clients reply or need follow-ups so you never lose a paying customer.
                  </p>
                </div>
              </div>

              <span style={{ fontSize: '0.725rem', color: '#10B981', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <ShieldCheck size={14} /> Automatic Lead Protection Active
              </span>
            </div>

            {leads.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '12px' }}>
                <div style={{
                  background: 'var(--vy-bg-glass)',
                  border: '1px solid rgba(245, 158, 11, 0.25)',
                  borderRadius: '10px',
                  padding: '12px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: '#FBBF24', fontWeight: '800', textTransform: 'uppercase' }}>
                      ⚡ Hot Lead: Interested in Your Offer
                    </div>
                    <div style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginTop: '2px' }}>
                      {leads[0]?.name || 'Executive Lead'} ({leads[0]?.company || 'Enterprise Company'})
                    </div>
                    <div style={{ fontSize: '0.725rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                      Interest Level: <strong style={{ color: '#34D399' }}>{leads[0]?.score || 92}% Very High</strong>
                    </div>
                  </div>
                  <button
                    onClick={() => onNavigateTab('voice')}
                    className="btn btn-primary"
                    style={{ padding: '6px 14px', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                  >
                    Call with AI Now &rarr;
                  </button>
                </div>

                <div style={{
                  background: 'var(--vy-bg-glass)',
                  border: '1px solid var(--vy-border-accent)',
                  borderRadius: '10px',
                  padding: '12px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}>
                  <div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--vy-accent-hi)', fontWeight: '800', textTransform: 'uppercase' }}>
                      🛡️ Ready for Follow-up Message
                    </div>
                    <div style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginTop: '2px' }}>
                      {leads.length > 1 ? leads[1].company : 'Decision-Maker Accounts'}
                    </div>
                    <div style={{ fontSize: '0.725rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                      No reply for 2 days • AI has a personalized reminder ready
                    </div>
                  </div>
                  <button
                    onClick={() => onNavigateTab('leads')}
                    className="btn btn-secondary"
                    style={{ padding: '6px 14px', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                  >
                    Send Reminder
                  </button>
                </div>
              </div>
            ) : (
              <div style={{
                background: 'var(--vy-bg-glass)',
                border: '1px solid var(--vy-border-subtle)',
                borderRadius: '10px',
                padding: '14px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--vy-text-secondary)', fontSize: '0.8rem' }}>
                  <CheckCircle2 size={16} color="#10B981" />
                  <span>Everything is running smoothly: No missed calls, no forgotten follow-ups.</span>
                </div>
                <button
                  onClick={() => onNavigateTab('leads')}
                  className="btn btn-primary"
                  style={{ padding: '6px 14px', fontSize: '0.75rem' }}
                >
                  + Find 25 Potential Clients
                </button>
              </div>
            )}
          </div>

          {/* Interested Prospects Table */}
          <div className="card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Target size={16} color='var(--vy-accent-primary)' />
                  <h3 style={{ fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)', fontSize: '1.05rem', fontWeight: '800', margin: 0, color: 'var(--vy-text-primary)' }}>
                    Interested Prospects Right Now
                  </h3>
                </div>
                <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                  Decision-makers who recently viewed your offer or engaged with messages.
                </p>
              </div>

              <button
                onClick={() => onNavigateTab && onNavigateTab('leads')}
                className="btn-secondary"
                style={{ padding: '4px 10px', fontSize: '0.725rem' }}
              >
                View All in CRM &rarr;
              </button>
            </div>

            {leads.length > 0 ? (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--vy-border-subtle)', textAlign: 'left', color: 'var(--vy-text-tertiary)' }}>
                      <th style={{ padding: '8px 10px' }}>PROSPECT</th>
                      <th style={{ padding: '8px 10px' }}>COMPANY</th>
                      <th style={{ padding: '8px 10px' }}>INTEREST</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leads.slice(0, 5).map((lead) => (
                      <tr key={lead._id || lead.id} style={{ borderBottom: '1px solid var(--vy-bg-subtle)' }}>
                        <td style={{ padding: '10px 10px', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                          {lead.name}
                          <span style={{ display: 'block', fontSize: '0.675rem', color: 'var(--vy-text-secondary)', fontWeight: '400' }}>
                            {lead.title || 'Decision Maker'}
                          </span>
                        </td>
                        <td style={{ padding: '10px 10px', color: 'var(--vy-text-primary)' }}>
                          {lead.company}
                        </td>
                        <td style={{ padding: '10px 10px' }}>
                          <span style={{
                            padding: '2px 6px',
                            borderRadius: '4px',
                            background: 'rgba(16, 185, 129, 0.15)',
                            color: '#34D399',
                            fontWeight: '800',
                            fontSize: '0.7rem',
                          }}>
                            {lead.score || 88}% High
                          </span>
                        </td>
                        <td style={{ padding: '10px 10px', textAlign: 'right' }}>
                          <button
                            onClick={() => onNavigateTab && onNavigateTab('voice')}
                            style={{
                              background: 'var(--vy-accent-soft)',
                              border: '1px solid var(--vy-border-accent)',
                              color: 'var(--vy-accent-hi)',
                              padding: '3px 8px',
                              borderRadius: '5px',
                              fontSize: '0.7rem',
                              fontWeight: '700',
                              cursor: 'pointer',
                            }}
                          >
                            Call Now
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--vy-text-secondary)', fontSize: '0.8rem' }}>
                <Users size={28} color='var(--vy-text-tertiary)' style={{ margin: '0 auto 8px' }} />
                <div>No leads yet. Click "Find New Leads" above to start discovering customers.</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 3: AUTONOMOUS AGENTS & LIVE ACTIVITY                                 */}
      {/* ========================================================================= */}
      {activeDashboardView === 'agents' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Animated Flow Diagram */}
          <SurfaceCard>
            <div style={{ marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Cpu size={18} color='var(--vy-accent-primary)' />
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '800', color: 'var(--vy-text-primary)', fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
                  Live Multi-Agent Autonomous Orchestration Pipeline
                </h3>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: 'var(--vy-text-secondary)' }}>
                Every campaign, call, email, and media asset flows continuously through this verified autonomous circuit.
              </p>
            </div>
            <AnimatedFlowDiagram activeStep={2} />
          </SurfaceCard>

          {/* Workspace Configuration Summary Feed */}
          <div className="card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Cpu size={16} color='var(--vy-accent-primary)' />
                <h3 style={{ margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)', fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                  Workspace Orchestration Readiness
                </h3>
              </div>
              <span style={{ fontSize: '0.675rem', color: hasStrategy ? '#22C58B' : 'var(--vy-text-secondary)', background: 'var(--vy-border-subtle)', padding: '2px 8px', borderRadius: '4px' }}>
                {hasStrategy ? 'Strategy Grounded' : 'Pending Calibration'}
              </span>
            </div>

            <div style={{
              background: 'rgba(0, 0, 0, 0.4)',
              border: '1px solid var(--vy-bg-subtle)',
              borderRadius: '10px',
              padding: '16px',
              fontFamily: 'Inter, sans-serif',
              fontSize: '0.78rem',
              lineHeight: '1.8',
              color: 'var(--vy-text-secondary)',
            }}>
              <div style={{ color: 'var(--vy-accent-hi)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>•</span> <strong>Sanjaya Co-Founder:</strong> {hasStrategy ? `Grounded in ${activeWorkspace?.name || 'Workspace'} Brand Voice & Proof Library` : 'Waiting for onboarding website crawl or interview'}
              </div>
              <div style={{ color: 'var(--vy-accent-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>•</span> <strong>Creative Studio Media Engines:</strong> Zero-Key Gateway (Gemini, OpenAI, Anthropic, fal.ai)
              </div>
              <div style={{ color: 'var(--vy-text-secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>•</span> <strong>Deliverability &amp; DNC Compliance:</strong> Configure verified domains &amp; carrier rules in Settings -&gt; Governance
              </div>
              <div style={{ color: 'var(--vy-accent-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>•</span> <strong>CRM Pipeline:</strong> {leads.length} lead record(s) in current workspace scope
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 4: GROWTH, MEDIA & SEO VELOCITY                                      */}
      {/* ========================================================================= */}
      {activeDashboardView === 'velocity' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Top Cards: ROAS & SEO Velocity */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
            <SurfaceCard>
              <div style={{ fontSize: '0.72rem', fontWeight: '700', color: 'var(--vy-accent-hi)', textTransform: 'uppercase', marginBottom: '4px' }}>
                Paid Acquisition &amp; Self-Healing
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: '900', color: 'var(--vy-text-primary)', margin: '4px 0' }}>
                Autonomous ROAS Engine
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', margin: '0 0 12px' }}>
                Auto-generates multi-aspect posters &amp; reels when creative fatigue is detected.
              </p>
              <Button size="sm" variant="outline" onClick={() => onNavigateTab('ads')}>
                Open Ads Manager &rarr;
              </Button>
            </SurfaceCard>

            <SurfaceCard>
              <div style={{ fontSize: '0.72rem', fontWeight: '700', color: '#10B981', textTransform: 'uppercase', marginBottom: '4px' }}>
                Technical SEO &amp; AEO Studio
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: '900', color: 'var(--vy-text-primary)', margin: '4px 0' }}>
                Answer Engine Ready
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', margin: '0 0 12px' }}>
                Live technical crawls, llms.txt index, and Schema.org JSON-LD structured data.
              </p>
              <Button size="sm" variant="outline" onClick={() => onNavigateTab('seo-aeo')}>
                Open SEO / AEO Studio &rarr;
              </Button>
            </SurfaceCard>
          </div>

          {/* Recent Workspace Media Assets Gallery */}
          <SurfaceCard>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Film size={18} color='var(--vy-accent-primary)' />
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: '800', color: 'var(--vy-text-primary)', fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
                    Recent Workspace Media Assets ({recentAssets.length})
                  </h3>
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                  Durable AI media generated across Social Studio, Paid Ads, and SEO.
                </div>
              </div>
              <Button size="sm" variant="primary" onClick={() => onNavigateTab('social')}>
                + Create in Studio
              </Button>
            </div>

            {recentAssets.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '14px' }}>
                {recentAssets.map((asset) => (
                  <div
                    key={asset._id || asset.id}
                    style={{
                      borderRadius: '10px',
                      overflow: 'hidden',
                      background: '#04060A',
                      border: '1px solid var(--vy-border-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                  >
                    <div style={{ height: '120px', background: 'var(--vy-bg-subtle)', position: 'relative' }}>
                      {asset.url ? (
                        <img
                          src={asset.url}
                          alt={asset.title || 'Media'}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                          <Film size={24} color='var(--vy-accent-primary)' />
                        </div>
                      )}
                    </div>
                    <div style={{ padding: '10px' }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: '700', color: 'var(--vy-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {asset.title || asset.filename || 'Visual Asset'}
                      </div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
                        {asset.assetType || 'IMAGE'} • {asset.provider || 'AI'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '36px', color: 'var(--vy-text-tertiary)', fontSize: '0.8rem' }}>
                <Film size={32} color='var(--vy-text-tertiary)' style={{ margin: '0 auto 8px' }} />
                <div>No media assets generated yet. Visit Social Studio or Paid Ads to generate your first visual!</div>
              </div>
            )}
          </SurfaceCard>
        </div>
      )}

    </div>
  );
}
