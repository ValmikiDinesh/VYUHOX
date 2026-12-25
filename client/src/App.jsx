import React, { useState, useEffect, lazy, Suspense } from 'react';
import { io } from 'socket.io-client';
import { getSocketEndpoint, getSocketOptions } from './services/runtimeConfig';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import DashboardView from './views/DashboardView';
import ClientDashboardView from './views/ClientDashboardView';
import SuperAdminSidebar from './components/admin/SuperAdminSidebar';
import SuperAdminTopBar from './components/admin/SuperAdminTopBar';
import LeadsView from './views/LeadsView';
import SettingsWalletView from './views/SettingsWalletView';
import PhaseRoadmapPreview from './views/PhaseRoadmapPreview';
import LandingPage from './pages/LandingPage';
import PublicLayout from './components/ui/PublicLayout';
import HomePage from './pages/public/HomePage';
import PlatformPage from './pages/public/PlatformPage';
import SanjayaWorkforcePage from './pages/public/SanjayaWorkforcePage';
import SolutionsPage from './pages/public/SolutionsPage';
import PricingPage from './pages/public/PricingPage';
import SecurityPage from './pages/public/SecurityPage';
import AboutPage from './pages/public/AboutPage';
import ContactPage from './pages/public/ContactPage';
import LegalPage from './pages/public/LegalPage';
import ClientAuthPage from './pages/ClientAuthPage';
import AdminAuthPage from './pages/AdminAuthPage';
import SetupPassword from './pages/auth/SetupPassword';
import ResetPassword from './pages/auth/ResetPassword';
import AcceptInvite from './pages/auth/AcceptInvite';

const SuperAdminDashboard = lazy(() => import('./pages/SuperAdminDashboard'));
const StrategyPlanner = lazy(() => import('./pages/StrategyPlanner'));
const LeadFinder = lazy(() => import('./pages/LeadFinder'));
const OmnichannelInbox = lazy(() => import('./pages/OmnichannelInbox'));
const VoiceStudio = lazy(() => import('./pages/VoiceStudio'));
const SocialStudio = lazy(() => import('./pages/SocialStudio'));
const AdsManager = lazy(() => import('./pages/AdsManager'));
const IntegrationsHub = lazy(() => import('./pages/IntegrationsHub'));
const CalendarSettings = lazy(() => import('./pages/CalendarSettings'));
const ComplianceSettings = lazy(() => import('./pages/ComplianceSettings'));
const AICompanyHQ = lazy(() => import('./pages/AICompanyHQ'));
const AgentStore = lazy(() => import('./pages/AgentStore'));
const SeoAeoStudio = lazy(() => import('./pages/SeoAeoStudio'));
const RevenuePlaybooksStudio = lazy(() => import('./pages/RevenuePlaybooksStudio'));
const SpamChecker = lazy(() => import('./pages/FreeTools/SpamChecker'));
const IcpCalculator = lazy(() => import('./pages/FreeTools/IcpCalculator'));
const DnsTester = lazy(() => import('./pages/FreeTools/DnsTester'));
const AISoftwareOrganization = lazy(() => import('./pages/evolution/AISoftwareOrganization'));
const OnboardingWizard = lazy(() => import('./pages/OnboardingWizard'));

export const LEGACY_TAB_TO_HUB = {
  // Command HQ
  dashboard: { hub: 'command', subTab: 'dashboard', label: 'Executive Dashboard' },
  overview: { hub: 'command', subTab: 'dashboard', label: 'Executive Dashboard' },
  command: { hub: 'command', subTab: 'dashboard', label: 'Command HQ' },
  sanjaya: { hub: 'command', subTab: 'ai-company', label: 'Sanjaya Co-Founder' },
  'ai-company': { hub: 'command', subTab: 'ai-company', label: 'AI Company HQ' },
  'ai-software-org': { hub: 'command', subTab: 'ai-software-org', label: 'AI Software Org' },
  evolution: { hub: 'command', subTab: 'ai-software-org', label: 'AI Software Org' },
  'agent-store': { hub: 'command', subTab: 'agent-store', label: 'Agent Store' },

  // Pipeline & CRM
  pipeline: { hub: 'pipeline', subTab: 'leads', label: 'Pipeline & CRM' },
  leads: { hub: 'pipeline', subTab: 'leads', label: 'Lead Finder & CRM' },
  inbox: { hub: 'pipeline', subTab: 'inbox', label: 'Omnichannel Inbox' },
  messaging: { hub: 'pipeline', subTab: 'inbox', label: 'Omnichannel Inbox' },
  voice: { hub: 'pipeline', subTab: 'voice', label: 'Voice Studio (Maya)' },

  // Revenue Playbooks
  revenue: { hub: 'revenue', subTab: 'playbooks', label: 'Revenue Playbooks' },
  playbooks: { hub: 'revenue', subTab: 'playbooks', label: '6 Playbooks & Quotes' },
  calendar: { hub: 'revenue', subTab: 'calendar', label: 'Calendar & Bookings' },
  reviews: { hub: 'revenue', subTab: 'reviews', label: 'Verified Reviews' },

  // Creative Studio
  creative: { hub: 'creative', subTab: 'social', label: 'Creative Studio' },
  social: { hub: 'creative', subTab: 'social', label: 'Creative Studio' },

  // Paid Growth
  growth: { hub: 'ads', subTab: 'ads', label: 'Paid Growth' },
  ads: { hub: 'ads', subTab: 'ads', label: 'Paid Growth' },

  // Organic SEO & AEO
  seo: { hub: 'seo-aeo', subTab: 'seo-aeo', label: 'Organic SEO & AEO' },
  'seo-aeo': { hub: 'seo-aeo', subTab: 'seo-aeo', label: 'Organic SEO & AEO' },

  // Settings & Governance
  settings: { hub: 'settings', subTab: 'wallet', label: 'Settings & Governance' },
  wallet: { hub: 'settings', subTab: 'wallet', label: 'Wallet & Billing' },
  brand_kit: { hub: 'settings', subTab: 'brand_kit', label: 'Visual Brand Kit' },
  'brand-kit': { hub: 'settings', subTab: 'brand_kit', label: 'Visual Brand Kit' },
  strategy: { hub: 'settings', subTab: 'strategy', label: 'Strategy & Onboarding' },
  onboarding: { hub: 'settings', subTab: 'onboarding', label: 'Strategy & Onboarding' },
  integrations: { hub: 'settings', subTab: 'integrations', label: 'Carrier Integrations' },
  carriers: { hub: 'settings', subTab: 'integrations', label: 'Carrier Integrations' },
  compliance: { hub: 'settings', subTab: 'compliance', label: 'Deliverability & DNC' },
  deliverability: { hub: 'settings', subTab: 'compliance', label: 'Deliverability & DNC' },

  // Superadmin
  'admin-plans': { hub: 'admin-plans', subTab: 'admin-plans', label: 'Super Admin Console' },
};

import ModeSwitchModal from './components/ModeSwitchModal';
import NewLeadModal from './components/modals/NewLeadModal';
import NewWorkspaceModal from './components/modals/NewWorkspaceModal';
import AddFundsModal from './components/modals/AddFundsModal';
import BulkImportModal from './components/modals/BulkImportModal';
import ConnectChannelsModal from './components/modals/ConnectChannelsModal';
import SanjayaVoiceCommander from './components/SanjayaVoiceCommander';
import SupportHelpWidget from './components/SupportHelpWidget';
import TacticalCommandDock from './components/TacticalCommandDock';
import UniversalCommandPalette from './components/UniversalCommandPalette';
import HubContextBar from './components/HubContextBar';
import { applyTheme, getActiveTheme } from './theme/themeEngine';
import { Mic, Sparkles } from 'lucide-react';

import { api } from './services/api';
import { authStorage } from './services/authStorage';

