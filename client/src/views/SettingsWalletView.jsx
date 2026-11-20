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
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import SurfaceCard from '../components/ui/SurfaceCard';
import StatusPill from '../components/ui/StatusPill';
import { api } from '../services/api';

export default function SettingsWalletView({
  activeWorkspace,
  onUpdateWorkspace,
  wallet,
  onAddFunds,
  onUpdateWalletSettings,
  currency = 'INR',
  exchangeRate = null,
}) {
  const isINR = currency === 'INR';
  const currencySymbol = isINR ? '₹' : '$';

  // Sub-Navigation Tabs
  const [activeSubTab, setActiveSubTab] = useState('wallet'); // 'wallet' | 'integrations' | 'workspace' | 'brand_voice'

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

  // Workspace Identity State
  const [name, setName] = useState(activeWorkspace?.name || '');
  const [industry, setIndustry] = useState(activeWorkspace?.industry || 'B2B');
  const [businessCategory, setBusinessCategory] = useState(activeWorkspace?.businessCategory || '');
  const [businessModelDescription, setBusinessModelDescription] = useState(activeWorkspace?.businessModelDescription || '');
  const [domain, setDomain] = useState(activeWorkspace?.domain || '');
  const [autonomyLevel, setAutonomyLevel] = useState(activeWorkspace?.autonomyLevel || 'L2');
  const [depositAmount, setDepositAmount] = useState('100');
  const [isSavingWs, setIsSavingWs] = useState(false);
  const [wsSaveMessage, setWsSaveMessage] = useState('');

  useEffect(() => {
    if (activeWorkspace) {
      setName(activeWorkspace.name || '');
      setIndustry(activeWorkspace.industry || 'B2B');
      setDomain(activeWorkspace.domain || '');
      setBusinessCategory(activeWorkspace.businessCategory || '');
      setBusinessModelDescription(activeWorkspace.businessModelDescription || '');
      setAutonomyLevel(activeWorkspace.autonomyLevel || 'L2');
    }
  }, [activeWorkspace]);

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
    });
    setIsSavingWs(false);
    setWsSaveMessage('Workspace identity & autonomy settings updated!');
    setTimeout(() => setWsSaveMessage(''), 3500);
  };

  const handleDeposit = async () => {
    const val = parseFloat(depositAmount);
    if (!isNaN(val) && val > 0) {
      await onAddFunds(val);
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
      name: 'Bland.ai / Maya Voice WebRTC',
      category: 'Voice Closer',
      status: 'Connected',
      variant: 'success',
      desc: 'Sub-second real-time conversational telephony agent engine',
    },
    {
      name: 'Twilio / Exotel Carrier Gateway',
      category: 'Telecom Carrier',
      status: 'Connected',
      variant: 'success',
      desc: 'A2P 10DLC and TRAI certified compliant high-throughput routing',
    },
    {
      name: 'Resend Dedicated Email MX',
      category: 'Email Deliverability',
      status: 'Active',
      variant: 'success',
      desc: 'Isolated IP reputation pools, SPF/DKIM/DMARC 100% verified',
    },
    {
      name: 'Meta Ads Manager API',
      category: 'Paid Acquisition',
      status: 'Standby',
      variant: 'warning',
      desc: 'Conversions API (CAPI) & real-time Lead Ads webhook sync',
    },
    {
      name: 'Google Ads API',
      category: 'Search & PMax',
      status: 'Standby',
      variant: 'warning',
      desc: 'Performance Max attribution & autonomous ROAS optimization',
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
              background: 'rgba(56, 189, 248, 0.12)',
              color: '#38BDF8',
              border: '1px solid rgba(56, 189, 248, 0.25)',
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
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          paddingBottom: '12px',
        }}
      >
        {[
          { id: 'wallet', label: 'Growth Wallet & Ledger', icon: CreditCard },
          { id: 'integrations', label: 'Channel Integrations', icon: Key },
          { id: 'workspace', label: 'Workspace & Autonomy', icon: Building2 },
          { id: 'brand_voice', label: 'Brand Voice & Proof Library', icon: Sparkles },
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
                border: 'none',
                background: isActive ? 'rgba(56, 189, 248, 0.12)' : 'transparent',
                color: isActive ? '#FFFFFF' : '#94A3B8',
                fontSize: '0.8125rem',
                fontWeight: isActive ? '700' : '500',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                if (!isActive) {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)';
                  e.currentTarget.style.color = '#FFFFFF';
                }
              }}
              onMouseLeave={(e) => {
                if (!isActive) {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = '#94A3B8';
                }
              }}
            >
              <Icon size={16} style={{ color: isActive ? '#38BDF8' : '#64748B' }} />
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
                  <h3 style={{ fontSize: '1rem', fontWeight: '700', color: '#FFFFFF', margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                    Prepaid Autonomous Wallet
                  </h3>
                  <span style={{ fontSize: '0.72rem', color: '#64748B' }}>
                    Zero Overdraft Risk • Escrow Safeguarded
                  </span>
                </div>
              </div>
              <StatusPill status="Secured" variant="success" pulse />
            </div>

            {/* Current Balance Display */}
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, rgba(2, 132, 199, 0.08) 100%)',
                border: '1px solid rgba(16, 185, 129, 0.28)',
                borderRadius: '12px',
                padding: '20px',
              }}
            >
              <div style={{ fontSize: '0.7rem', color: '#94A3B8', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.04em' }}>
                Available Autonomous Compute Reserve
              </div>
              <div
                className="tabular-nums"
                style={{
                  fontFamily: 'var(--font-mono, "JetBrains Mono", monospace)',
                  fontSize: '2.4rem',
                  fontWeight: '800',
                  color: '#FFFFFF',
                  margin: '6px 0',
                  letterSpacing: '-0.02em',
                }}
              >
                {formattedBalance}{' '}
                <span style={{ fontSize: '0.9rem', color: '#10B981', fontWeight: '700' }}>
                  {isINR ? 'INR (₹)' : 'USD ($)'}
                </span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#94A3B8' }}>
                {isINR && (
                  <span style={{ color: '#38BDF8', fontWeight: '600', marginRight: '6px' }}>
                    (~${rawBalance.toFixed(2)} USD reserve) •
                  </span>
                )}
                Powers real-time voice calls, AI leads enrichment, and WhatsApp dispatches.
              </div>
            </div>

            {/* Quick Deposit Chips */}
            <div>
              <label style={{ fontSize: '0.75rem', color: '#94A3B8', display: 'block', marginBottom: '8px', fontWeight: '600' }}>
                Select Recharge Amount
              </label>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                {(isINR ? ['2000', '5000', '10000', '25000'] : ['50', '100', '250', '500']).map((amt) => {
                  const usdTarget = isINR && exchangeRate ? (parseInt(amt) / exchangeRate).toFixed(0) : amt;
                  const isSelected = depositAmount === usdTarget;
                  return (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setDepositAmount(usdTarget)}
                      style={{
                        flex: 1,
                        padding: '8px 0',
                        borderRadius: '8px',
                        border: isSelected ? '1px solid #10B981' : '1px solid rgba(255, 255, 255, 0.08)',
                        background: isSelected ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                        color: isSelected ? '#34D399' : '#EDEDED',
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
                  placeholder="Custom Amount"
                  className="input-glass"
                  style={{
                    flex: 1,
                    height: '38px',
                    padding: '0 12px',
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '8px',
                    color: '#FFFFFF',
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
                    background: 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)',
                    color: '#FFFFFF',
                    border: 'none',
                    fontWeight: '700',
                    fontSize: '0.8125rem',
                    cursor: 'pointer',
                  }}
                >
                  + Add Funds via Stripe
                </button>
              </div>
            </div>

            {/* Wholesale Rates */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: '8px',
                background: 'rgba(255, 255, 255, 0.02)',
                padding: '12px',
                borderRadius: '8px',
                border: '1px solid rgba(255, 255, 255, 0.06)',
                fontSize: '0.72rem',
              }}
            >
              <div style={{ textAlign: 'center' }}>
                <div style={{ color: '#64748B', fontWeight: '600' }}>AI VOICE</div>
                <div className="tabular-nums" style={{ color: '#10B981', fontWeight: '800', fontFamily: 'var(--font-mono, monospace)' }}>
                  $0.012/min
                </div>
              </div>
              <div style={{ textAlign: 'center', borderLeft: '1px solid rgba(255, 255, 255, 0.06)' }}>
                <div style={{ color: '#64748B', fontWeight: '600' }}>WHATSAPP</div>
                <div className="tabular-nums" style={{ color: '#38BDF8', fontWeight: '800', fontFamily: 'var(--font-mono, monospace)' }}>
                  $0.005/msg
                </div>
              </div>
              <div style={{ textAlign: 'center', borderLeft: '1px solid rgba(255, 255, 255, 0.06)' }}>
                <div style={{ color: '#64748B', fontWeight: '600' }}>SCRAPER</div>
                <div className="tabular-nums" style={{ color: '#F59E0B', fontWeight: '800', fontFamily: 'var(--font-mono, monospace)' }}>
                  $0.020/lead
                </div>
              </div>
              <div style={{ textAlign: 'center', borderLeft: '1px solid rgba(255, 255, 255, 0.06)' }}>
                <div style={{ color: '#64748B', fontWeight: '600' }}>EMAIL MX</div>
                <div className="tabular-nums" style={{ color: '#818CF8', fontWeight: '800', fontFamily: 'var(--font-mono, monospace)' }}>
                  $0.0008/msg
                </div>
              </div>
            </div>

            {/* Auto-Recharge Guardrail */}
            <div
              style={{
                padding: '14px',
                borderRadius: '8px',
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid rgba(255, 255, 255, 0.06)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontSize: '0.8125rem', fontWeight: '700', color: '#FFFFFF' }}>
                    Auto-Recharge Guardrail
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#64748B' }}>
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
                  <span style={{ fontSize: '0.75rem', color: '#94A3B8' }}>When below:</span>
                  <input
                    type="number"
                    value={rechargeThreshold}
                    onChange={(e) => setRechargeThreshold(e.target.value)}
                    className="input-glass"
                    style={{ width: '70px', padding: '4px 8px', fontSize: '0.75rem', borderRadius: '4px', border: '1px solid rgba(255, 255, 255, 0.1)', color: '#FFFFFF', background: 'rgba(0,0,0,0.3)' }}
                  />
                  <span style={{ fontSize: '0.75rem', color: '#94A3B8' }}>Deposit:</span>
                  <input
                    type="number"
                    value={rechargeAmount}
                    onChange={(e) => setRechargeAmount(e.target.value)}
                    className="input-glass"
                    style={{ width: '70px', padding: '4px 8px', fontSize: '0.75rem', borderRadius: '4px', border: '1px solid rgba(255, 255, 255, 0.1)', color: '#FFFFFF', background: 'rgba(0,0,0,0.3)' }}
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
                <Clock size={18} color="#38BDF8" />
                <h3 style={{ fontSize: '1rem', fontWeight: '700', color: '#FFFFFF', margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                  Wallet Transaction Ledger
                </h3>
              </div>
              <span
                className="tabular-nums"
                style={{ fontSize: '0.75rem', color: '#64748B', fontFamily: 'var(--font-mono, monospace)' }}
              >
                {wallet?.transactions?.length || 0} Events Logged
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '420px', overflowY: 'auto' }}>
              {!wallet?.transactions || wallet.transactions.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '36px 16px', color: '#64748B', fontSize: '0.8125rem' }}>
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
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid rgba(255, 255, 255, 0.04)',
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
                        <div style={{ fontSize: '0.8125rem', color: '#FFFFFF', fontWeight: '500' }}>
                          {tx.description}
                        </div>
                        <div style={{ fontSize: '0.6875rem', color: '#64748B' }}>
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
                    background: 'linear-gradient(135deg, #6366F1 0%, #38BDF8 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#FFFFFF',
                    boxShadow: '0 0 20px rgba(99, 102, 241, 0.4)',
                    flexShrink: 0,
                  }}
                >
                  <Cpu size={22} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h3 style={{ fontSize: '1.125rem', fontWeight: '800', color: '#FFFFFF', margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                      VYUHOX Managed AI Engine: Active
                    </h3>
                    <StatusPill status="Zero-Key Enterprise Gateway" variant="indigo" pulse />
                  </div>
                  <p style={{ fontSize: '0.8125rem', color: '#94A3B8', margin: '4px 0 0 0', maxWidth: '780px', lineHeight: 1.5 }}>
                    Your workspace is fully connected to VYUHOX&apos;s centrally managed AI Gateway. All workspace intelligence — Sanjaya Co-Founder, Maya Voice Closer, Waterfall Lead Outreach, Social Video Studio, and Paid Ads Optimizer — automatically inherit central multi-model LLM compute. <strong>Zero client API keys required.</strong>
                  </p>
                </div>
              </div>
            </div>

            {/* Provider Support Pills */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
                marginTop: '18px',
                paddingTop: '16px',
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: '700', textTransform: 'uppercase' }}>
                Active LLM Providers:
              </span>
              {[
                { name: 'Google Gemini 2.5 Flash / Pro', status: 'Healthy' },
                { name: 'Anthropic Claude 3.5 Sonnet', status: 'Standby' },
                { name: 'OpenAI GPT-4o / Whisper', status: 'Standby' },
                { name: 'DeepSeek V3 / R1', status: 'Standby' },
                { name: 'Groq Llama 3.3 70B', status: 'Ultra-Fast' },
              ].map((p) => (
                <span
                  key={p.name}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontSize: '0.72rem',
                    color: '#EDEDED',
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    borderRadius: '6px',
                    padding: '3px 8px',
                  }}
                >
                  <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#10B981' }} />
                  <strong>{p.name}</strong>
                  <span style={{ color: '#64748B', fontSize: '0.65rem' }}>({p.status})</span>
                </span>
              ))}
            </div>
          </SurfaceCard>

          {/* Carrier & Ad Channel Gateways */}
          <SurfaceCard padding="24px" variant="base">
            <h3 style={{ fontSize: '1rem', fontWeight: '700', color: '#FFFFFF', margin: '0 0 16px 0', fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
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
                    background: 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: '600', color: '#FFFFFF' }}>{svc.name}</span>
                      <span
                        style={{
                          fontSize: '0.65rem',
                          fontWeight: '700',
                          padding: '1px 6px',
                          borderRadius: '4px',
                          background: 'rgba(255, 255, 255, 0.05)',
                          color: '#94A3B8',
                        }}
                      >
                        {svc.category}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#64748B', marginTop: '2px' }}>{svc.desc}</div>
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
            <Building2 size={20} color="#38BDF8" />
            <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: '#FFFFFF', margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
              Workspace Identity &amp; Autonomy Controls
            </h3>
          </div>

          <form onSubmit={handleSaveWorkspace} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div>
              <label style={{ fontSize: '0.7875rem', color: '#CBD5E1', display: 'block', marginBottom: '6px', fontWeight: '600' }}>
                Business / Organization Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-glass"
                required
                style={{ width: '100%', height: '40px', padding: '0 12px', background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '8px', color: '#FFFFFF' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label style={{ fontSize: '0.7875rem', color: '#CBD5E1', display: 'block', marginBottom: '6px', fontWeight: '600' }}>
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
                  style={{ width: '100%', height: '40px', padding: '0 10px', background: '#0D1119', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '8px', color: '#FFFFFF', cursor: 'pointer' }}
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
                <label style={{ fontSize: '0.7875rem', color: '#CBD5E1', display: 'block', marginBottom: '6px', fontWeight: '600' }}>
                  Autonomy Level
                </label>
                <select
                  value={autonomyLevel}
                  onChange={(e) => setAutonomyLevel(e.target.value)}
                  className="input-glass"
                  style={{ width: '100%', height: '40px', padding: '0 10px', background: '#0D1119', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '8px', color: '#FFFFFF', cursor: 'pointer' }}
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
              <label style={{ fontSize: '0.7875rem', color: '#CBD5E1', display: 'block', marginBottom: '6px', fontWeight: '600' }}>
                Custom Business Category &amp; Niche
              </label>
              <input
                type="text"
                value={businessCategory}
                onChange={(e) => setBusinessCategory(e.target.value)}
                placeholder="e.g. Post-Quantum Cryptography & Enterprise Risk Readiness"
                className="input-glass"
                style={{ width: '100%', height: '40px', padding: '0 12px', background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '8px', color: '#FFFFFF' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.7875rem', color: '#CBD5E1', display: 'block', marginBottom: '6px', fontWeight: '600' }}>
                Business Model &amp; Offering Description
              </label>
              <textarea
                value={businessModelDescription}
                onChange={(e) => setBusinessModelDescription(e.target.value)}
                placeholder="Explain how your business operates, revenue models, target buyers, and primary value propositions..."
                className="input-glass"
                rows={3}
                style={{ width: '100%', padding: '10px 12px', background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '8px', color: '#FFFFFF', resize: 'vertical', minHeight: '80px', lineHeight: 1.5, fontFamily: 'inherit' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.7875rem', color: '#CBD5E1', display: 'block', marginBottom: '6px', fontWeight: '600' }}>
                Company Website Domain
              </label>
              <input
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="e.g. quantumshield.io"
                className="input-glass"
                style={{ width: '100%', height: '40px', padding: '0 12px', background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '8px', color: '#FFFFFF' }}
              />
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
                background: 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)',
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
                <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: '#FFFFFF', margin: 0, fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)' }}>
                  Brand Voice &amp; Proof Library
                </h3>
                <p style={{ margin: '2px 0 0 0', fontSize: '0.75rem', color: '#94A3B8' }}>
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
            <div style={{ padding: '40px', textAlign: 'center', color: '#94A3B8', fontSize: '0.85rem' }}>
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
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#CBD5E1', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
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
                    background: 'rgba(6, 8, 13, 0.6)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    color: '#F8FAFC',
                    fontSize: '0.875rem',
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                />
                <span style={{ fontSize: '0.7rem', color: '#64748B', display: 'block', marginTop: '4px' }}>
                  Defines the voice persona across WhatsApp outreach, cold email, social commentary, and ad copy.
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '20px' }}>
                {/* Column 1: Rules & Banned Words */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {/* Do Rules */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#CBD5E1', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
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
                        background: 'rgba(6, 8, 13, 0.6)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        color: '#F8FAFC',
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
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#CBD5E1', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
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
                        background: 'rgba(6, 8, 13, 0.6)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        color: '#F8FAFC',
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
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#CBD5E1', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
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
                        background: 'rgba(6, 8, 13, 0.6)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        color: '#F8FAFC',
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
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#CBD5E1', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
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
                        background: 'rgba(6, 8, 13, 0.6)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        color: '#F8FAFC',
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
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '700', color: '#CBD5E1', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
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
                    background: 'rgba(6, 8, 13, 0.6)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    color: '#F8FAFC',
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
                <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
                  Changes take effect immediately on next AI turn without restarting.
                </span>
              </div>
            </form>
          )}
        </SurfaceCard>
      )}
    </div>
  );
}
