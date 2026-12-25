import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  Building2,
  DollarSign,
  ArrowUpRight,
  Shield,
  CheckCircle,
  Clock,
  Sparkles,
  Key,
  Globe,
  Save,
  Cpu,
  Layers,
  Zap,
  Bot,
  Sliders,
  Check,
  Radio,
  Palette,
  Image,
  Upload,
  Plus,
  Trash2,
  Lock,
  UserCheck,
  Users,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import SurfaceCard from '../components/ui/SurfaceCard';
import StatusPill from '../components/ui/StatusPill';
import BusinessProfilePanel from '../components/settings/BusinessProfilePanel';
import TeamManagementPanel from '../components/settings/TeamManagementPanel';
import SubscriptionBillingPanel from '../components/billing/SubscriptionBillingPanel';
import { api } from '../services/api';
import { authStorage } from '../services/authStorage';

export default function SettingsWalletView({
  currentUser,
  activeWorkspace,
  onUpdateWorkspace,
  wallet,
  onAddFunds,
  onUpdateWalletSettings,
  currency = 'INR',
  exchangeRate = null,
  onNavigateTab,
  initialSubTab = 'wallet',
}) {
  const isWorkspaceINR = activeWorkspace?.billingRegion === 'IN' || activeWorkspace?.currency === 'INR';
  const isINR = isWorkspaceINR;
  const currencySymbol = isINR ? '₹' : '$';

  // Sub-Navigation Tabs
  const [activeSubTab, setActiveSubTab] = useState(initialSubTab || 'wallet');

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  // Brand Voice & Proof Library State
  const [brandVoice, setBrandVoice] = useState({
    toneStyle: '',
    doRules: [],
    bannedWords: [],
    proofPoints: [],
    coreOffersAndPricing: [],
    commonObjections: [],
    updatedAt: null,
  });
  const [isLoadingBrandVoice, setIsLoadingBrandVoice] = useState(false);
  const [isSavingBrandVoice, setIsSavingBrandVoice] = useState(false);
  const [brandVoiceSaveMsg, setBrandVoiceSaveMsg] = useState('');
  const [toneStyleInput, setToneStyleInput] = useState('');
  const [doRulesText, setDoRulesText] = useState('');
  const [bannedWordsText, setBannedWordsText] = useState('');
  const [proofPointsText, setProofPointsText] = useState('');
  const [offersText, setOffersText] = useState('');
  const [objectionsText, setObjectionsText] = useState('');

  // Load Brand Voice & Proof on workspace change
  useEffect(() => {
    if (!activeWorkspace?._id) return;
    let isMounted = true;
    const fetchBrandVoice = async () => {
      setIsLoadingBrandVoice(true);
      try {
        const res = await api.getBrandVoiceAndProof(activeWorkspace._id);
        if (isMounted && res && res.success && res.brandVoiceAndProof) {
          const b = res.brandVoiceAndProof;
          setBrandVoice(b);
          setToneStyleInput(b.toneStyle || '');
          setDoRulesText(Array.isArray(b.doRules) ? b.doRules.join('\n') : '');
          setBannedWordsText(Array.isArray(b.bannedWords) ? b.bannedWords.join(', ') : '');
          setProofPointsText(
            Array.isArray(b.proofPoints)
              ? b.proofPoints.map((p) => typeof p === 'object' ? `${p.metric || ''} | ${p.description || ''} | ${p.clientOrContext || ''}` : p).join('\n')
              : ''
          );
          setOffersText(
            Array.isArray(b.coreOffersAndPricing)
              ? b.coreOffersAndPricing.map((o) => typeof o === 'object' ? `${o.name || ''} | ${o.price || ''} | ${o.deliverables || ''}` : o).join('\n')
              : ''
          );
          setObjectionsText(
            Array.isArray(b.commonObjections)
              ? b.commonObjections.map((obj) => typeof obj === 'object' ? `${obj.objection || ''} => ${obj.counterStrategy || ''}` : obj).join('\n')
              : ''
          );
        }
      } catch (err) {
        console.warn('[Brand Voice Load Warn]:', err.message);
      } finally {
        if (isMounted) setIsLoadingBrandVoice(false);
      }
    };
    fetchBrandVoice();
    return () => { isMounted = false; };
  }, [activeWorkspace?._id]);

  const handleSaveBrandVoice = async (e) => {
    e.preventDefault();
    if (!activeWorkspace?._id) return;
    setIsSavingBrandVoice(true);
    setBrandVoiceSaveMsg('');
    try {
      const payload = {
        toneStyle: toneStyleInput.trim() || 'Authoritative yet approachable, concise, high-conviction executive tone.',
        doRules: doRulesText.split('\n').map((s) => s.trim()).filter(Boolean),
        bannedWords: bannedWordsText.split(',').map((s) => s.trim()).filter(Boolean),
        proofPoints: proofPointsText.split('\n').map((line) => {
          const parts = line.split('|').map((s) => s.trim());
          if (parts.length >= 2) {
            return { metric: parts[0], description: parts[1], clientOrContext: parts[2] || '' };
          }
          return { description: line.trim() };
        }).filter((p) => p.description || p.metric),
        coreOffersAndPricing: offersText.split('\n').map((line) => {
          const parts = line.split('|').map((s) => s.trim());
          if (parts.length >= 2) {
            return { name: parts[0], price: parts[1], deliverables: parts[2] || '' };
          }
          return { name: line.trim() };
        }).filter((o) => o.name),
        commonObjections: objectionsText.split('\n').map((line) => {
          const parts = line.split('=>').map((s) => s.trim());
          if (parts.length >= 2) {
            return { objection: parts[0], counterStrategy: parts[1] };
          }
          return { objection: line.trim() };
        }).filter((o) => o.objection),
      };

      const res = await api.updateBrandVoiceAndProof(activeWorkspace._id, payload);
      if (res && res.success) {
        setBrandVoice(res.brandVoiceAndProof);
        setBrandVoiceSaveMsg('Brand Voice & Proof Library synchronized into Universal Business Context!');
        setTimeout(() => setBrandVoiceSaveMsg(''), 4500);
      }
    } catch (err) {
      setBrandVoiceSaveMsg(`Error saving: ${err.message}`);
    } finally {
      setIsSavingBrandVoice(false);
    }
  };

  // Visual Brand Kit State (WP-05.5)
  const [visualBrandKit, setVisualBrandKit] = useState({
    logoUrl: '',
    colors: { primary: 'var(--vy-accent-primary)', secondary: 'var(--vy-accent-hi)', accent: '#10B981', darkNeutral: 'var(--vy-bg-canvas)', lightNeutral: 'var(--vy-text-primary)' },
    typography: { headings: 'Plus Jakarta Sans', body: 'Inter' },
    imageryMood: 'High-contrast minimalist dark executive SaaS with subtle glassmorphic gradients',
    photographyStyle: 'Modern cinematic corporate, candid executive, high-depth-of-field, realistic lighting',
    referenceAssetIds: [],
    doNotShow: ['No low-resolution raster graphics', 'No generic stock watermarks', 'No cartoon caricatures', 'No competitor logos'],
  });
  const [isLoadingBrandKit, setIsLoadingBrandKit] = useState(false);
  const [isSavingBrandKit, setIsSavingBrandKit] = useState(false);
  const [brandKitSaveMsg, setBrandKitSaveMsg] = useState('');
  const [newExclusionText, setNewExclusionText] = useState('');

  // Load Visual Brand Kit on workspace change
  useEffect(() => {
    if (!activeWorkspace?._id) return;
    let isMounted = true;
    const fetchBrandKit = async () => {
      setIsLoadingBrandKit(true);
      try {
        const res = await api.getVisualBrandKit(activeWorkspace._id);
        if (isMounted && res && res.success && res.visualBrandKit) {
          setVisualBrandKit((prev) => ({ ...prev, ...res.visualBrandKit }));
        }
      } catch (err) {
        console.warn('[Visual Brand Kit Load Warn]:', err.message);
      } finally {
        if (isMounted) setIsLoadingBrandKit(false);
      }
    };
    fetchBrandKit();
    return () => { isMounted = false; };
  }, [activeWorkspace?._id]);

  // Operator Account Profile & Password Rotation State
  const portal = authStorage.getPortalFromPath();
  const initialAccountUser = authStorage.getUser(portal) || {};
  const [accountName, setAccountName] = useState(initialAccountUser.name || '');
  const [accountPhone, setAccountPhone] = useState(initialAccountUser.mobileNumber || '');
  const [accountCompany, setAccountCompany] = useState(initialAccountUser.companyName || activeWorkspace?.name || '');
  const [accountSaveMsg, setAccountSaveMsg] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwChangeMsg, setPwChangeMsg] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const handleSaveAccountProfile = async (e) => {
    e.preventDefault();
    setIsSavingProfile(true);
    setAccountSaveMsg('');
    try {
      const res = await api.updateProfile({
        name: accountName,
        mobileNumber: accountPhone,
        companyName: accountCompany,
      });
      if (res?.success && res.user) {
        authStorage.setUser(res.user, portal);
        setAccountSaveMsg('Operator profile updated cleanly.');
      } else {
        setAccountSaveMsg(`Error: ${res?.message || 'Unable to save profile.'}`);
      }
    } catch (err) {
      setAccountSaveMsg(`Error: ${err.message}`);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangeAccountPassword = async (e) => {
    e.preventDefault();
    setPwChangeMsg('');
    if (!newPassword || newPassword.length < 8) {
      setPwChangeMsg('Error: New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwChangeMsg('Error: New password and confirmation do not match.');
      return;
    }
    setIsChangingPassword(true);
    try {
      const res = await api.changePassword({ currentPassword, newPassword });
      if (res?.success) {
        if (res.token) {
          const curUser = authStorage.getUser(portal);
          authStorage.setSession(res.token, curUser, activeWorkspace, portal);
        }
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPwChangeMsg('Password rotated cleanly. Older sessions revoked.');
      } else {
        setPwChangeMsg(`Error: ${res?.message || 'Unable to change password.'}`);
      }
    } catch (err) {
      setPwChangeMsg(`Error: ${err.message}`);
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleSaveBrandKit = async (e) => {
    if (e) e.preventDefault();
    if (!activeWorkspace?._id) return;
    setIsSavingBrandKit(true);
    setBrandKitSaveMsg('');
    try {
      const res = await api.updateVisualBrandKit(activeWorkspace._id, visualBrandKit);
      if (res && res.success) {
        if (res.visualBrandKit) setVisualBrandKit((prev) => ({ ...prev, ...res.visualBrandKit }));
        setBrandKitSaveMsg('Visual Brand Kit synced into Business Brain & Creative Studio!');
        setTimeout(() => setBrandKitSaveMsg(''), 4500);
      }
    } catch (err) {
      setBrandKitSaveMsg(`Error saving: ${err.message}`);
    } finally {
      setIsSavingBrandKit(false);
    }
  };

  // Workspace Identity State
  const [name, setName] = useState(activeWorkspace?.name || '');
  const [industry, setIndustry] = useState(activeWorkspace?.industry || 'B2B');
  const [businessCategory, setBusinessCategory] = useState(activeWorkspace?.businessCategory || '');
  const [businessModelDescription, setBusinessModelDescription] = useState(activeWorkspace?.businessModelDescription || '');
  const [domain, setDomain] = useState(activeWorkspace?.domain || '');
  const formatRawAutonomy = (val) => {
    if (!val) return 'L2';
    const str = String(val).toUpperCase();
    return str.startsWith('L') ? str : `L${str}`;
  };
  const [autonomyLevel, setAutonomyLevel] = useState(formatRawAutonomy(activeWorkspace?.autonomyLevel));
  const [depositAmount, setDepositAmount] = useState(isINR ? '5000' : '100');
  const [isSavingWs, setIsSavingWs] = useState(false);
  const [wsSaveMessage, setWsSaveMessage] = useState('');

  useEffect(() => {
    if (activeWorkspace) {
      setName(activeWorkspace.name || '');
      setIndustry(activeWorkspace.industry || 'B2B');
      setDomain(activeWorkspace.domain || '');
      setBusinessCategory(activeWorkspace.businessCategory || '');
      setBusinessModelDescription(activeWorkspace.businessModelDescription || '');
      setAutonomyLevel(formatRawAutonomy(activeWorkspace.autonomyLevel));
      setGstin(activeWorkspace.gstin || '');
    }
  }, [activeWorkspace]);

  // GSTIN state
  const [gstin, setGstin] = useState(activeWorkspace?.gstin || '');

  // Auto recharge state
  const [autoRecharge, setAutoRecharge] = useState(wallet?.autoRechargeEnabled || false);
  const [rechargeThreshold, setRechargeThreshold] = useState(wallet?.rechargeThreshold || 25);
  const [rechargeAmount, setRechargeAmount] = useState(wallet?.rechargeAmount || 100);

  const handleSaveWorkspace = async (e) => {
    e.preventDefault();
    setIsSavingWs(true);
    await onUpdateWorkspace({
      name,
      industry,
      domain,
      businessCategory,
      businessModelDescription,
      autonomyLevel,
      ...(isINR ? { gstin } : {}),
    });
    setIsSavingWs(false);
    setWsSaveMessage('Workspace identity & autonomy settings updated!');
    setTimeout(() => setWsSaveMessage(''), 3500);
  };

  const [depositError, setDepositError] = useState('');
  const handleDeposit = async () => {
    setDepositError('');
    const val = parseFloat(depositAmount);
    if (!isNaN(val) && val > 0) {
      const usdVal = isINR && exchangeRate ? (val / exchangeRate) : val;
      try {
        await onAddFunds(usdVal, isINR ? 'RAZORPAY' : 'STRIPE');
      } catch (err) {
        setDepositError(err?.message || 'Unable to initiate payment order.');
      }
    }
  };

  const handleSaveAutoRecharge = async () => {
    await onUpdateWalletSettings({
      autoRechargeEnabled: autoRecharge,
      rechargeThreshold: parseFloat(rechargeThreshold),
      rechargeAmount: parseFloat(rechargeAmount),
    });
  };

  const rawBalance = Number(wallet?.balanceUSD ?? 0);
  const formattedBalance = isINR
    ? (exchangeRate ? `₹${Math.round(rawBalance * exchangeRate).toLocaleString('en-IN')}` : '₹--')
    : `$${rawBalance.toFixed(2)}`;

  const integrations = [
    {
      name: 'Maya Voice Closer Telephony',
      category: 'Voice Closer',
      status: activeWorkspace?.dedicatedCallerId ? 'Configured' : 'Standby',
      variant: activeWorkspace?.dedicatedCallerId ? 'success' : 'warning',
      desc: activeWorkspace?.dedicatedCallerId
        ? `Dedicated Caller ID: ${activeWorkspace.dedicatedCallerId}`
        : 'Assign or configure a verified outbound telephony trunk in Settings -> Integrations.',
    },
    {
      name: 'Telecom Carrier Gateway (Twilio / Exotel)',
      category: 'Telecom Carrier',
      status: activeWorkspace?.billingRegion ? `${activeWorkspace.billingRegion} Policy` : 'Standby',
      variant: 'neutral',
      desc: activeWorkspace?.billingRegion === 'IN'
        ? 'TRAI / DLT calling hours enforced for India workspaces'
        : 'TCPA calling hours and A2P compliance enforced',
    },
    {
      name: 'Transactional & Outbound Email',
      category: 'Email Deliverability',
      status: activeWorkspace?.complianceStatus === 'VERIFIED' ? 'Verified' : 'Setup Needed',
      variant: activeWorkspace?.complianceStatus === 'VERIFIED' ? 'success' : 'warning',
      desc: 'Configure SPF, DKIM, and DMARC records in Compliance & Deliverability.',
    },
    {
      name: 'Meta Ads Manager API',
      category: 'Paid Acquisition',
      status: 'Connect in Integrations',
      variant: 'neutral',
      desc: 'Link your Meta Ad Account before launching autonomous ad campaigns.',
    },
    {
      name: 'Google Ads API',
      category: 'Search & PMax',
      status: 'Connect in Integrations',
      variant: 'neutral',
      desc: 'Link your Google Ads Customer ID before syncing Performance Max.',
    },
  ];

  return (
    <div style={{ padding: '24px 32px', display: 'flex', flexDirection: 'column', gap: '24px', maxWidth: '1440px', margin: '0 auto', width: '100%' }}>
      {/* Page Header */}
      <PageHeader
        title="Settings & Autonomous Wallet"
        badge={
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: '700',
              padding: '2px 8px',
              borderRadius: '9999px',
              background: 'var(--vy-accent-soft)',
              color: 'var(--vy-accent-hi)',
              border: '1px solid var(--vy-border-accent)',
            }}
          >
            Zero-Key Architecture
          </span>
        }
        description="Manage workspace profile, multi-channel carrier integrations, autonomy levels, and pre-paid compute billing."
      />

      {/* Sub-Navigation Tabs */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          borderBottom: '1px solid var(--vy-border-subtle)',
          paddingBottom: '12px',
        }}
      >
        {[
          { id: 'wallet', label: 'Growth Wallet & Ledger', icon: CreditCard },
          { id: 'subscription', label: 'Subscription & Invoices', icon: DollarSign },
          { id: 'integrations', label: 'Channel Integrations', icon: Key },
          { id: 'workspace', label: 'Workspace & Autonomy', icon: Building2 },
          { id: 'business_profile', label: 'Business Profile', icon: Sparkles },
          { id: 'team', label: 'Team & Roles', icon: Users },
          { id: 'strategy', label: 'Strategy & Onboarding', icon: Globe },
          { id: 'brand_voice', label: 'Brand Voice & Proof Library', icon: Sparkles },
          { id: 'brand_kit', label: 'Visual Brand Kit', icon: Palette },
          { id: 'account', label: 'Account & Security', icon: Lock },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 16px',
                borderRadius: '8px',
                border: isActive ? '1px solid var(--vy-border-accent)' : '1px solid transparent',
                background: isActive ? 'var(--vy-accent-soft)' : 'transparent',
                color: isActive ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                fontSize: '0.8125rem',
                fontWeight: isActive ? '700' : '500',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                if (!isActive) {
                  e.currentTarget.style.background = 'var(--vy-bg-subtle)';
                  e.currentTarget.style.color = '#FFFFFF';
                }
              }}
              onMouseLeave={(e) => {
                if (!isActive) {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = 'var(--vy-text-secondary)';
                }
              }}
            >
              <Icon size={16} style={{ color: isActive ? 'var(--vy-accent-hi)' : 'var(--vy-text-tertiary)' }} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: GROWTH WALLET & LEDGER */}
      {activeSubTab === 'wallet' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: '24px' }}>
          {/* Left Column: Wallet Deposit Card */}
          <SurfaceCard padding="24px" variant="base" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '8px',
                    background: 'rgba(16, 185, 129, 0.12)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#10B981',
                  }}
                >
                  <CreditCard size={18} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                    Prepaid Autonomous Wallet
                  </h3>
                  <span style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)' }}>
                    Zero Overdraft Risk • Escrow Safeguarded
                  </span>
                </div>
              </div>
              <StatusPill status="Secured" variant="success" pulse />
            </div>

            {/* Current Balance Display */}
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, var(--vy-accent-soft) 100%)',
                border: '1px solid rgba(16, 185, 129, 0.28)',
                borderRadius: '12px',
                padding: '20px',
              }}
            >
              <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.04em' }}>
                Available Autonomous Compute Reserve
              </div>
              <div
                className="tabular-nums"
                style={{
                  fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)',
                  fontSize: '2.4rem',
                  fontWeight: '800',
                  color: 'var(--vy-text-primary)',
                  margin: '6px 0',
                  letterSpacing: '-0.02em',
                }}
              >
                {formattedBalance}{' '}
                <span style={{ fontSize: '0.9rem', color: '#10B981', fontWeight: '700' }}>
                  {isINR ? 'INR (₹)' : 'USD ($)'}
                </span>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                {isINR && (
                  <span style={{ color: 'var(--vy-accent-hi)', fontWeight: '600', marginRight: '6px' }}>
                    (~${rawBalance.toFixed(2)} USD reserve) •
                  </span>
                )}
                Powers real-time voice calls, AI leads enrichment, and WhatsApp dispatches.
              </div>
            </div>

            {/* Quick Deposit Chips */}
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', display: 'block', marginBottom: '8px', fontWeight: '600' }}>
                Select Recharge Amount
              </label>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                {(isINR ? ['2000', '5000', '10000', '25000'] : ['50', '100', '250', '500']).map((amt) => {
                  const isSelected = depositAmount === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setDepositAmount(amt)}
                      style={{
                        flex: 1,
                        padding: '8px 0',
                        borderRadius: '8px',
                        border: isSelected ? '1px solid #10B981' : '1px solid var(--vy-border-subtle)',
                        background: isSelected ? 'rgba(16, 185, 129, 0.15)' : 'var(--vy-bg-subtle)',
                        color: isSelected ? '#34D399' : 'var(--vy-text-primary)',
                        fontSize: '0.8125rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                        fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {isINR ? `₹${parseInt(amt).toLocaleString('en-IN')}` : `$${amt}`}
                    </button>
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="number"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  placeholder={isINR ? 'Amount in INR (₹)' : 'Amount in USD ($)'}
                  className="input-glass"
                  style={{
                    flex: 1,
                    height: '38px',
                    padding: '0 12px',
                    background: 'var(--vy-bg-subtle)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '8px',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.85rem',
                  }}
                />
                <button
                  onClick={handleDeposit}
                  className="btn-primary"
                  style={{
                    whiteSpace: 'nowrap',
                    padding: '0 18px',
                    height: '38px',
                    borderRadius: '8px',
                    background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
                    color: '#FFFFFF',
                    border: 'none',
                    fontWeight: '700',
                    fontSize: '0.8125rem',
                    cursor: 'pointer',
                  }}
                >
                  {isINR ? '+ Add Funds via Razorpay' : '+ Add Funds via Stripe'}
                </button>
              </div>
              {depositError && (
                <div style={{ marginTop: '8px', fontSize: '0.75rem', color: '#FCA5A5' }}>
                  {depositError}
                </div>
              )}
            </div>

            {/* Wholesale Rates */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: '8px',
                background: 'var(--vy-bg-subtle)',
                padding: '12px',
                borderRadius: '8px',
                border: '1px solid var(--vy-border-subtle)',
                fontSize: '0.72rem',
              }}
            >
              <div style={{ textAlign: 'center' }}>
                <div style={{ color: 'var(--vy-text-tertiary)', fontWeight: '600' }}>AI VOICE</div>
                <div className="tabular-nums" style={{ color: '#10B981', fontWeight: '800', fontFamily: 'var(--font-mono, monospace)' }}>
                  {isINR && exchangeRate ? `₹${(0.012 * exchangeRate).toFixed(2)}/min` : '$0.012/min'}
                </div>
              </div>
              <div style={{ textAlign: 'center', borderLeft: '1px solid var(--vy-border-subtle)' }}>
                <div style={{ color: 'var(--vy-text-tertiary)', fontWeight: '600' }}>WHATSAPP</div>
                <div className="tabular-nums" style={{ color: 'var(--vy-accent-hi)', fontWeight: '800', fontFamily: 'var(--font-mono, monospace)' }}>
                  {isINR && exchangeRate ? `₹${(0.005 * exchangeRate).toFixed(2)}/msg` : '$0.005/msg'}
                </div>
              </div>
              <div style={{ textAlign: 'center', borderLeft: '1px solid var(--vy-border-subtle)' }}>
                <div style={{ color: 'var(--vy-text-tertiary)', fontWeight: '600' }}>SCRAPER</div>
                <div className="tabular-nums" style={{ color: '#F59E0B', fontWeight: '800', fontFamily: 'var(--font-mono, monospace)' }}>
                  {isINR && exchangeRate ? `₹${(0.02 * exchangeRate).toFixed(2)}/lead` : '$0.020/lead'}
                </div>
              </div>
              <div style={{ textAlign: 'center', borderLeft: '1px solid var(--vy-border-subtle)' }}>
                <div style={{ color: 'var(--vy-text-tertiary)', fontWeight: '600' }}>EMAIL MX</div>
                <div className="tabular-nums" style={{ color: 'var(--vy-accent-hi)', fontWeight: '800', fontFamily: 'var(--font-mono, monospace)' }}>
                  {isINR && exchangeRate ? `₹${(0.0008 * exchangeRate).toFixed(2)}/msg` : '$0.0008/msg'}
                </div>
              </div>
            </div>

            {/* Auto-Recharge Guardrail */}
            <div
              style={{
                padding: '14px',
                borderRadius: '8px',
                background: 'var(--vy-bg-subtle)',
                border: '1px solid var(--vy-border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontSize: '0.8125rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                    Auto-Recharge Guardrail
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)' }}>
                    Prevents voice calls and scraper pipelines from pausing mid-execution
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={autoRecharge}
                  onChange={(e) => setAutoRecharge(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: '#10B981', cursor: 'pointer' }}
                />
              </div>

              {autoRecharge && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>When below:</span>
                  <input
                    type="number"
                    value={rechargeThreshold}
                    onChange={(e) => setRechargeThreshold(e.target.value)}
                    className="input-glass"
                    style={{ width: '70px', padding: '4px 8px', fontSize: '0.75rem', borderRadius: '4px', border: '1px solid var(--vy-border-subtle)', color: 'var(--vy-text-primary)', background: 'rgba(0,0,0,0.3)' }}
                  />
                  <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>Deposit:</span>
                  <input
                    type="number"
                    value={rechargeAmount}
                    onChange={(e) => setRechargeAmount(e.target.value)}
                    className="input-glass"
                    style={{ width: '70px', padding: '4px 8px', fontSize: '0.75rem', borderRadius: '4px', border: '1px solid var(--vy-border-subtle)', color: 'var(--vy-text-primary)', background: 'rgba(0,0,0,0.3)' }}
                  />
                  <button
                    type="button"
                    onClick={handleSaveAutoRecharge}
                    style={{
                      padding: '5px 12px',
                      fontSize: '0.75rem',
                      borderRadius: '6px',
                      background: 'rgba(16, 185, 129, 0.2)',
                      border: '1px solid rgba(16, 185, 129, 0.35)',
                      color: '#34D399',
                      cursor: 'pointer',
                      fontWeight: '600',
                    }}
                  >
                    Save
                  </button>
                </div>
              )}
            </div>
          </SurfaceCard>

          {/* Right Column: Transaction History Ledger */}
          <SurfaceCard padding="24px" variant="base" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={18} color='var(--vy-accent-hi)' />
                <h3 style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                  Wallet Transaction Ledger
                </h3>
              </div>
              <span
                className="tabular-nums"
                style={{ fontSize: '0.75rem', color: 'var(--vy-text-tertiary)', fontFamily: 'var(--font-mono, monospace)' }}
              >
                {wallet?.transactions?.length || 0} Events Logged
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '420px', overflowY: 'auto' }}>
              {!wallet?.transactions || wallet.transactions.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--vy-text-tertiary)', fontSize: '0.8125rem' }}>
                  No transactions recorded yet.
                </div>
              ) : (
                wallet.transactions.map((tx, idx) => (
                  <div
                    key={tx.id || idx}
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
                      <span
                        style={{
                          fontSize: '0.65rem',
                          fontWeight: '700',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: tx.type === 'CREDIT' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                          color: tx.type === 'CREDIT' ? '#34D399' : '#FBBF24',
                          border: `1px solid ${tx.type === 'CREDIT' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
                        }}
                      >
                        {tx.type}
                      </span>
                      <div>
                        <div style={{ fontSize: '0.8125rem', color: 'var(--vy-text-primary)', fontWeight: '500' }}>
                          {tx.description}
                        </div>
                        <div style={{ fontSize: '0.6875rem', color: 'var(--vy-text-tertiary)' }}>
                          {new Date(tx.timestamp).toLocaleString()} • {tx.referenceId || 'N/A'}
                        </div>
                      </div>
                    </div>

                    <div
                      className="tabular-nums"
                      style={{
                        fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)',
                        fontSize: '0.875rem',
                        fontWeight: '700',
                        color: tx.type === 'DEBIT' ? '#F87171' : '#34D399',
                      }}
                    >
                      {tx.type === 'DEBIT' ? '-' : '+'}
                      {isINR
                        ? (exchangeRate ? `₹${Math.round((tx.amountUSD || 0) * exchangeRate).toLocaleString('en-IN')}` : '₹--')
                        : `$${(tx.amountUSD || 0).toFixed(2)}`}
                    </div>
                  </div>
                ))
              )}
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* SUB-TAB 2: CHANNEL INTEGRATIONS */}
      {activeSubTab === 'integrations' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Read-Only VYUHOX Managed AI Engine Card */}
          <SurfaceCard padding="24px" variant="highlight">
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '10px',
                    background: 'var(--vy-cta-gradient)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--vy-text-primary)',
                    boxShadow: '0 0 20px var(--vy-border-accent)',
                    flexShrink: 0,
                  }}
                >
                  <Cpu size={22} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h3 style={{ fontSize: '1.125rem', fontWeight: '800', color: 'var(--vy-text-primary)', margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                      VYUHOX Zero-Key AI Gateway
                    </h3>
                    <StatusPill status="Zero-Key Enterprise Gateway" variant="gold" />
                  </div>
                  <p style={{ fontSize: '0.8125rem', color: 'var(--vy-text-secondary)', margin: '4px 0 0 0', maxWidth: '780px', lineHeight: 1.5 }}>
                    Workspaces inherit multi-provider LLM routing managed securely in Super Admin Vaults with AES-256-GCM encryption. <strong>Zero client API keys required.</strong>
                  </p>
                </div>
              </div>
            </div>

            {/* Platform LLM Engines */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
                marginTop: '18px',
                paddingTop: '16px',
                borderTop: '1px solid var(--vy-border-subtle)',
              }}
            >
              <span style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)', fontWeight: '700', textTransform: 'uppercase' }}>
                Supported LLM Failover Chain:
              </span>
              {[
                { name: 'Google Gemini', role: 'Primary Reasoning' },
                { name: 'OpenAI GPT', role: 'Structured Fallback' },
                { name: 'Anthropic Claude', role: 'Deep Strategy' },
                { name: 'fal.ai Media Engines', role: 'Visual & Video' },
              ].map((p) => (
                <span
                  key={p.name}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontSize: '0.72rem',
                    color: 'var(--vy-text-primary)',
                    background: 'var(--vy-bg-subtle)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '6px',
                    padding: '3px 8px',
                  }}
                >
                  <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: 'var(--vy-accent-gold)' }} />
                  <strong>{p.name}</strong>
                  <span style={{ color: 'var(--vy-text-tertiary)', fontSize: '0.65rem' }}>({p.role})</span>
                </span>
              ))}
            </div>
          </SurfaceCard>

          {/* Carrier & Ad Channel Gateways */}
          <SurfaceCard padding="24px" variant="base">
            <h3 style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: '0 0 16px 0', fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
              Carrier &amp; Media Channel Gateways
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {integrations.map((svc) => (
                <div
                  key={svc.name}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    background: 'var(--vy-bg-subtle)',
                    border: '1px solid var(--vy-border-subtle)',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--vy-text-primary)' }}>{svc.name}</span>
                      <span
                        style={{
                          fontSize: '0.65rem',
                          fontWeight: '700',
                          padding: '1px 6px',
                          borderRadius: '4px',
                          background: 'var(--vy-bg-subtle)',
                          color: 'var(--vy-text-secondary)',
                        }}
                      >
                        {svc.category}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)', marginTop: '2px' }}>{svc.desc}</div>
                  </div>
                  <StatusPill status={svc.status} variant={svc.variant} />
                </div>
              ))}
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* SUB-TAB 3: WORKSPACE & AUTONOMY */}
      {activeSubTab === 'workspace' && (
        <SurfaceCard padding="28px" variant="base" style={{ maxWidth: '800px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
            <Building2 size={20} color='var(--vy-accent-hi)' />
            <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
              Workspace Identity &amp; Autonomy Controls
            </h3>
          </div>

          <form onSubmit={handleSaveWorkspace} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div>
              <label style={{ fontSize: '0.7875rem', color: 'var(--vy-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: '600' }}>
                Business / Organization Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-glass"
                required
                style={{ width: '100%', height: '40px', padding: '0 12px', background: 'var(--vy-bg-subtle)', border: '1px solid var(--vy-border-subtle)', borderRadius: '8px', color: 'var(--vy-text-primary)' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label style={{ fontSize: '0.7875rem', color: 'var(--vy-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: '600' }}>
                  Industry Sector
                </label>
                <select
                  value={['B2B', 'Cybersecurity', 'Crypto', 'Fintech', 'Health', 'EdTech', 'Ecommerce', 'D2C', 'Local'].includes(industry) ? industry : 'Custom'}
                  onChange={(e) => {
                    if (e.target.value !== 'Custom') {
                      setIndustry(e.target.value);
                    }
                  }}
                  className="input-glass"
                  style={{ width: '100%', height: '40px', padding: '0 10px', background: 'var(--vy-bg-surface)', border: '1px solid var(--vy-border-subtle)', borderRadius: '8px', color: 'var(--vy-text-primary)', cursor: 'pointer' }}
                >
                  <option value="B2B">B2B SaaS / Services</option>
                  <option value="Cybersecurity">Cybersecurity &amp; PQC</option>
                  <option value="Crypto">Crypto &amp; Web3</option>
                  <option value="Fintech">Fintech &amp; Capital Markets</option>
                  <option value="Health">Healthcare &amp; Biotech</option>
                  <option value="EdTech">EdTech &amp; Education</option>
                  <option value="Ecommerce">Ecommerce &amp; Retail</option>
                  <option value="D2C">D2C Brand</option>
                  <option value="Local">Local &amp; Professional Services</option>
                  <option value="Custom">Custom / Other Industry</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.7875rem', color: 'var(--vy-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: '600' }}>
                  Autonomy Level
                </label>
                <select
                  value={autonomyLevel}
                  onChange={(e) => setAutonomyLevel(e.target.value)}
                  className="input-glass"
                  style={{ width: '100%', height: '40px', padding: '0 10px', background: 'var(--vy-bg-surface)', border: '1px solid var(--vy-border-subtle)', borderRadius: '8px', color: 'var(--vy-text-primary)', cursor: 'pointer' }}
                >
                  <option value="L1">L1 — Manual (Human Approval for every call &amp; message)</option>
                  <option value="L2">L2 — Semi-Autonomous (Drafts created, human one-click confirm)</option>
                  <option value="L3">L3 — Conditional (Safe speed-to-lead auto-dial, review edge cases)</option>
                  <option value="L4">L4 — Autonomous AI Company (Full auto-dial &amp; social optimization)</option>
                  <option value="L5">L5 — Self-Upgrading Co-Founder (Continuous strategy evolution)</option>
                </select>
              </div>
            </div>

            <div>
              <label style={{ fontSize: '0.7875rem', color: 'var(--vy-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: '600' }}>
                Custom Business Category &amp; Niche
              </label>
              <input
                type="text"
                value={businessCategory}
                onChange={(e) => setBusinessCategory(e.target.value)}
                placeholder="e.g. Post-Quantum Cryptography & Enterprise Risk Readiness"
                className="input-glass"
                style={{ width: '100%', height: '40px', padding: '0 12px', background: 'var(--vy-bg-subtle)', border: '1px solid var(--vy-border-subtle)', borderRadius: '8px', color: 'var(--vy-text-primary)' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.7875rem', color: 'var(--vy-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: '600' }}>
                Business Model &amp; Offering Description
              </label>
              <textarea
                value={businessModelDescription}
                onChange={(e) => setBusinessModelDescription(e.target.value)}
                placeholder="Explain how your business operates, revenue models, target buyers, and primary value propositions..."
                className="input-glass"
                rows={3}
                style={{ width: '100%', padding: '10px 12px', background: 'var(--vy-bg-subtle)', border: '1px solid var(--vy-border-subtle)', borderRadius: '8px', color: 'var(--vy-text-primary)', resize: 'vertical', minHeight: '80px', lineHeight: 1.5, fontFamily: 'inherit' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.7875rem', color: 'var(--vy-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: '600' }}>
                Company Website Domain
              </label>
              <input
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="e.g. quantumshield.io"
                className="input-glass"
                style={{ width: '100%', height: '40px', padding: '0 12px', background: 'var(--vy-bg-subtle)', border: '1px solid var(--vy-border-subtle)', borderRadius: '8px', color: 'var(--vy-text-primary)' }}
              />
            </div>

            {/* Strict Regional Billing & Tax Jurisdiction (Immutable) */}
            <div
              style={{
                background: 'var(--vy-accent-soft)',
                border: '1px solid var(--vy-accent-soft)',
                borderRadius: '8px',
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.8125rem', fontWeight: '700', color: 'var(--vy-accent-primary)' }}>
                  Regional Jurisdiction &amp; Payment Gateway (Locked)
                </span>
                <span
                  style={{
                    fontSize: '0.625rem',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    background: 'var(--vy-accent-soft)',
                    color: 'var(--vy-accent-hi)',
                    fontWeight: '700',
                  }}
                >
                  {isINR ? 'INDIA (IN) • RAZORPAY' : 'GLOBAL • STRIPE'}
                </span>
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', lineHeight: 1.4 }}>
                Regional currency is locked to <strong>{isINR ? 'INR (₹)' : 'USD ($)'}</strong>. To request a cross-border jurisdictional migration, contact Super Admin support.
              </div>

              {/* GSTIN Field for India */}
              {isINR && (
                <div style={{ marginTop: '6px' }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--vy-text-primary)', display: 'block', marginBottom: '4px', fontWeight: '600' }}>
                    GSTIN (Goods and Services Tax ID)
                  </label>
                  <input
                    type="text"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    placeholder="e.g. 29ABCDE1234F1Z5"
                    maxLength={15}
                    className="input-glass"
                    style={{
                      width: '100%',
                      height: '38px',
                      padding: '0 12px',
                      background: 'var(--vy-bg-subtle)',
                      border: '1px solid var(--vy-border-accent)',
                      borderRadius: '6px',
                      color: 'var(--vy-text-primary)',
                      fontFamily: 'var(--font-mono, monospace)',
                      textTransform: 'uppercase',
                    }}
                  />
                  <div style={{ fontSize: '0.65rem', color: 'var(--vy-text-secondary)', marginTop: '3px' }}>
                    Used for generating compliant B2B tax invoices with 18% GST breakdown.
                  </div>
                </div>
              )}
            </div>

            {wsSaveMessage && (
              <div style={{ fontSize: '0.7875rem', color: '#10B981', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle size={15} />
                <span>{wsSaveMessage}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSavingWs}
              className="btn-primary"
              style={{
                alignSelf: 'flex-start',
                padding: '10px 22px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
                color: '#FFFFFF',
                border: 'none',
                fontWeight: '700',
                fontSize: '0.8125rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginTop: '6px',
              }}
            >
              <Save size={15} />
              <span>{isSavingWs ? 'Saving Changes...' : 'Save Workspace Changes'}</span>
            </button>
          </form>
        </SurfaceCard>
      )}

      {/* SUB-TAB 3.5: STRATEGY & ONBOARDING (WP-08B) */}
      {activeSubTab === 'strategy' && (
        <SurfaceCard padding="28px" variant="base" style={{ maxWidth: '860px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  background: 'var(--vy-accent-soft)',
                  border: '1px solid var(--vy-border-accent)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Globe size={20} color='var(--vy-accent-hi)' />
              </div>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                  Strategy &amp; Deep Onboarding Engine
                </h3>
                <p style={{ fontSize: '0.8125rem', color: 'var(--vy-text-secondary)', margin: '2px 0 0' }}>
                  Calibrated Business Brain, 1:1 Workspace Lock &amp; Sovereign Growth Intelligence
                </p>
              </div>
            </div>
            <StatusPill
              variant={activeWorkspace?.onboardingStatus === 'COMPLETED' ? 'success' : 'warning'}
              label={activeWorkspace?.onboardingStatus === 'COMPLETED' ? 'Brain Calibrated' : 'Calibration Ready'}
            />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '14px',
              marginBottom: '24px',
            }}
          >
            <div
              style={{
                padding: '14px 16px',
                borderRadius: '10px',
                background: 'rgba(12, 12, 15, 0.7)',
                border: '1px solid var(--vy-border-subtle)',
              }}
            >
              <div style={{ fontSize: '0.6875rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.04em' }}>
                Business Identity
              </div>
              <div style={{ fontSize: '0.9375rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginTop: '4px' }}>
                {activeWorkspace?.name || 'Your Enterprise'}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--vy-accent-primary)', marginTop: '2px' }}>
                Industry: {activeWorkspace?.industry || 'Technology & Professional Services'}
              </div>
            </div>

            <div
              style={{
                padding: '14px 16px',
                borderRadius: '10px',
                background: 'rgba(12, 12, 15, 0.7)',
                border: '1px solid var(--vy-border-subtle)',
              }}
            >
              <div style={{ fontSize: '0.6875rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.04em' }}>
                Regional Currency Lock
              </div>
              <div style={{ fontSize: '0.9375rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginTop: '4px' }}>
                {isWorkspaceINR ? 'India Regional (INR ₹ • Razorpay + GST)' : 'Global Regional (USD $ • Stripe)'}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#22C58B', marginTop: '2px' }}>
                1:1 Sovereign Tenant Lock Active
              </div>
            </div>
          </div>

          <div
            style={{
              padding: '18px 20px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, var(--vy-accent-soft) 0%, var(--vy-bg-glass) 100%)',
              border: '1px solid var(--vy-border-accent)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Sparkles size={16} color='var(--vy-accent-hi)' />
              <span style={{ fontSize: '0.875rem', fontWeight: '700', color: 'var(--vy-accent-hi)' }}>
                6-Stage Deep Calibration: Web Crawler, PDF Brochure &amp; Voice Interview
              </span>
            </div>
            <p style={{ fontSize: '0.8125rem', color: 'var(--vy-text-primary)', margin: 0, lineHeight: 1.55 }}>
              Launch the deep onboarding wizard to ingest your company website, analyze product brochures, or hold an interactive spoken interview with Alexander Vance. Updates your single workspace in-place without data loss.
            </p>
            <div style={{ paddingTop: '6px' }}>
              <button
                type="button"
                onClick={() => {
                  if (onNavigateTab) {
                    onNavigateTab('onboarding');
                  } else {
                    window.location.hash = '#onboarding';
                  }
                }}
                style={{
                  background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
                  color: 'var(--vy-on-accent)',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '10px 22px',
                  fontWeight: '700',
                  fontSize: '0.8125rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px var(--vy-border-accent)',
                  transition: 'all 0.15s ease',
                }}
              >
                <Sparkles size={14} />
                <span>Run 6-Stage Deep Onboarding / Brochure / Voice Interview</span>
              </button>
            </div>
          </div>
        </SurfaceCard>
      )}

      {/* SUB-TAB 4: BRAND VOICE & PROOF LIBRARY */}
      {activeSubTab === 'brand_voice' && (
        <SurfaceCard padding="28px" variant="base" style={{ maxWidth: '960px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '8px',
                  background: 'rgba(245, 158, 11, 0.12)',
                  border: '1px solid rgba(245, 158, 11, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Sparkles size={18} color="#F59E0B" />
              </div>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                  Brand Voice &amp; Proof Library
                </h3>
                <p style={{ margin: '2px 0 0 0', fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                  Enterprise tone, banned clichés, verified metrics, and objection playbooks enforced across 100% of AI outputs.
                </p>
              </div>
            </div>
            <StatusPill
              variant="active"
              label={brandVoice.updatedAt ? `SYNCED: ${new Date(brandVoice.updatedAt).toLocaleDateString()}` : 'UNIVERSAL CONTEXT SYNCED'}
            />
          </div>

          {isLoadingBrandVoice ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--vy-text-secondary)', fontSize: '0.85rem' }}>
              Loading Brand Voice &amp; Proof Library...
            </div>
          ) : (
            <form onSubmit={handleSaveBrandVoice} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {brandVoiceSaveMsg && (
                <div
                  style={{
                    padding: '12px 16px',
                    borderRadius: '8px',
                    fontSize: '0.8125rem',
                    fontWeight: '600',
                    background: brandVoiceSaveMsg.includes('Error') ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                    border: brandVoiceSaveMsg.includes('Error') ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(16, 185, 129, 0.3)',
                    color: brandVoiceSaveMsg.includes('Error') ? '#FCA5A5' : '#6EE7B7',
                  }}
                >
                  {brandVoiceSaveMsg}
                </div>
              )}

              {/* Tone & Style Persona */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Tone &amp; Executive Style Persona
                </label>
                <input
                  type="text"
                  value={toneStyleInput}
                  onChange={(e) => setToneStyleInput(e.target.value)}
                  placeholder="e.g. Authoritative yet approachable, concise, high-conviction executive tone. Zero fluff."
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    background: 'var(--vy-bg-glass)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.875rem',
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                />
                <span style={{ fontSize: '0.7rem', color: 'var(--vy-text-tertiary)', display: 'block', marginTop: '4px' }}>
                  Defines the voice persona across WhatsApp outreach, cold email, social commentary, and ad copy.
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '20px' }}>
                {/* Column 1: Rules & Banned Words */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {/* Do Rules */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Do Rules &amp; Writing Mandates (1 per line)
                    </label>
                    <textarea
                      rows={5}
                      value={doRulesText}
                      onChange={(e) => setDoRulesText(e.target.value)}
                      placeholder={"Always focus on quantified business ROI\nLead with clear value before asking for a call\nKeep WhatsApp messages under 60 words\nAddress founders by first name"}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background: 'var(--vy-bg-glass)',
                        border: '1px solid var(--vy-border-subtle)',
                        color: 'var(--vy-text-primary)',
                        fontSize: '0.8125rem',
                        lineHeight: '1.5',
                        boxSizing: 'border-box',
                        outline: 'none',
                        fontFamily: 'var(--font-mono, monospace)',
                      }}
                    />
                  </div>

                  {/* Banned Words */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Banned Words &amp; AI Clichés (comma-separated)
                    </label>
                    <textarea
                      rows={3}
                      value={bannedWordsText}
                      onChange={(e) => setBannedWordsText(e.target.value)}
                      placeholder="delve, revolutionize, game-changer, seamless, cutting-edge, unlock, leverage, synergy, bespoke"
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background: 'var(--vy-bg-glass)',
                        border: '1px solid var(--vy-border-subtle)',
                        color: 'var(--vy-text-primary)',
                        fontSize: '0.8125rem',
                        lineHeight: '1.5',
                        boxSizing: 'border-box',
                        outline: 'none',
                        fontFamily: 'var(--font-mono, monospace)',
                      }}
                    />
                    <span style={{ fontSize: '0.7rem', color: '#EF4444', display: 'block', marginTop: '4px' }}>
                      AI generators will strictly omit these phrases in all cold copy and ad creative.
                    </span>
                  </div>
                </div>

                {/* Column 2: Proof & Pricing */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {/* Proof Points */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Proof Points &amp; Metrics (Metric | Description | Context)
                    </label>
                    <textarea
                      rows={4}
                      value={proofPointsText}
                      onChange={(e) => setProofPointsText(e.target.value)}
                      placeholder={"3.4x Pipeline | Scaled qualified pipeline in 45 days | Enterprise FinTech client\n₹42L Closed | Inbound WhatsApp close rate 28% | SaaS client\n98.2% Accuracy | AI Deal coaching qualification rate | Growth tier"}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background: 'var(--vy-bg-glass)',
                        border: '1px solid var(--vy-border-subtle)',
                        color: 'var(--vy-text-primary)',
                        fontSize: '0.8125rem',
                        lineHeight: '1.5',
                        boxSizing: 'border-box',
                        outline: 'none',
                        fontFamily: 'var(--font-mono, monospace)',
                      }}
                    />
                  </div>

                  {/* Core Offers */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Core Offers &amp; Pricing (Package | Price | Deliverables)
                    </label>
                    <textarea
                      rows={3}
                      value={offersText}
                      onChange={(e) => setOffersText(e.target.value)}
                      placeholder={"Growth Pilot | ₹49,000/mo | 500 AI qualified leads + WhatsApp closer\nAutonomous Scale | ₹1,29,000/mo | Multi-channel ads + social + CRM agents"}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background: 'var(--vy-bg-glass)',
                        border: '1px solid var(--vy-border-subtle)',
                        color: 'var(--vy-text-primary)',
                        fontSize: '0.8125rem',
                        lineHeight: '1.5',
                        boxSizing: 'border-box',
                        outline: 'none',
                        fontFamily: 'var(--font-mono, monospace)',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Objections & Counters */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Common Objections &amp; Counter-Pitches (Objection =&gt; Counter Strategy)
                </label>
                <textarea
                  rows={4}
                  value={objectionsText}
                  onChange={(e) => setObjectionsText(e.target.value)}
                  placeholder={"Too expensive =&gt; Compare to hiring a 4-person SDR team costing ₹2.5L/mo with 0 ramp time\nWe already use HubSpot =&gt; VYUHOX acts on top of your existing CRM as the autonomous execution engine\nNeed founder approval =&gt; Offer a 14-day zero-risk live pilot with guaranteed 5 qualified leads"}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    background: 'var(--vy-bg-glass)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.8125rem',
                    lineHeight: '1.5',
                    boxSizing: 'border-box',
                    outline: 'none',
                    fontFamily: 'var(--font-mono, monospace)',
                  }}
                />
              </div>

              {/* Save Button */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '10px' }}>
                <button
                  type="submit"
                  disabled={isSavingBrandVoice}
                  className="btn-primary"
                  style={{
                    padding: '10px 24px',
                    borderRadius: '8px',
                    background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                    color: '#FFFFFF',
                    border: 'none',
                    fontWeight: '700',
                    fontSize: '0.8125rem',
                    cursor: isSavingBrandVoice ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <Save size={15} />
                  <span>{isSavingBrandVoice ? 'Synchronizing Intelligence...' : 'Save Brand Voice &amp; Proof'}</span>
                </button>
                <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-tertiary)' }}>
                  Changes take effect immediately on next AI turn without restarting.
                </span>
              </div>
            </form>
          )}
        </SurfaceCard>
      )}

      {/* SUB-TAB 5: VISUAL BRAND KIT (WP-05.5) */}
      {activeSubTab === 'brand_kit' && (
        <SurfaceCard>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', paddingBottom: '16px', borderBottom: '1px solid var(--vy-border-subtle)' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: '800', color: 'var(--vy-text-primary)', margin: 0, fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
                  Visual Brand Kit &amp; Multi-Provider Style Matrix
                </h3>
                <StatusPill status="ACTIVE" label="Creative Brain" variant="gold" />
              </div>
              <p style={{ fontSize: '0.8125rem', color: 'var(--vy-text-secondary)', marginTop: '4px', marginBottom: 0 }}>
                Every generated AI image, layered canvas, ad poster, and motion reel enforces these visual rules with 100% Zero-Key Client Inheritance.
              </p>
            </div>
            {brandKitSaveMsg && (
              <span style={{ fontSize: '0.8rem', color: brandKitSaveMsg.startsWith('Error') ? '#EF4444' : '#10B981', fontWeight: '600' }}>
                {brandKitSaveMsg}
              </span>
            )}
          </div>

          {isLoadingBrandKit ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--vy-text-tertiary)' }}>
              Loading Visual Brand Kit...
            </div>
          ) : (
            <form onSubmit={handleSaveBrandKit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {/* Row 1: Logo & Brand Identity */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Brand Logo URL / Vector Asset
                  </label>
                  <input
                    type="text"
                    value={visualBrandKit.logoUrl || ''}
                    onChange={(e) => setVisualBrandKit({ ...visualBrandKit, logoUrl: e.target.value })}
                    placeholder="https://yourdomain.com/assets/logo.svg"
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      background: 'var(--vy-bg-glass)',
                      border: '1px solid var(--vy-border-subtle)',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.8125rem',
                      outline: 'none',
                    }}
                  />
                  <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)', marginTop: '4px' }}>
                    Used automatically in Canva layered templates and ad poster watermarks.
                  </div>
                </div>

                {/* Logo Preview */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div
                    style={{
                      width: '72px',
                      height: '72px',
                      borderRadius: '12px',
                      background: 'var(--vy-bg-subtle)',
                      border: '1px solid var(--vy-border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    {visualBrandKit.logoUrl ? (
                      <img
                        src={visualBrandKit.logoUrl}
                        alt="Brand Logo"
                        style={{ maxWidth: '80%', maxHeight: '80%', objectFit: 'contain' }}
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    ) : (
                      <Palette size={24} color='var(--vy-accent-primary)' />
                    )}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                    <div style={{ fontWeight: '600', color: 'var(--vy-text-primary)' }}>Logo Live Preview</div>
                    <div>SVG or transparent PNG recommended for crisp overlays.</div>
                  </div>
                </div>
              </div>

              {/* Row 2: Color Palette */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Brand Color Palette (Hex)
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '16px' }}>
                  {[
                    { key: 'primary', label: 'Primary Brand', default: '#18B77E' },
                    { key: 'secondary', label: 'Secondary', default: '#3FE0A6' },
                    { key: 'accent', label: 'Accent / CTA', default: '#10B981' },
                    { key: 'darkNeutral', label: 'Dark Surface', default: '#070B0E' },
                    { key: 'lightNeutral', label: 'Light / Text', default: '#F8FAFC' },
                  ].map((colorItem) => {
                    const currentColor = visualBrandKit.colors?.[colorItem.key] || colorItem.default;
                    return (
                      <div
                        key={colorItem.key}
                        style={{
                          padding: '12px',
                          borderRadius: '8px',
                          background: 'rgba(255, 255, 255, 0.02)',
                          border: '1px solid rgba(255, 255, 255, 0.06)',
                        }}
                      >
                        <div style={{ fontSize: '0.72rem', color: '#94A3B8', marginBottom: '8px' }}>
                          {colorItem.label}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input
                            type="color"
                            value={currentColor.startsWith('#') ? currentColor : '#18B77E'}
                            onChange={(e) =>
                              setVisualBrandKit({
                                ...visualBrandKit,
                                colors: { ...visualBrandKit.colors, [colorItem.key]: e.target.value },
                              })
                            }
                            style={{
                              width: '32px',
                              height: '32px',
                              borderRadius: '6px',
                              border: 'none',
                              cursor: 'pointer',
                              background: 'transparent',
                            }}
                          />
                          <input
                            type="text"
                            value={currentColor}
                            onChange={(e) =>
                              setVisualBrandKit({
                                ...visualBrandKit,
                                colors: { ...visualBrandKit.colors, [colorItem.key]: e.target.value },
                              })
                            }
                            style={{
                              width: '80px',
                              padding: '4px 6px',
                              borderRadius: '4px',
                              background: 'rgba(0, 0, 0, 0.5)',
                              border: '1px solid var(--vy-border-subtle)',
                              color: 'var(--vy-text-primary)',
                              fontSize: '0.75rem',
                              fontFamily: 'var(--font-mono, monospace)',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Row 3: Typography */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Headings Typography
                  </label>
                  <select
                    value={visualBrandKit.typography?.headings || 'Plus Jakarta Sans'}
                    onChange={(e) =>
                      setVisualBrandKit({
                        ...visualBrandKit,
                        typography: { ...visualBrandKit.typography, headings: e.target.value },
                      })
                    }
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      background: 'var(--vy-bg-glass)',
                      border: '1px solid var(--vy-border-subtle)',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.8125rem',
                      outline: 'none',
                    }}
                  >
                    <option value="Plus Jakarta Sans">Plus Jakarta Sans (Default Executive)</option>
                    <option value="Inter">Inter (Clean Modern)</option>
                    <option value="Cabinet Grotesk">Cabinet Grotesk (Bold Editorial)</option>
                    <option value="Clash Display">Clash Display (High-Impact)</option>
                    <option value="Satoshi">Satoshi (Contemporary Tech)</option>
                    <option value="Syne">Syne (Creative Avant-Garde)</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Body &amp; Metrics Typography
                  </label>
                  <select
                    value={visualBrandKit.typography?.body || 'Inter'}
                    onChange={(e) =>
                      setVisualBrandKit({
                        ...visualBrandKit,
                        typography: { ...visualBrandKit.typography, body: e.target.value },
                      })
                    }
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      background: 'var(--vy-bg-glass)',
                      border: '1px solid var(--vy-border-subtle)',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.8125rem',
                      outline: 'none',
                    }}
                  >
                    <option value="Inter">Inter (Neutral High-Legibility)</option>
                    <option value="JetBrains Mono">JetBrains Mono (Technical / FinOps)</option>
                    <option value="Plus Jakarta Sans">Plus Jakarta Sans (Harmonized)</option>
                    <option value="Roboto">Roboto (Classic Enterprise)</option>
                  </select>
                </div>
              </div>

              {/* Row 4: Imagery Mood & Photography Style */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Visual Mood &amp; Aesthetic Prompt Directive
                  </label>
                  <textarea
                    rows={3}
                    value={visualBrandKit.imageryMood || ''}
                    onChange={(e) => setVisualBrandKit({ ...visualBrandKit, imageryMood: e.target.value })}
                    placeholder="High-contrast minimalist dark executive SaaS with subtle glassmorphic gradients and neon indigo accents"
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      background: 'var(--vy-bg-glass)',
                      border: '1px solid var(--vy-border-subtle)',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.8125rem',
                      outline: 'none',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Photography &amp; Composition Style
                  </label>
                  <textarea
                    rows={3}
                    value={visualBrandKit.photographyStyle || ''}
                    onChange={(e) => setVisualBrandKit({ ...visualBrandKit, photographyStyle: e.target.value })}
                    placeholder="Modern cinematic corporate, candid executive, high-depth-of-field, realistic lighting, editorial Hasselblad feel"
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      background: 'var(--vy-bg-glass)',
                      border: '1px solid var(--vy-border-subtle)',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.8125rem',
                      outline: 'none',
                    }}
                  />
                </div>
              </div>

              {/* Row 5: Negative Prompt / Exclusions (doNotShow) */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-secondary)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Negative Prompt Directives (What AI Media MUST NEVER Show)
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  {(visualBrandKit.doNotShow || []).map((rule, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '4px 10px',
                        borderRadius: '6px',
                        background: 'rgba(239, 68, 68, 0.1)',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        color: '#FCA5A5',
                        fontSize: '0.75rem',
                      }}
                    >
                      <span>{rule}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = [...(visualBrandKit.doNotShow || [])];
                          updated.splice(idx, 1);
                          setVisualBrandKit({ ...visualBrandKit, doNotShow: updated });
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#F87171',
                          cursor: 'pointer',
                          padding: '0 2px',
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    value={newExclusionText}
                    onChange={(e) => setNewExclusionText(e.target.value)}
                    placeholder="e.g. No distorted faces, no low-res raster artifacts, no clipart"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (newExclusionText.trim()) {
                          setVisualBrandKit({
                            ...visualBrandKit,
                            doNotShow: [...(visualBrandKit.doNotShow || []), newExclusionText.trim()],
                          });
                          setNewExclusionText('');
                        }
                      }
                    }}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: '6px',
                      background: 'var(--vy-bg-glass)',
                      border: '1px solid var(--vy-border-subtle)',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.8125rem',
                      outline: 'none',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newExclusionText.trim()) {
                        setVisualBrandKit({
                          ...visualBrandKit,
                          doNotShow: [...(visualBrandKit.doNotShow || []), newExclusionText.trim()],
                        });
                        setNewExclusionText('');
                      }
                    }}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '6px',
                      background: 'var(--vy-border-subtle)',
                      border: '1px solid var(--vy-border-subtle)',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.78rem',
                      fontWeight: '600',
                      cursor: 'pointer',
                    }}
                  >
                    Add Rule
                  </button>
                </div>
              </div>

              {/* Save Button */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '10px' }}>
                <button
                  type="submit"
                  disabled={isSavingBrandKit}
                  style={{
                    padding: '10px 24px',
                    borderRadius: '8px',
                    background: 'var(--vy-cta-gradient)',
                    color: 'var(--vy-text-primary)',
                    border: 'none',
                    fontWeight: '700',
                    fontSize: '0.8125rem',
                    cursor: isSavingBrandKit ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: '0 0 16px var(--vy-border-accent)',
                  }}
                >
                  <Save size={15} />
                  <span>{isSavingBrandKit ? 'Synchronizing Visual Brain...' : 'Save Visual Brand Kit'}</span>
                </button>
                <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-tertiary)' }}>
                  Directly injected into MediaGatewayService prompts and Canva layers.
                </span>
              </div>
            </form>
          )}
        </SurfaceCard>
      )}

      {/* SUBTAB: SUBSCRIPTION, COUPONS & INVOICES */}
      {activeSubTab === 'subscription' && (
        <SubscriptionBillingPanel activeWorkspace={activeWorkspace} />
      )}

      {/* SUBTAB: BUSINESS PROFILE (Synced to Single BusinessBrain) */}
      {activeSubTab === 'business_profile' && (
        <BusinessProfilePanel
          activeWorkspace={activeWorkspace}
          onWorkspaceUpdated={(updatedWs) => onUpdateWorkspace?.(updatedWs?._id, updatedWs)}
        />
      )}

      {/* SUBTAB: TEAM MEMBERS, INVITATIONS & RBAC */}
      {activeSubTab === 'team' && (
        <TeamManagementPanel
          activeWorkspace={activeWorkspace}
          currentUser={currentUser}
        />
      )}

      {/* SUBTAB 7: OPERATOR ACCOUNT PROFILE & PASSWORD ROTATION */}
      {activeSubTab === 'account' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px' }}>
          <SurfaceCard style={{ padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <div
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '9px',
                  background: 'var(--vy-accent-soft)',
                  border: '1px solid var(--vy-border-accent)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <UserCheck size={17} style={{ color: 'var(--vy-accent-primary)' }} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--vy-text-primary)' }}>
                  Operator Profile
                </h3>
                <div style={{ fontSize: '0.76rem', color: 'var(--vy-text-secondary)' }}>
                  {initialAccountUser.email || 'Authenticated Account'}
                </div>
              </div>
            </div>

            {accountSaveMsg && (
              <div
                style={{
                  marginBottom: '14px',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  background: accountSaveMsg.startsWith('Error') ? 'rgba(229,72,77,0.12)' : 'var(--vy-accent-soft)',
                  color: accountSaveMsg.startsWith('Error') ? 'var(--vy-status-danger)' : 'var(--vy-status-live)',
                  border: accountSaveMsg.startsWith('Error') ? '1px solid rgba(229,72,77,0.35)' : '1px solid var(--vy-border-accent)',
                }}
              >
                {accountSaveMsg}
              </div>
            )}

            <form onSubmit={handleSaveAccountProfile} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                  Mobile Number
                </label>
                <input
                  type="text"
                  value={accountPhone}
                  onChange={(e) => setAccountPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                  Organization / Company
                </label>
                <input
                  type="text"
                  value={accountCompany}
                  onChange={(e) => setAccountCompany(e.target.value)}
                  style={{ width: '100%' }}
                />
              </div>
              <button
                type="submit"
                disabled={isSavingProfile}
                className="btn-primary"
                style={{ padding: '10px 18px', borderRadius: '8px', alignSelf: 'flex-start' }}
              >
                <Save size={15} />
                <span>{isSavingProfile ? 'Saving Profile...' : 'Save Operator Profile'}</span>
              </button>
            </form>
          </SurfaceCard>

          <SurfaceCard style={{ padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <div
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '9px',
                  background: 'var(--vy-accent-soft)',
                  border: '1px solid var(--vy-border-accent)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Lock size={17} style={{ color: 'var(--vy-accent-primary)' }} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--vy-text-primary)' }}>
                  Rotate Account Password
                </h3>
                <div style={{ fontSize: '0.76rem', color: 'var(--vy-text-secondary)' }}>
                  Bcrypt verification • Automatic older session revocation
                </div>
              </div>
            </div>

            {pwChangeMsg && (
              <div
                style={{
                  marginBottom: '14px',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  background: pwChangeMsg.startsWith('Error') ? 'rgba(229,72,77,0.12)' : 'var(--vy-accent-soft)',
                  color: pwChangeMsg.startsWith('Error') ? 'var(--vy-status-danger)' : 'var(--vy-status-live)',
                  border: pwChangeMsg.startsWith('Error') ? '1px solid rgba(229,72,77,0.35)' : '1px solid var(--vy-border-accent)',
                }}
              >
                {pwChangeMsg}
              </div>
            )}

            <form onSubmit={handleChangeAccountPassword} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                  New Password (minimum 8 characters)
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  style={{ width: '100%' }}
                />
              </div>
              <button
                type="submit"
                disabled={isChangingPassword}
                className="btn-primary"
                style={{ padding: '10px 18px', borderRadius: '8px', alignSelf: 'flex-start' }}
              >
                <Shield size={15} />
                <span>{isChangingPassword ? 'Rotating Password...' : 'Update Password'}</span>
              </button>
            </form>
          </SurfaceCard>
        </div>
      )}
    </div>
  );
}