function AppContent() {
  const activePortal = authStorage.getPortalFromPath();
  const [workspaces, setWorkspaces] = useState([]);
  const [activeWorkspace, setActiveWorkspace] = useState(() => {
    try {
      return authStorage.getActiveWorkspace(activePortal);
    } catch {}
    return null;
  });
  const [isVerifyingAdmin, setIsVerifyingAdmin] = useState(() => {
    try {
      return activePortal === 'admin' && Boolean(authStorage.getToken('admin'));
    } catch {
      return false;
    }
  });
  const [sessionNotice, setSessionNotice] = useState(null);
  const [appToast, setAppToast] = useState(null);

  useEffect(() => {
    let timer = null;
    const handleToast = (e) => {
      const detail = e?.detail || {};
      if (!detail.message) return;
      setAppToast({ message: detail.message, type: detail.type || 'info' });
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setAppToast(null), 4500);
    };
    window.addEventListener('vyuhox:toast', handleToast);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('vyuhox:toast', handleToast);
    };
  }, []);
  const [leads, setLeads] = useState([]);
  const [stats, setStats] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [workspacePulse, setWorkspacePulse] = useState(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeTheme, setActiveTheme] = useState(() => getActiveTheme());
  const [operatingMode, setOperatingMode] = useState('AI_COMPANY');
  const [activeTab, setActiveTabRaw] = useState(() => {
    try {
      const path = (window.location.pathname || '').toLowerCase();
      if (path.includes('playbooks')) return 'playbooks';
      if (path.includes('leads')) return 'leads';
      if (path.includes('inbox')) return 'inbox';
      if (path.includes('voice')) return 'voice';
    } catch (e) {}
    return 'dashboard';
  });
  const setActiveTab = (rawTab) => {
    const mapped = LEGACY_TAB_TO_HUB[rawTab]?.subTab || rawTab || 'dashboard';
    setActiveTabRaw(mapped);
  };
  const [uiContext, setUiContext] = useState({
    activeTab: 'dashboard',
    selectedLeadId: null,
    selectedCampaignId: null,
    selectedThreadId: null,
    selectedCallId: null,
    viewLabel: 'Dashboard',
  });

  useEffect(() => {
    setUiContext((prev) => ({
      ...prev,
      activeTab,
      viewLabel: activeTab.charAt(0).toUpperCase() + activeTab.slice(1),
    }));
  }, [activeTab]);

  useEffect(() => {
    const handleAskSanjaya = (e) => {
      const detail = e?.detail || {};
      if (detail.uiContext) {
        setUiContext((prev) => ({ ...prev, ...detail.uiContext }));
      }
      setIsSanjayaOpen(true);
    };

    window.addEventListener('vyuhox:ask-sanjaya', handleAskSanjaya);
    return () => window.removeEventListener('vyuhox:ask-sanjaya', handleAskSanjaya);
  }, []);
  const [socket, setSocket] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [targetChatConversationId, setTargetChatConversationId] = useState(null);
  const [globalAnnouncement, setGlobalAnnouncement] = useState(null);

  // Clean HTML5 Path Navigation (Zero Hash '#' in URL)
  // - '/admin', '/admin/login'          -> 'admin_login' (Super Admin Master Portal)
  // - '/login', '/signin'               -> 'client_login' (Business Client Login)
  // - '/signup', '/register'            -> 'client_signup' (Business Client Registration)
  // - '/app'                            -> 'app' (App Workspace)
  // - '/tools/spam-checker'             -> 'tool_spam_checker'
  // - '/tools/icp-calculator'           -> 'tool_icp_calculator'
  // - '/tools/dns-lookup'               -> 'tool_dns_tester'
  // - default '/'                       -> 'landing' (Public Website)
  const getViewFromLocation = () => {
    let path = (window.location.pathname || '/').toLowerCase();
    const hash = (window.location.hash || '').toLowerCase();

    // Seamlessly migrate legacy hash routes (preserve section anchors like /platform#scraper)
    if (hash) {
      let migratedLegacy = true;
      if (hash.startsWith('#admin')) path = '/admin';
      else if (hash.startsWith('#login') || hash.startsWith('#signin')) path = '/login';
      else if (hash.startsWith('#signup') || hash.startsWith('#register')) path = '/signup';
      else if (hash.startsWith('#setup-password')) path = '/setup-password';
      else if (hash.startsWith('#app')) path = '/app';
      else if (hash.startsWith('#platform')) path = '/platform';
      else if (hash.startsWith('#sanjaya') || hash.startsWith('#agents')) path = '/sanjaya';
      else if (hash.startsWith('#solutions')) path = '/solutions';
      else if (hash.startsWith('#pricing')) path = '/pricing';
      else if (hash.startsWith('#security')) path = '/security';
      else if (hash.startsWith('#about')) path = '/about';
      else if (hash.startsWith('#contact')) path = '/contact';
      else if (hash.startsWith('#privacy')) path = '/privacy';
      else if (hash.startsWith('#terms')) path = '/terms';
      else if (hash.includes('spam-checker')) path = '/tools/spam-checker';
      else if (hash.includes('icp-calculator')) path = '/tools/icp-calculator';
      else if (hash.includes('dns')) path = '/tools/dns-lookup';
      else if (hash === '#landing' || hash === '#') path = '/';
      else migratedLegacy = false;

      if (migratedLegacy && typeof window !== 'undefined' && window.history?.replaceState) {
        window.history.replaceState(null, '', path + window.location.search);
      }
    }

    // HARD PORTAL GATE: /admin routes ONLY check vyuhox_admin_* and NEVER render Client Portal
    if (path === '/admin' || path === '/admin/login' || path.startsWith('/admin/')) {
      const adminToken = authStorage.getToken('admin');
      const adminUser = authStorage.getUser('admin');
      if (adminToken && (!adminUser || adminUser.role === 'superadmin')) {
        if (typeof window !== 'undefined' && window.history?.replaceState && path !== '/admin') {
          window.history.replaceState({}, '', '/admin');
        }
        return 'admin_portal';
      }
      return 'admin_login';
    }

    // Client auth routes strictly use vyuhox_client_* session
    const clientToken = authStorage.getToken('client');
    const clientUser = authStorage.getUser('client');
    if (path === '/login' || path === '/signin') {
      if (clientToken && clientUser && clientUser.role !== 'superadmin') {
        if (typeof window !== 'undefined' && window.history?.replaceState) {
          window.history.replaceState({}, '', '/app');
        }
        return 'app';
      }
      return 'client_login';
    }
    if (path === '/signup' || path === '/register') {
      if (clientToken && clientUser && clientUser.role !== 'superadmin') {
        if (typeof window !== 'undefined' && window.history?.replaceState) {
          window.history.replaceState({}, '', '/app');
        }
        return 'app';
      }
      return 'client_signup';
    }
    if (path === '/setup-password' || path === '/auth/setup-password') {
      return 'setup_password';
    }
    if (path === '/reset-password' || path === '/auth/reset-password') {
      return 'reset_password';
    }
    if (path === '/accept-invite' || path === '/auth/accept-invite') {
      return 'accept_invite';
    }
    if (path === '/tools/spam-checker' || path === '/free-tools/spam-checker') {
      return 'tool_spam_checker';
    }
    if (path === '/tools/icp-calculator' || path === '/free-tools/icp-calculator') {
      return 'tool_icp_calculator';
    }
    if (path === '/tools/dns-tester' || path === '/tools/dns-lookup' || path === '/free-tools/dns-tester' || path === '/free-tools/dns-lookup') {
      return 'tool_dns_tester';
    }
    if (path === '/aisoftwareorganization' || path.startsWith('/aisoftwareorganization')) {
      return 'ai_software_organization';
    }
    if (path === '/app' || path === '/playbooks' || path.startsWith('/app/')) {
      return 'app';
    }
    // Public Marketing & Architecture Pages
    if (path === '/platform' || path.startsWith('/platform')) {
      return 'platform';
    }
    if (path === '/sanjaya' || path === '/agents' || path.startsWith('/sanjaya') || path.startsWith('/agents')) {
      return 'sanjaya_workforce';
    }
    if (path === '/solutions' || path.startsWith('/solutions')) {
      return 'solutions';
    }
    if (path === '/pricing' || path.startsWith('/pricing')) {
      return 'pricing';
    }
    if (path === '/security' || path.startsWith('/security')) {
      return 'security';
    }
    if (path === '/about' || path.startsWith('/about')) {
      return 'about';
    }
    if (path === '/contact' || path.startsWith('/contact')) {
      return 'contact';
    }
    if (path === '/privacy' || path.startsWith('/privacy')) {
      return 'privacy';
    }
    if (path === '/terms' || path.startsWith('/terms')) {
      return 'terms';
    }
    return 'landing';
  };

  const [currentView, setCurrentView] = useState(getViewFromLocation);

  // Centralized Clean URL Navigator
  const navigateTo = (newPath) => {
    if (typeof window !== 'undefined' && window.history?.pushState) {
      if (window.location.pathname !== newPath || window.location.hash) {
        window.history.pushState(null, '', newPath);
      }
    }
    setCurrentView(getViewFromLocation());
  };

  useEffect(() => {
    const handleLocationChange = () => setCurrentView(getViewFromLocation());
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  // Global Currency State (USD $ vs INR ₹) with automatic Indian timezone detection
  const [currency, setCurrencyState] = useState(() => {
    try {
      const saved = localStorage.getItem('vyuhox_currency');
      if (saved === 'INR' || saved === 'USD') return saved;
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      const offset = new Date().getTimezoneOffset();
      if (tz.includes('Calcutta') || tz.includes('Kolkata') || offset === -330) {
        return 'INR';
      }
    } catch (e) {}
    return 'INR';
  });

  const setCurrency = (newCurr) => {
    setCurrencyState(newCurr);
    try {
      localStorage.setItem('vyuhox_currency', newCurr);
    } catch (e) {}
  };

  const [exchangeRate, setExchangeRate] = useState(null);

  useEffect(() => {
    api.getExchangeRate()
      .then((data) => {
        if (data && typeof data.exchangeRate === 'number' && data.exchangeRate > 0) {
          setExchangeRate(data.exchangeRate);
        }
      })
      .catch((err) => {
        console.warn('[App] Failed to load dynamic exchange rate, using fallback:', err);
      });
  }, []);

  // Strict Regional Currency Lock: Client workspaces bind strictly to IN (INR) or GLOBAL (USD)
  useEffect(() => {
    if (authStorage.getPortalFromPath() === 'admin') return;
    if (activeWorkspace) {
      if (activeWorkspace.billingRegion === 'IN' || activeWorkspace.currency === 'INR') {
        setCurrencyState('INR');
      } else if (activeWorkspace.billingRegion === 'GLOBAL' || activeWorkspace.currency === 'USD') {
        setCurrencyState('USD');
      }
    }
  }, [activeWorkspace]);

  // Current Logged-In User Identity scoped strictly to active portal ('admin' vs 'client')
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return authStorage.getUser(activePortal);
    } catch {
      return null;
    }
  });

  // Role / Persona Simulation (superadmin, client_ai, client_tool)
  const [rolePersona, setRolePersona] = useState(() => {
    try {
      const portal = authStorage.getPortalFromPath();
      if (portal === 'admin') return 'superadmin';
      const u = authStorage.getUser('client');
      const w = authStorage.getActiveWorkspace('client');
      if (u) {
        if (u.role === 'superadmin') return 'superadmin';
        const isPaidAi = w?.operatingMode === 'AI_COMPANY' && w?.subscription?.planTier && w?.subscription?.planTier !== 'NONE';
        return isPaidAi ? 'client_ai' : 'client_tool';
      }
    } catch {}
    return 'client_tool';
  });
  const [isAdminInspectionMode, setIsAdminInspectionMode] = useState(false);
  const [adminActivePillar, setAdminActivePillar] = useState('vitals');
  const [pendingTicketsCount, setPendingTicketsCount] = useState(0);

  // Super Admin Pending Support Tickets Counter (only in active /admin portal)
  useEffect(() => {
    const portal = authStorage.getPortalFromPath();
    if (portal === 'admin' && currentView === 'admin_portal' && currentUser?.role === 'superadmin') {
      const fetchPendingTickets = async () => {
        try {
          const res = await api.getSupportTickets({ status: 'OPEN' });
          if (res?.success && Array.isArray(res.tickets)) {
            setPendingTicketsCount(res.tickets.length);
          }
        } catch {}
      };
      fetchPendingTickets();
      const interval = setInterval(fetchPendingTickets, 30000);
      return () => clearInterval(interval);
    }
  }, [currentView, currentUser]);

  const handleSwitchToPlatformHQ = () => {
    const hqWs =
      workspaces.find(
        (w) =>
          w.name?.toLowerCase().includes('platform hq') ||
          w.name?.toLowerCase().includes('vyuhox')
      ) || workspaces[0];
    if (hqWs) {
      setActiveWorkspace(hqWs);
      authStorage.setActiveWsId(hqWs._id, 'admin');
      setOperatingMode(hqWs.operatingMode || 'AI_COMPANY');
      setIsAdminInspectionMode(true);
      setActiveTab('dashboard');
    } else {
      setIsNewWorkspaceModalOpen(true);
    }
  };

  // Modals
  const [isModeModalOpen, setIsModeModalOpen] = useState(false);
  const [isNewLeadModalOpen, setIsNewLeadModalOpen] = useState(false);
  const [isNewWorkspaceModalOpen, setIsNewWorkspaceModalOpen] = useState(false);
  const [isAddFundsModalOpen, setIsAddFundsModalOpen] = useState(false);
  const [isBulkImportModalOpen, setIsBulkImportModalOpen] = useState(false);
  const [isConnectChannelsModalOpen, setIsConnectChannelsModalOpen] = useState(false);
  const [isSanjayaOpen, setIsSanjayaOpen] = useState(false);
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

    // Global Keyboard Shortcut: Cmd+K or Ctrl+K opens Universal Omnibar
  useEffect(() => {
    const handleCmdK = (e) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleCmdK);
    return () => window.removeEventListener('keydown', handleCmdK);
  }, []);

  // Global Keyboard Shortcut: Cmd+J or Ctrl+J opens SANJAYA Voice Commander
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'j' || e.key === 'J')) {
        e.preventDefault();
        setIsSanjayaOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 1. Portal-Isolated Session Verification & Hydration
  const currentPortalScope = currentView === 'admin_portal' || currentView === 'admin_login' ? 'admin' : 'client';

  useEffect(() => {
    let cancelled = false;
    const EXPLICIT_AUTH_CODES = new Set(['TOKEN_EXPIRED', 'TOKEN_INVALID', 'AUTH_REQUIRED']);

    const initPortalSession = async () => {
      const portal = authStorage.getPortalFromPath();
      const token = authStorage.getToken(portal);
      const cachedUser = authStorage.getUser(portal);
      const cachedWs = authStorage.getActiveWorkspace(portal);

      if (!token) {
        if (cancelled) return;
        setIsVerifyingAdmin(false);
        setCurrentUser(null);
        setActiveWorkspace(null);
        setWorkspaces([]);
        if (portal === 'admin') {
          setCurrentView('admin_login');
        }
        return;
      }

      if (portal === 'admin') {
        setIsVerifyingAdmin(true);
      }

      try {
        const meRes = await api.getMe(token, portal);
        if (cancelled) return;

        if (meRes?.success && meRes.user) {
          if (portal === 'admin' && meRes.user.role !== 'superadmin') {
            authStorage.clearSession('admin');
            setCurrentUser(null);
            setActiveWorkspace(null);
            setWorkspaces([]);
            setCurrentView('admin_login');
            return;
          }

          setCurrentUser(meRes.user);
          authStorage.setUser(meRes.user, portal);

          const wsList = meRes.workspaces || [];
          setWorkspaces(wsList);

          const savedWsId = authStorage.getActiveWsId(portal);
          let matchedWs = null;

          if (savedWsId && wsList.length > 0) {
            matchedWs = wsList.find((w) => String(w._id) === String(savedWsId));
          }
          if (!matchedWs) {
            matchedWs = meRes.activeWorkspace;
          }
          if (!matchedWs && wsList.length > 0) {
            matchedWs = wsList.find((w) => String(w._id) === String(meRes.user.workspaceId)) || wsList[0];
          }

          if (matchedWs) {
            setActiveWorkspace(matchedWs);
            authStorage.setActiveWorkspace(matchedWs, portal);
            setOperatingMode(matchedWs.operatingMode || 'TOOL');
          }

          if (portal === 'admin' || meRes.user.role === 'superadmin') {
            setRolePersona('superadmin');
            if (portal === 'admin') {
              setCurrentView('admin_portal');
            }
          } else {
            const isPaidAi =
              matchedWs?.operatingMode === 'AI_COMPANY' &&
              matchedWs?.subscription?.planTier &&
              matchedWs?.subscription?.planTier !== 'NONE';
            setRolePersona(isPaidAi ? 'client_ai' : 'client_tool');
          }
        } else {
          const isExplicitAuthFail =
            meRes?.httpStatus === 401 && EXPLICIT_AUTH_CODES.has(meRes?.code || '');
          const isForbiddenUser = meRes?.httpStatus === 403 && meRes?.code === 'FORBIDDEN';

          if (isExplicitAuthFail || isForbiddenUser) {
            authStorage.clearSession(portal);
            setCurrentUser(null);
            setActiveWorkspace(null);
            setWorkspaces([]);
            if (portal === 'admin') {
              setCurrentView('admin_login');
            }
          } else if (cachedUser) {
            // Preserve valid cached session on transient 5xx / network errors
            setCurrentUser(cachedUser);
            if (cachedWs) setActiveWorkspace(cachedWs);
            if (portal === 'admin' && cachedUser.role === 'superadmin') {
              setRolePersona('superadmin');
              setCurrentView('admin_portal');
            }
          }
        }
      } catch {
        if (!cancelled && cachedUser) {
          setCurrentUser(cachedUser);
          if (cachedWs) setActiveWorkspace(cachedWs);
          if (portal === 'admin' && cachedUser.role === 'superadmin') {
            setRolePersona('superadmin');
            setCurrentView('admin_portal');
          }
        }
      } finally {
        if (!cancelled) {
          setIsVerifyingAdmin(false);
        }
      }
    };

    initPortalSession();
    return () => {
      cancelled = true;
    };
  }, [currentPortalScope]);

  // Graceful Explicit-Auth 401 Session Expiry Listener (Strictly Portal-Scoped)
  useEffect(() => {
    const handleSessionExpired = (event) => {
      const detail = event?.detail || {};
      const expiredPortal = detail.portal || authStorage.getPortalFromPath();
      const activePortalNow = authStorage.getPortalFromPath();
      if (!['TOKEN_EXPIRED', 'TOKEN_INVALID', 'AUTH_REQUIRED'].includes(detail.code || '')) {
        return;
      }

      authStorage.clearSession(expiredPortal);

      if (expiredPortal === activePortalNow) {
        if (socket) {
          socket.removeAllListeners();
          socket.disconnect();
          setSocket(null);
          setSocketConnected(false);
        }
        setCurrentUser(null);
        setActiveWorkspace(null);
        setWorkspaces([]);
        setIsAdminInspectionMode(false);
        setRolePersona(activePortalNow === 'admin' ? 'superadmin' : 'client_tool');
        setSessionNotice(detail.message || 'Your session expired. Please sign in again.');
        navigateTo(activePortalNow === 'admin' ? '/admin' : '/login');
      }
    };

    window.addEventListener('vyuhox:session_expired', handleSessionExpired);
    return () => window.removeEventListener('vyuhox:session_expired', handleSessionExpired);
  }, [socket]);

  
  // Super Admin Global Announcement Listener
  useEffect(() => {
    const fetchGlobalAnnouncement = async () => {
      try {
        const res = await api.get('/api/support/announcement');
        if (res?.data?.success && res.data.announcement) {
          setGlobalAnnouncement(res.data.announcement);
        }
      } catch (e) {}
    };
    fetchGlobalAnnouncement();

    if (socket) {
      socket.on('global:announcement_updated', (data) => {
        if (data?.announcement) {
          setGlobalAnnouncement(data.announcement);
        }
      });
    }
  }, [socket]);

  // 2. Setup Socket.io connection with portal-scoped JWT auth and deterministic cleanup
  useEffect(() => {
    const isAuthenticatedView = currentView === 'app' || currentView === 'admin_portal';
    const portal = currentView === 'admin_portal' ? 'admin' : 'client';
    const token = isAuthenticatedView ? authStorage.getToken(portal) : null;

    if (!token || !currentUser) {
      if (socket) {
        socket.removeAllListeners();
        socket.disconnect();
        setSocket(null);
        setSocketConnected(false);
      }
      return;
    }

    const s = io(getSocketEndpoint(), getSocketOptions(token));
    setSocket(s);

    s.on('connect', () => {
      setSocketConnected(true);
      const wsId = authStorage.getActiveWsId(portal);
      if (wsId) {
        s.emit('joinWorkspace', wsId);
      }
    });

    s.on('disconnect', () => {
      setSocketConnected(false);
    });

    return () => {
      s.removeAllListeners();
      s.disconnect();
      setSocketConnected(false);
    };
  }, [currentUser, currentView]);

  // 3. When activeWorkspace changes or tab switches inside active portal workspace, join room and fetch latest workspace data
  useEffect(() => {
    if (!activeWorkspace) return;
    if (currentView !== 'app' && !(currentView === 'admin_portal' && isAdminInspectionMode)) return;

    if (socket && socket.connected) {
      socket.emit('joinWorkspace', activeWorkspace._id);
    }

    setOperatingMode(activeWorkspace.operatingMode || 'AI_COMPANY');

    refreshWorkspaceData();
  }, [activeWorkspace, socket, activeTab, currentView, isAdminInspectionMode]);

  const refreshWorkspaceData = async () => {
    if (!activeWorkspace) return;
    try {
      const [leadsRes, statsRes, walletRes, pulseRes] = await Promise.all([
        api.getLeads(activeWorkspace._id),
        api.getWorkspaceStats(activeWorkspace._id),
        api.getWallet(activeWorkspace._id),
        api.getWorkspacePulse(activeWorkspace._id).catch(() => ({ success: false })),
      ]);

      if (leadsRes.success) setLeads(leadsRes.leads || []);
      if (statsRes.success) setStats(statsRes.stats);
      if (walletRes.success) setWallet(walletRes.wallet);
      const pulsePayload = pulseRes?.pulse || pulseRes;
      if (pulsePayload?.success && Array.isArray(pulsePayload.stages)) {
        setWorkspacePulse(pulsePayload);
      }
    } catch (err) {
      console.error('Error fetching workspace data:', err);
    }
  };

  const handleThemeChange = async (nextTheme) => {
    const applied = applyTheme(nextTheme);
    setActiveTheme(applied);
    if (activeWorkspace?._id) {
      try {
        await api.updateWorkspacePreferences(activeWorkspace._id, { theme: applied });
      } catch {}
    }
  };

  // 4. Socket Listeners for Real-time Multi-tenant events
  useEffect(() => {
    if (!socket) return;

    const handleLeadCreated = (newLead) => {
      setLeads((prev) => [newLead, ...prev]);
      if (activeWorkspace) api.getWorkspaceStats(activeWorkspace._id).then((r) => r.success && setStats(r.stats));
    };

    const handleLeadStageChanged = ({ leadId, stage }) => {
      setLeads((prev) => prev.map((l) => (l._id === leadId ? { ...l, stage } : l)));
      if (activeWorkspace) api.getWorkspaceStats(activeWorkspace._id).then((r) => r.success && setStats(r.stats));
    };

    const handleLeadDeleted = ({ leadId }) => {
      setLeads((prev) => prev.filter((l) => l._id !== leadId));
      if (activeWorkspace) api.getWorkspaceStats(activeWorkspace._id).then((r) => r.success && setStats(r.stats));
    };

    const handleWalletUpdated = ({ balanceUSD, transaction }) => {
      setWallet((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          balanceUSD,
          transactions: [transaction, ...(prev.transactions || [])],
        };
      });
    };

    const handleOperatingModeUpdated = ({ operatingMode: newMode }) => {
      setOperatingMode(newMode);
    };

    const handleSuperAdminAlert = (alertData) => {
      if (authStorage.getPortalFromPath() === 'admin' && currentUser?.role === 'superadmin') {
        setSessionNotice(
          `Admin Alert: ${alertData?.diagnostic || 'API quota/provider issue detected.'} ${alertData?.instruction || ''}`.trim()
        );
      }
    };

    socket.on('leadCreated', handleLeadCreated);
    socket.on('leadStageChanged', handleLeadStageChanged);
    socket.on('leadDeleted', handleLeadDeleted);
    socket.on('walletUpdated', handleWalletUpdated);
    socket.on('operatingModeUpdated', handleOperatingModeUpdated);
    socket.on('superadmin:alert', handleSuperAdminAlert);

    return () => {
      socket.off('leadCreated', handleLeadCreated);
      socket.off('leadStageChanged', handleLeadStageChanged);
      socket.off('leadDeleted', handleLeadDeleted);
      socket.off('walletUpdated', handleWalletUpdated);
      socket.off('operatingModeUpdated', handleOperatingModeUpdated);
      socket.off('superadmin:alert', handleSuperAdminAlert);
    };
  }, [socket, activeWorkspace, rolePersona, currentUser]);

  // Toggle Operating Mode - Opens ModeSwitchModal
  const handleToggleOperatingMode = () => {
    setIsModeModalOpen(true);
  };

  const handleSwitchOperatingMode = async (targetMode) => {
    if (!activeWorkspace) return;
    try {
      const res = await api.switchOperatingMode({
        workspaceId: activeWorkspace._id,
        targetMode,
        planTier: targetMode === 'AI_COMPANY' ? 'AI_COMPANY_STARTER' : 'TOOL_MODE',
      });
      if (res.success) {
        setOperatingMode(targetMode);
        setActiveWorkspace(res.workspace);
        setWorkspaces((prev) => prev.map((w) => (w._id === res.workspace._id ? res.workspace : w)));
      }
    } catch (err) {
      console.error('Failed to switch operating mode:', err);
    }
  };

  // Add Lead
  const handleCreateLead = async (leadData) => {
    if (!activeWorkspace) return;
    try {
      const res = await api.createLead(activeWorkspace._id, leadData);
      if (res.success) {
        setLeads((prev) => [res.lead, ...prev]);
        const statsRes = await api.getWorkspaceStats(activeWorkspace._id);
        if (statsRes.success) setStats(statsRes.stats);
      }
    } catch (err) {
      console.error('Failed to create lead:', err);
    }
  };

  // Update Lead Stage
  const handleUpdateLeadStage = async (leadId, stage) => {
    if (!activeWorkspace) return;
    try {
      const res = await api.updateLeadStage(activeWorkspace._id, leadId, stage);
      if (res.success) {
        setLeads((prev) => prev.map((l) => (l._id === leadId ? res.lead : l)));
        const statsRes = await api.getWorkspaceStats(activeWorkspace._id);
        if (statsRes.success) setStats(statsRes.stats);
      }
    } catch (err) {
      console.error('Failed to update stage:', err);
    }
  };

  // Delete Lead
  const handleDeleteLead = async (leadId) => {
    if (!activeWorkspace) return;
    try {
      const res = await api.deleteLead(activeWorkspace._id, leadId);
      if (res.success) {
        setLeads((prev) => prev.filter((l) => l._id !== leadId));
        const statsRes = await api.getWorkspaceStats(activeWorkspace._id);
        if (statsRes.success) setStats(statsRes.stats);
      }
    } catch (err) {
      console.error('Failed to delete lead:', err);
    }
  };

  // Bulk Import Leads
  const handleBulkImport = async (newLeads) => {
    if (!activeWorkspace) return;
    try {
      const res = await api.bulkImportLeads(activeWorkspace._id, newLeads);
      if (res.success) {
        setLeads((prev) => [...(res.leads || []), ...prev]);
        const statsRes = await api.getWorkspaceStats(activeWorkspace._id);
        if (statsRes.success) setStats(statsRes.stats);
      }
    } catch (err) {
      console.error('Failed to bulk import:', err);
    }
  };

  // Add Funds (Client creates real recharge order; Superadmin can directly inject)
  const handleAddFunds = async (amountUSD, paymentMethod) => {
    if (!activeWorkspace) return;
    if (rolePersona === 'superadmin') {
      const res = await api.injectWalletCredit({
        workspaceId: activeWorkspace._id,
        amountUSD,
        reason: paymentMethod || 'Super Admin Manual Recharge',
      });
      if (!res?.success) {
        throw new Error(res?.message || 'Unable to credit wallet.');
      }
      const wRes = await api.getWallet(activeWorkspace._id);
      if (wRes?.success && wRes.wallet) setWallet(wRes.wallet);
      return res;
    }

    const res = await api.createRechargeOrder(activeWorkspace._id, amountUSD, currency, paymentMethod);
    if (!res?.success) {
      throw new Error(res?.message || 'Payment gateway order creation failed. Please check Razorpay/Stripe keys.');
    }
    if (res.wallet) setWallet(res.wallet);
    return res;
  };

  // Create Workspace
  const handleCreateWorkspace = async (wsData) => {
    try {
      const res = await api.createWorkspace(wsData);
      if (res.success) {
        setWorkspaces((prev) => [res.workspace, ...prev]);
        setActiveWorkspace(res.workspace);
        setWallet(res.wallet);
      }
    } catch (err) {
      console.error('Failed to create workspace:', err);
    }
  };

  // Update Workspace Details
  const handleUpdateWorkspace = async (updatedFields) => {
    if (!activeWorkspace) return;
    try {
      const res = await api.updateWorkspace(activeWorkspace._id, updatedFields);
      if (res.success) {
        setActiveWorkspace(res.workspace);
        setWorkspaces((prev) => prev.map((w) => (w._id === res.workspace._id ? res.workspace : w)));
      }
    } catch (err) {
      console.error('Failed to update workspace:', err);
    }
  };

  const handleViewLanding = () => {
    navigateTo('/');
  };

  const handleAdminAuthSuccess = (user, workspace, chosenCurr, token = null) => {
    if (chosenCurr) setCurrency(chosenCurr);
    setIsAdminInspectionMode(false);
    setIsVerifyingAdmin(false);
    setSessionNotice(null);
    setRolePersona('superadmin');
    if (!user || user.role !== 'superadmin' || !token) {
      return;
    }
    authStorage.setSession(token, user, workspace, 'admin');
    setCurrentUser(user);
    if (workspace) {
      setActiveWorkspace(workspace);
    }
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      window.history.replaceState({}, '', '/admin');
    }
    setCurrentView('admin_portal');
    api.getMe(token, 'admin').then((meRes) => {
      if (meRes?.success && Array.isArray(meRes.workspaces)) {
        setWorkspaces(meRes.workspaces);
      }
    }).catch(() => {});
  };

  const handleClientAuthSuccess = (user, workspace, chosenCurr, role = 'client_tool', token = null) => {
    if (chosenCurr) setCurrency(chosenCurr);
    setSessionNotice(null);
    if (user?.role === 'superadmin' && token) {
      authStorage.setSession(token, user, workspace, 'admin');
      handleAdminAuthSuccess(user, workspace, chosenCurr, token);
      return;
    }
    setIsAdminInspectionMode(false);
    setRolePersona(role);
    setCurrentUser(user);
    if (token) authStorage.setSession(token, user, workspace, 'client');
    if (workspace) {
      setActiveWorkspace(workspace);
      setWorkspaces([workspace]);
    }
    setOperatingMode(workspace?.operatingMode || 'TOOL');
    setActiveTab('dashboard');
    if (typeof window !== 'undefined' && window.history?.replaceState) {
      window.history.replaceState({}, '', '/app');
    }
    navigateTo('/app');
  };

  const handleSignOut = async (portalOverride = null) => {
    const portalToClear =
      portalOverride === 'admin' || portalOverride === 'client'
        ? portalOverride
        : currentView === 'admin_portal' || authStorage.getPortalFromPath() === 'admin'
        ? 'admin'
        : 'client';
    try {
      await api.logout(portalToClear);
    } catch {
      // Proceed with local cleanup even if network call fails
    }
    authStorage.clearSession(portalToClear);
    if (socket) {
      socket.removeAllListeners();
      socket.disconnect();
      setSocket(null);
      setSocketConnected(false);
    }
    setIsAdminInspectionMode(false);
    setCurrentUser(null);
    setActiveWorkspace(null);
    setWorkspaces([]);
    setRolePersona(portalToClear === 'admin' ? 'superadmin' : 'client_tool');
    navigateTo(portalToClear === 'admin' ? '/admin' : '/login');
  };

  const handleEnterApp = (user, workspace, chosenCurr, role) => {
    if (chosenCurr) setCurrency(chosenCurr);
    if (role) handleChangeRolePersona(role);
    if (workspace) setActiveWorkspace(workspace);
    navigateTo('/app');
  };

  // 1. Dedicated Super Admin Master Login View
  if (currentView === 'admin_login') {
    return (
      <AdminAuthPage
        onAuthSuccess={handleAdminAuthSuccess}
        onBackToLanding={handleViewLanding}
      />
    );
  }

  // 2. Dedicated Client Sign In View
  if (currentView === 'client_login') {
    return (
      <ClientAuthPage
        initialMode="signin"
        defaultCurrency={currency}
        onAuthSuccess={handleClientAuthSuccess}
        onBackToLanding={handleViewLanding}
      />
    );
  }

  // 3. Dedicated Client Registration View
  if (currentView === 'client_signup') {
    return (
      <ClientAuthPage
        initialMode="signup"
        defaultCurrency={currency}
        onAuthSuccess={handleClientAuthSuccess}
        onBackToLanding={handleViewLanding}
      />
    );
  }

  // 3b. Customer Onboarding Password Setup View
  if (currentView === 'setup_password') {
    return (
      <SetupPassword
        onNavigateAuth={(mode) => {
          if (mode === 'signup') {
            navigateTo('/signup');
          } else {
            navigateTo('/login');
          }
        }}
        onBackToLanding={handleViewLanding}
      />
    );
  }

  // 3c. Password Reset View
  if (currentView === 'reset_password') {
    return (
      <ResetPassword
        onNavigateAuth={() => navigateTo('/login')}
        onBackToLanding={handleViewLanding}
      />
    );
  }

  // 3d. Workspace Invitation Acceptance View
  if (currentView === 'accept_invite') {
    return (
      <AcceptInvite
        onAccepted={(user, workspace) => {
          setCurrentUser(user);
          if (workspace) setActiveWorkspace(workspace);
          navigateTo('/app');
        }}
        onNavigateAuth={() => navigateTo('/login')}
        onBackToLanding={handleViewLanding}
      />
    );
  }

  // 4. Public Pages (Unified Executive Design System)
  const isPublicView = [
    'landing',
    'platform',
    'sanjaya_workforce',
    'solutions',
    'pricing',
    'security',
    'about',
    'contact',
    'privacy',
    'terms',
  ].includes(currentView);

  if (isPublicView) {
    let PageComponent = HomePage;
    let initialLegalTab = undefined;

    switch (currentView) {
      case 'platform':
        PageComponent = PlatformPage;
        break;
      case 'sanjaya_workforce':
        PageComponent = SanjayaWorkforcePage;
        break;
      case 'solutions':
        PageComponent = SolutionsPage;
        break;
      case 'pricing':
        PageComponent = PricingPage;
        break;
      case 'security':
        PageComponent = SecurityPage;
        break;
      case 'about':
        PageComponent = AboutPage;
        break;
      case 'contact':
        PageComponent = ContactPage;
        break;
      case 'privacy':
        PageComponent = LegalPage;
        initialLegalTab = 'privacy';
        break;
      case 'terms':
        PageComponent = LegalPage;
        initialLegalTab = 'terms';
        break;
      case 'landing':
      default:
        PageComponent = HomePage;
        break;
    }

    return (
      <PublicLayout
        currency={currency}
        setCurrency={setCurrency}
        exchangeRate={exchangeRate}
        onNavigate={navigateTo}
        onAuthNavigate={(mode) => {
          if (mode === 'signup') navigateTo('/signup');
          else navigateTo('/login');
        }}
        activePath={typeof window !== 'undefined' ? (window.location.pathname || '/') : '/'}
      >
        <PageComponent
          currency={currency}
          setCurrency={setCurrency}
          exchangeRate={exchangeRate}
          onNavigate={navigateTo}
          onAuthNavigate={(mode) => {
            if (mode === 'signup') navigateTo('/signup');
            else navigateTo('/login');
          }}
          initialTab={initialLegalTab}
          onEnterApp={handleEnterApp}
          onSelectPlan={(plan) => {
            if (plan === 'AI_COMPANY') setOperatingMode('AI_COMPANY');
            navigateTo('/signup');
          }}
        />
      </PublicLayout>
    );
  }

  // 5. Free Link Magnet: Cold Email Spam Checker
  if (currentView === 'tool_spam_checker') {
    return (
      <SpamChecker
        onNavigateHome={() => {
          navigateTo('/');
        }}
      />
    );
  }

  // 6. Free Link Magnet: B2B ICP Persona Calculator
  if (currentView === 'tool_icp_calculator') {
    return (
      <IcpCalculator
        onNavigateHome={() => {
          navigateTo('/');
        }}
      />
    );
  }

  // 7. Free Link Magnet: Domain MX, SPF & DMARC Deliverability Tester
  if (currentView === 'tool_dns_tester') {
    return (
      <DnsTester
        onNavigateHome={() => {
          navigateTo('/');
        }}
      />
    );
  }

  // 7b. Autonomous AI Software Organization Master Dashboard (/AISoftwareOrganization)
  if (currentView === 'ai_software_organization') {
    return (
      <AISoftwareOrganization
        activeWorkspace={activeWorkspace}
        currentUser={currentUser}
        onNavigateHome={() => {
          navigateTo('/app');
        }}
      />
    );
  }

  // 8. HARD ROUTE GATE: /admin paths NEVER render ClientAuthPage, Client Sidebar/TopBar, or ClientDashboardView
  const isAdminPath =
    typeof window !== 'undefined' && window.location?.pathname?.toLowerCase().startsWith('/admin');
  const adminTokenPresent = Boolean(authStorage.getToken('admin'));

  const refreshWorkspaces = async () => {
    try {
      const res = await api.getWorkspaces();
      if (res.success && res.workspaces) {
        setWorkspaces(res.workspaces);
      }
    } catch (err) {
      console.error('Failed to refresh workspaces:', err);
    }
  };

  if (isAdminPath || currentView === 'admin_portal') {
    if (isVerifyingAdmin && currentUser?.role !== 'superadmin') {
      return (
        <div
          style={{
            minHeight: '100vh',
            background: 'var(--vy-bg-canvas)',
            color: 'var(--vy-text-primary)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '14px',
            fontFamily: 'var(--font-sans, Inter, system-ui, sans-serif)',
          }}
        >
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              border: '2px solid var(--vy-border-accent)',
              borderTopColor: 'var(--vy-accent-gold)',
              animation: 'spin 0.9s linear infinite',
            }}
          />
          <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--vy-text-secondary)' }}>
            Verifying Super Admin Mission Control...
          </div>
        </div>
      );
    }

    if (!adminTokenPresent || currentUser?.role !== 'superadmin') {
      return (
        <AdminAuthPage
          onAuthSuccess={handleAdminAuthSuccess}
          onBackToLanding={handleViewLanding}
        />
      );
    }

    if (!isAdminInspectionMode) {
      return (
        <div className="app-container vy-admin-shell" data-vy-theme-scope="admin">
          <SuperAdminSidebar
            activePillar={adminActivePillar}
            setActivePillar={setAdminActivePillar}
            onSwitchToPlatformHQ={handleSwitchToPlatformHQ}
            onLogout={() => handleSignOut('admin')}
            currentUser={currentUser}
            pendingTicketsCount={pendingTicketsCount}
          />
          <main className="main-content">
            <SuperAdminTopBar
              currentUser={currentUser}
              activePillar={adminActivePillar}
              workspaces={workspaces}
              onSwitchToPlatformHQ={handleSwitchToPlatformHQ}
              currency={currency}
              onToggleCurrency={(c) => setCurrency(c)}
              exchangeRate={exchangeRate}
              pendingTicketsCount={pendingTicketsCount}
              onLogout={() => handleSignOut('admin')}
              onViewLanding={handleViewLanding}
            />

            {sessionNotice && (
              <div
                style={{
                  background: 'var(--vy-accent-soft)',
                  borderBottom: '1px solid var(--vy-border-accent, var(--vy-border-accent))',
                  color: 'var(--vy-text-primary)',
                  padding: '10px 24px',
                  fontSize: '0.82rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span>{sessionNotice}</span>
                <button
                  type="button"
                  onClick={() => setSessionNotice(null)}
                  style={{
                    background: 'transparent',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-secondary)',
                    borderRadius: '6px',
                    padding: '2px 10px',
                    cursor: 'pointer',
                  }}
                >
                  Dismiss
                </button>
              </div>
            )}

            {globalAnnouncement?.active && globalAnnouncement.message && (
              <div
                style={{
                  position: 'sticky',
                  top: 0,
                  zIndex: 9999,
                  background:
                    globalAnnouncement.severity === 'MAINTENANCE'
                      ? 'linear-gradient(90deg, #DC2626 0%, #991B1B 100%)'
                      : globalAnnouncement.severity === 'WARNING'
                      ? 'linear-gradient(90deg, #D97706 0%, #B45309 100%)'
                      : 'linear-gradient(90deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
                  color: 'var(--vy-text-primary)',
                  padding: '10px 24px',
                  fontSize: '0.82rem',
                  fontWeight: '700',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  boxShadow: '0 4px 15px rgba(0,0,0,0.4)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>{globalAnnouncement.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setGlobalAnnouncement((prev) => (prev ? { ...prev, active: false } : null))}
                  style={{
                    background: 'rgba(0,0,0,0.25)',
                    border: 'none',
                    color: 'var(--vy-text-primary)',
                    borderRadius: '4px',
                    padding: '2px 8px',
                    cursor: 'pointer',
                    fontSize: '0.75rem',
                  }}
                >
                  Dismiss
                </button>
              </div>
            )}

            <SuperAdminDashboard
              workspaces={workspaces}
              currency={currency}
              exchangeRate={exchangeRate}
              activePillar={adminActivePillar}
              onSelectPillar={setAdminActivePillar}
              onInspectWorkspace={(ws) => {
                setActiveWorkspace(ws);
                authStorage.setActiveWorkspace(ws, 'admin');
                setOperatingMode(ws.operatingMode || 'TOOL');
                setIsAdminInspectionMode(true);
                setActiveTab('dashboard');
              }}
              onRefreshWorkspaces={refreshWorkspaces}
            />
          </main>
        </div>
      );
    }
  }

  // 9. Enforce Authentication for Client App Workspace
  if (currentView === 'app' && !authStorage.getToken('client')) {
    return (
      <ClientAuthPage
        initialMode="signin"
        defaultCurrency={currency}
        onAuthSuccess={handleClientAuthSuccess}
        onBackToLanding={handleViewLanding}
      />
    );
  }

  // Handle Role Persona Simulation Switching
  const handleChangeRolePersona = (roleId) => {
    setIsAdminInspectionMode(false);
    setRolePersona(roleId);
    if (roleId === 'client_ai') {
      setOperatingMode('AI_COMPANY');
      setActiveTab('dashboard');
    } else if (roleId === 'client_tool') {
      setOperatingMode('TOOL');
      setActiveTab('dashboard');
    }
  };

  return (
    <div className="app-container" data-active-theme={activeTheme}>
      {/* Responsive Multi-Tenant Navigation Sidebar */}
      <Sidebar
        workspaces={workspaces}
        activeWorkspace={activeWorkspace}
        currentUser={currentUser}
        onSelectWorkspace={(ws) => {
          setActiveWorkspace(ws);
          if (ws?._id) authStorage.setActiveWsId(ws._id, isAdminPath ? 'admin' : 'client');
          setOperatingMode(ws.operatingMode || 'AI_COMPANY');
        }}
        onOpenNewWorkspaceModal={() => setIsNewWorkspaceModalOpen(true)}
        operatingMode={operatingMode}
        onToggleOperatingMode={handleToggleOperatingMode}
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          setMobileSidebarOpen(false);
        }}
        wallet={wallet}
        onOpenAddFundsModal={() => setIsAddFundsModalOpen(true)}
        rolePersona={rolePersona}
        currency={currency}
        exchangeRate={exchangeRate}
        onViewLanding={handleViewLanding}
        onOpenSanjayaVoiceModal={() => setIsSanjayaOpen(true)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Main View Area */}
      <main className="main-content">
        <TopBar
          currentUser={currentUser}
          workspaces={workspaces}
          activeWorkspace={activeWorkspace}
          onSelectWorkspace={async (ws) => {
            if (!ws?._id) return;
            const portal = isAdminPath ? 'admin' : 'client';
            try {
              const res = await api.switchWorkspace(ws._id);
              if (res?.success && res.token && res.workspace) {
                authStorage.setSession({
                  token: res.token,
                  user: currentUser
                    ? { ...currentUser, workspaceId: res.workspace._id, workspaceRole: res.workspaceRole, permissions: res.permissions }
                    : null,
                  workspace: res.workspace,
                  portal,
                });
                setActiveWorkspace(res.workspace);
                setOperatingMode(res.workspace.operatingMode || 'AI_COMPANY');
                return;
              }
            } catch {
              // fallback to local switch if admin inspection
            }
            setActiveWorkspace(ws);
            authStorage.setActiveWsId(ws._id, portal);
            setOperatingMode(ws.operatingMode || 'AI_COMPANY');
          }}
          onOpenNewWorkspaceModal={() => setIsNewWorkspaceModalOpen(true)}
          operatingMode={operatingMode}
          onToggleOperatingMode={handleToggleOperatingMode}
          onOpenNewLeadModal={() => setIsNewLeadModalOpen(true)}
          wallet={wallet}
          onOpenAddFundsModal={() => setIsAddFundsModalOpen(true)}
          socketConnected={socketConnected}
          onViewLanding={handleViewLanding}
          onSignOut={() => handleSignOut(isAdminPath ? 'admin' : 'client')}
          currency={currency}
          exchangeRate={exchangeRate}
          onToggleCurrency={(c) => setCurrency(c)}
          rolePersona={rolePersona}
          onChangeRolePersona={handleChangeRolePersona}
          onNavigateTab={(tab) => {
            setActiveTab(tab);
            setMobileSidebarOpen(false);
          }}
          onOpenSanjayaVoiceModal={() => setIsSanjayaOpen(true)}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          activeTab={activeTab}
          onToggleMobileSidebar={() => setMobileSidebarOpen((prev) => !prev)}
          onThemeChange={handleThemeChange}
        />

        <HubContextBar
          activeTab={activeTab}
          onNavigateTab={(tab) => {
            setActiveTab(tab);
            setMobileSidebarOpen(false);
          }}
          onOpenSanjaya={() => setIsSanjayaOpen(true)}
          pulse={workspacePulse}
        />

        {sessionNotice && (
          <div
            style={{
              background: 'var(--vy-accent-soft)',
              borderBottom: '1px solid var(--vy-border-accent, var(--vy-border-accent))',
              color: 'var(--vy-text-primary)',
              padding: '10px 24px',
              fontSize: '0.82rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>{sessionNotice}</span>
            <button
              type="button"
              onClick={() => setSessionNotice(null)}
              style={{
                background: 'transparent',
                border: '1px solid var(--vy-border-subtle)',
                color: 'var(--vy-text-secondary)',
                borderRadius: '6px',
                padding: '2px 10px',
                cursor: 'pointer',
              }}
            >
              Dismiss
            </button>
          </div>
        )}

        
        {/* Global System Announcement Banner */}
        {globalAnnouncement?.active && globalAnnouncement.message && (
          <div
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 9999,
              background:
                globalAnnouncement.severity === 'MAINTENANCE'
                  ? 'linear-gradient(90deg, #DC2626 0%, #991B1B 100%)'
                  : globalAnnouncement.severity === 'WARNING'
                  ? 'linear-gradient(90deg, #D97706 0%, #B45309 100%)'
                  : 'linear-gradient(90deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
              color: 'var(--vy-text-primary)',
              padding: '10px 24px',
              fontSize: '0.82rem',
              fontWeight: '700',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              boxShadow: '0 4px 15px rgba(0,0,0,0.4)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>📢</span>
              <span>{globalAnnouncement.message}</span>
            </div>
            <button
              onClick={() => setGlobalAnnouncement(prev => prev ? { ...prev, active: false } : null)}
              style={{
                background: 'rgba(0,0,0,0.25)',
                border: 'none',
                color: 'var(--vy-text-primary)',
                borderRadius: '4px',
                padding: '2px 8px',
                cursor: 'pointer',
                fontSize: '0.75rem',
              }}
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Super Admin Inspection Mode Banner */}
        {isAdminInspectionMode && (
          <div style={{
            position: 'sticky',
            top: 0,
            background: 'linear-gradient(90deg, #B45309 0%, #D97706 50%, var(--vy-accent-primary) 100%)',
            color: '#FFFFFF',
            padding: '10px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.8125rem',
            fontWeight: '600',
            boxShadow: '0 4px 20px rgba(217, 119, 6, 0.4)',
            zIndex: 100,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{
                background: 'rgba(0, 0, 0, 0.3)',
                padding: '3px 8px',
                borderRadius: '6px',
                fontSize: '0.725rem',
                fontWeight: '800',
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                border: '1px solid rgba(255, 255, 255, 0.3)',
              }}>
                👁️ Super Admin Preview
              </span>
              <span>
                You are inspecting client workspace: <strong>{activeWorkspace?.name}</strong> ({activeWorkspace?.industry} • {operatingMode === 'AI_COMPANY' ? 'Autonomous AI Company' : 'Self-Serve Tool'}). All client views and tools are active.
              </span>
            </div>
            <button
              onClick={() => {
                setIsAdminInspectionMode(false);
                setActiveTab('dashboard');
              }}
              style={{
                background: 'var(--vy-bg-surface)',
                color: 'var(--vy-accent-hi)',
                border: '1px solid var(--vy-accent-hi)',
                borderRadius: '8px',
                padding: '6px 14px',
                fontWeight: '700',
                fontSize: '0.75rem',
                cursor: 'pointer',
                transition: 'all 0.15s',
              }}
            >
              Exit Preview & Return to Master Control →
            </button>
          </div>
        )}

        {/* Dynamic Route View Switching */}
        {activeTab === 'dashboard' && (
          isAdminInspectionMode ? (
            <ClientDashboardView
              currentUser={currentUser}
              activeWorkspace={activeWorkspace}
              operatingMode={operatingMode}
              stats={stats}
              leads={leads}
              wallet={wallet}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenAddFundsModal={() => setIsAddFundsModalOpen(true)}
              onToggleOperatingMode={handleToggleOperatingMode}
              onUpdateActiveWorkspace={(updatedWs) => {
                setActiveWorkspace(updatedWs);
                authStorage.setActiveWorkspace(updatedWs, 'admin');
                if (updatedWs.operatingMode) {
                  setOperatingMode(updatedWs.operatingMode);
                }
              }}
              onOpenPlanModal={() => setIsModeModalOpen(true)}
              currency={currency}
              exchangeRate={exchangeRate}
              workspacePulse={workspacePulse}
            />
          ) : rolePersona === 'superadmin' ? (
            <SuperAdminDashboard
              workspaces={workspaces}
              currency={currency}
              exchangeRate={exchangeRate}
              onInspectWorkspace={(ws) => {
                setActiveWorkspace(ws);
                setOperatingMode(ws.operatingMode || 'TOOL');
                setIsAdminInspectionMode(true);
                setActiveTab('dashboard');
              }}
              onRefreshWorkspaces={refreshWorkspaces}
            />
          ) : (
            <ClientDashboardView
              currentUser={currentUser}
              activeWorkspace={activeWorkspace}
              operatingMode={operatingMode}
              stats={stats}
              leads={leads}
              wallet={wallet}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenAddFundsModal={() => setIsAddFundsModalOpen(true)}
              onToggleOperatingMode={handleToggleOperatingMode}
              onUpdateActiveWorkspace={(updatedWs) => {
                setActiveWorkspace(updatedWs);
                authStorage.setActiveWorkspace(updatedWs, 'client');
                if (updatedWs.operatingMode) {
                  setOperatingMode(updatedWs.operatingMode);
                }
              }}
              onOpenPlanModal={() => setIsModeModalOpen(true)}
              currency={currency}
              exchangeRate={exchangeRate}
              workspacePulse={workspacePulse}
            />
          )
        )}

        {activeTab === 'admin-plans' && (
          <SuperAdminDashboard
            workspaces={workspaces}
            currency={currency}
            exchangeRate={exchangeRate}
            onInspectWorkspace={(ws) => {
              setActiveWorkspace(ws);
              setOperatingMode(ws.operatingMode || 'TOOL');
              setIsAdminInspectionMode(true);
              setActiveTab('dashboard');
            }}
            onRefreshWorkspaces={refreshWorkspaces}
          />
        )}

        {activeTab === 'leads' && (
          <LeadFinder
            activeWorkspace={activeWorkspace}
            leads={leads}
            wallet={wallet}
            currency={currency}
            exchangeRate={exchangeRate}
            onOpenAddFundsModal={() => setIsAddFundsModalOpen(true)}
            onRefreshLeads={refreshWorkspaceData}
            onOpenNewLeadModal={() => setIsNewLeadModalOpen(true)}
            onOpenBulkImportModal={() => setIsBulkImportModalOpen(true)}
            socket={socket}
            onNavigateTab={setActiveTab}
            onOpenChatWithLead={(conversationId) => {
              setTargetChatConversationId(conversationId);
              setActiveTab('inbox');
            }}
          />
        )}

        {(activeTab === 'playbooks' || activeTab === 'reviews') && (
          <RevenuePlaybooksStudio
            activeWorkspace={activeWorkspace}
            socket={socket}
            currency={currency}
            exchangeRate={exchangeRate}
            initialSubTab={activeTab === 'reviews' ? 'reviews' : 'playbooks'}
          />
        )}

        {activeTab === 'strategy' && (
          <StrategyPlanner
            activeWorkspace={activeWorkspace}
            socket={socket}
            onNavigateTab={setActiveTab}
          />
        )}

        {(activeTab === 'onboarding' || activeTab === 'onboarding-wizard') && (
          <OnboardingWizard
            activeWorkspace={activeWorkspace}
            socket={socket}
            onComplete={(updatedWs) => {
              if (updatedWs) {
                setActiveWorkspace(updatedWs);
                authStorage.setActiveWorkspace(updatedWs, activePortal === 'admin' ? 'admin' : 'client');
                if (updatedWs.operatingMode) {
                  setOperatingMode(updatedWs.operatingMode);
                }
              }
              setActiveTab('dashboard');
            }}
          />
        )}

        {(activeTab === 'settings' || activeTab === 'wallet' || activeTab === 'brand_kit') && (
          <SettingsWalletView
            currentUser={currentUser}
            activeWorkspace={activeWorkspace}
            onUpdateWorkspace={handleUpdateWorkspace}
            wallet={wallet}
            onAddFunds={handleAddFunds}
            onUpdateWalletSettings={async (settings) => {
              if (activeWorkspace) {
                const res = await api.updateWalletSettings(activeWorkspace._id, settings);
                if (res.success) setWallet(res.wallet);
              }
            }}
            currency={currency}
            exchangeRate={exchangeRate}
            onNavigateTab={(tab) => setActiveTab(tab)}
            initialSubTab={activeTab === 'brand_kit' ? 'brand_kit' : 'wallet'}
          />
        )}

        {activeTab === 'inbox' && (
          <OmnichannelInbox
            activeWorkspace={activeWorkspace}
            socket={socket}
            initialConversationId={targetChatConversationId}
            onClearInitialConversation={() => setTargetChatConversationId(null)}
          />
        )}

        {activeTab === 'voice' && (
          <VoiceStudio
            activeWorkspace={activeWorkspace}
            socket={socket}
            user={currentUser}
          />
        )}

        {(activeTab === 'social' || activeTab === 'creative') && (
          <SocialStudio
            activeWorkspace={activeWorkspace}
            socket={socket}
          />
        )}

        {activeTab === 'ads' && (
          <AdsManager
            activeWorkspace={activeWorkspace}
            socket={socket}
            wallet={wallet}
            currency={currency}
            exchangeRate={exchangeRate}
          />
        )}

        {activeTab === 'integrations' && (
          <IntegrationsHub
            activeWorkspace={activeWorkspace}
            socket={socket}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarSettings
            activeWorkspace={activeWorkspace}
            socket={socket}
          />
        )}

        {activeTab === 'compliance' && (
          <ComplianceSettings
            activeWorkspace={activeWorkspace}
            socket={socket}
          />
        )}

        {activeTab === 'seo-aeo' && (
          <SeoAeoStudio
            activeWorkspace={activeWorkspace}
            socket={socket}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'ai-company' && (
          <AICompanyHQ
            activeWorkspace={activeWorkspace}
            socket={socket}
          />
        )}

        {activeTab === 'ai-software-org' && (
          <AISoftwareOrganization
            activeWorkspace={activeWorkspace}
            currentUser={currentUser}
            onNavigateHome={() => setActiveTab('dashboard')}
          />
        )}

        {activeTab === 'agent-store' && (
          <AgentStore
            activeWorkspace={activeWorkspace}
            socket={socket}
            onOpenModeModal={() => setIsModeModalOpen(true)}
          />
        )}

              </main>

      {/* Interactive Modals */}
      <NewLeadModal
        isOpen={isNewLeadModalOpen}
        onClose={() => setIsNewLeadModalOpen(false)}
        onSubmit={handleCreateLead}
      />

      <NewWorkspaceModal
        isOpen={isNewWorkspaceModalOpen}
        onClose={() => setIsNewWorkspaceModalOpen(false)}
        onSubmit={handleCreateWorkspace}
      />

      <AddFundsModal
        isOpen={isAddFundsModalOpen}
        onClose={() => setIsAddFundsModalOpen(false)}
        onSubmit={handleAddFunds}
        currentBalance={wallet?.balanceUSD}
        currency={currency}
        exchangeRate={exchangeRate}
      />

      <BulkImportModal
        isOpen={isBulkImportModalOpen}
        onClose={() => setIsBulkImportModalOpen(false)}
        onImport={handleBulkImport}
      />

      <ModeSwitchModal
        isOpen={isModeModalOpen}
        onClose={() => setIsModeModalOpen(false)}
        currentMode={operatingMode}
        currency={currency}
        exchangeRate={exchangeRate}
        onSwitchMode={handleSwitchOperatingMode}
        onOpenAgentStore={() => {
          setActiveTab('agent-store');
          setIsModeModalOpen(false);
        }}
      />

      {/* SANJAYA (सञ्जय) • Autonomous AI Co-Founder & Voice Commander */}
      <SanjayaVoiceCommander
        isOpen={isSanjayaOpen}
        onClose={() => setIsSanjayaOpen(false)}
        activeWorkspace={activeWorkspace}
        uiContext={uiContext}
        walletBalance={wallet?.balanceUSD ?? 0}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onToggleOperatingMode={handleToggleOperatingMode}
        onOpenAddFundsModal={() => setIsAddFundsModalOpen(true)}
        onRefreshData={refreshWorkspaceData}
        socket={socket}
      />

      {/* Unified Tactical Command Dock (Sanjaya + Support with zero overlap) */}
      <TacticalCommandDock
        isSanjayaOpen={isSanjayaOpen}
        setIsSanjayaOpen={setIsSanjayaOpen}
        isSupportOpen={isSupportOpen}
        setIsSupportOpen={setIsSupportOpen}
        activeWorkspace={activeWorkspace}
        activeTab={activeTab}
        uiContext={uiContext}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onRefreshData={refreshWorkspaceData}
      />

      {/* Controlled Support Desk Modal */}
      <SupportHelpWidget
        activeWorkspace={activeWorkspace}
        wallet={wallet}
        operatingMode={operatingMode}
        isOpen={isSupportOpen}
        onClose={() => setIsSupportOpen(false)}
      />

      {/* Raycast / Linear Style Universal Omnibar Command Palette (Cmd+K) */}
      <UniversalCommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onOpenSanjaya={() => setIsSanjayaOpen(true)}
        onOpenAddFunds={() => setIsAddFundsModalOpen(true)}
        onOpenNewLead={() => setIsNewLeadModalOpen(true)}
        workspaces={workspaces}
        activeWorkspace={activeWorkspace}
        onSelectWorkspace={(ws) => {
          setActiveWorkspace(ws);
          authStorage.setActiveWsId(ws._id, isAdminPath ? 'admin' : 'client');
        }}
        onViewLanding={handleViewLanding}
        onThemeChange={handleThemeChange}
      />

      {appToast?.message && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: '24px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 10050,
            background:
              appToast.type === 'error'
                ? 'rgba(229, 72, 77, 0.96)'
                : appToast.type === 'success'
                ? 'rgba(34, 197, 139, 0.96)'
                : 'var(--vy-bg-glass)',
            color: appToast.type === 'info' ? 'var(--vy-text-primary)' : 'var(--vy-bg-canvas)',
            border: '1px solid var(--vy-border-accent, var(--vy-border-accent))',
            borderRadius: '10px',
            padding: '10px 18px',
            fontSize: '0.84rem',
            fontWeight: '700',
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.6)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <span>{appToast.message}</span>
          <button
            type="button"
            onClick={() => setAppToast(null)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              fontWeight: '800',
              cursor: 'pointer',
            }}
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--vy-bg-canvas)',
            color: 'var(--vy-text-secondary)',
            fontSize: '0.9rem',
            fontWeight: 600,
          }}
        >
          Loading VYUHOX workspace...
        </div>
      }
    >
      <AppContent />
    </Suspense>
  );
}
