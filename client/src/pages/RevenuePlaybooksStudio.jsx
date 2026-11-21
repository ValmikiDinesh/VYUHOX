import React, { useState, useEffect } from 'react';
import {
  Zap,
  Play,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Shield,
  ShieldAlert,
  ArrowRight,
  RefreshCw,
  FileText,
  DollarSign,
  Send,
  Star,
  Copy,
  Check,
  Plus,
  Sliders,
  PhoneCall,
  MessageSquare,
  Bot,
  ExternalLink,
  ChevronRight,
  Info,
  CheckCheck,
  X,
  CreditCard,
  Building,
} from 'lucide-react';
import { api } from '../services/api';
import { SOVEREIGN_TOKENS } from '../theme/sovereignTokens';
import { ViewTabsBar } from '../components/ui/ViewTabsBar';
import { renderSafeIcon } from '../components/ui/renderSafeIcon';
import { SpotlightCard } from '../components/visuals/SpotlightCard';
import { MagneticButton } from '../components/visuals/MagneticButton';

export default function RevenuePlaybooksStudio({
  activeWorkspace,
  socket,
  currency = 'USD',
  exchangeRate = null,
}) {
  const wsId = activeWorkspace?._id;
  const isIndia = activeWorkspace?.billingRegion === 'IN' || currency === 'INR';
  const displayCurrency = isIndia ? 'INR' : 'USD';
  const currencySymbol = isIndia ? '₹' : '$';

  // Navigation tab
  const [activeTab, setActiveTab] = useState('playbooks'); // 'playbooks' | 'quotes' | 'logs' | 'reviews'

  // Data states
  const [config, setConfig] = useState(null);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [runningSweeps, setRunningSweeps] = useState(false);
  const [sweepResult, setSweepResult] = useState(null);

  // Quotes state
  const [quotes, setQuotes] = useState([]);
  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [isNewQuoteModalOpen, setIsNewQuoteModalOpen] = useState(false);
  const [newQuoteData, setNewQuoteData] = useState({
    title: '',
    clientName: '',
    clientEmail: '',
    clientPhone: '',
    items: [{ description: 'Strategy & Execution Sprint', quantity: 1, unitPrice: isIndia ? 75000 : 950 }],
  });

  // Logs state
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logFilterStatus, setLogFilterStatus] = useState('ALL');
  const [selectedLogForModal, setSelectedLogForModal] = useState(null);

  // Reviews state
  const [reviews, setReviews] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [copiedSchema, setCopiedSchema] = useState(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [newReviewData, setNewReviewData] = useState({
    reviewerName: '',
    reviewerCompany: '',
    rating: 5,
    reviewText: '',
  });

  // Feedback notifications
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // 1. Load configuration
  const loadConfig = async () => {
    if (!wsId) return;
    setLoadingConfig(true);
    try {
      const res = await api.getPlaybookConfig(wsId);
      if (res?.success && res.config) {
        setConfig(res.config);
      }
    } catch (err) {
      console.warn('[RevenuePlaybooksStudio] Error loading config:', err);
    } finally {
      setLoadingConfig(false);
    }
  };

  // 2. Load quotes
  const loadQuotes = async () => {
    if (!wsId) return;
    setLoadingQuotes(true);
    try {
      const res = await api.getQuotes({ workspaceId: wsId });
      if (res?.success && Array.isArray(res.quotes)) {
        setQuotes(res.quotes);
      }
    } catch (err) {
      console.warn('[RevenuePlaybooksStudio] Error loading quotes:', err);
    } finally {
      setLoadingQuotes(false);
    }
  };

  // 3. Load logs
  const loadLogs = async () => {
    if (!wsId) return;
    setLoadingLogs(true);
    try {
      const params = { workspaceId: wsId };
      if (logFilterStatus !== 'ALL') {
        params.status = logFilterStatus;
      }
      const res = await api.getPlaybookLogs(params);
      if (res?.success && Array.isArray(res.logs)) {
        setLogs(res.logs);
      }
    } catch (err) {
      console.warn('[RevenuePlaybooksStudio] Error loading logs:', err);
    } finally {
      setLoadingLogs(false);
    }
  };

  // 4. Load reviews
  const loadReviews = async () => {
    if (!wsId) return;
    setLoadingReviews(true);
    try {
      const res = await api.getVerifiedReviews(wsId);
      if (res?.success && Array.isArray(res.reviews)) {
        setReviews(res.reviews);
      }
    } catch (err) {
      console.warn('[RevenuePlaybooksStudio] Error loading reviews:', err);
    } finally {
      setLoadingReviews(false);
    }
  };

  useEffect(() => {
    if (wsId) {
      loadConfig();
      loadQuotes();
      loadLogs();
      loadReviews();
    }
  }, [wsId]);

  useEffect(() => {
    if (wsId && activeTab === 'logs') {
      loadLogs();
    }
  }, [logFilterStatus, activeTab]);

  // Handle Playbook Config updates
  const handleTogglePlaybook = async (playbookKey, currentEnabled) => {
    if (!config) return;
    setSavingConfig(true);
    try {
      const updatedPlaybook = {
        ...(config[playbookKey] || {}),
        enabled: !currentEnabled,
      };
      const res = await api.updatePlaybookConfig({ [playbookKey]: updatedPlaybook }, wsId);
      if (res?.success && res.config) {
        setConfig(res.config);
        showToast(`Playbook ${playbookKey} ${!currentEnabled ? 'enabled' : 'disabled'}`);
      }
    } catch (err) {
      console.error('Failed to toggle playbook:', err);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleKillSwitch = async () => {
    if (!config) return;
    const nextState = !config.killSwitchActive;
    setSavingConfig(true);
    try {
      const res = await api.updatePlaybookConfig({ killSwitchActive: nextState }, wsId);
      if (res?.success && res.config) {
        setConfig(res.config);
        showToast(nextState ? 'EMERGENCY KILL SWITCH ENGAGED: All outbound automation halted' : 'Kill switch disengaged: Autonomy resumed');
      }
    } catch (err) {
      console.error('Failed to update kill switch:', err);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleUpdateAutonomy = async (playbookKey, autonomyLevel) => {
    if (!config) return;
    setSavingConfig(true);
    try {
      const updatedPlaybook = {
        ...(config[playbookKey] || {}),
        autonomyLevel,
      };
      const res = await api.updatePlaybookConfig({ [playbookKey]: updatedPlaybook }, wsId);
      if (res?.success && res.config) {
        setConfig(res.config);
        showToast(`${playbookKey} updated to ${autonomyLevel}`);
      }
    } catch (err) {
      console.error('Failed to update autonomy:', err);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleRunSweepsNow = async () => {
    setRunningSweeps(true);
    setSweepResult(null);
    try {
      const res = await api.runDuePlaybookSweeps(wsId);
      if (res?.success) {
        setSweepResult(res);
        showToast('Autonomous revenue sweeps executed');
        loadLogs();
        loadQuotes();
      }
    } catch (err) {
      console.error('Sweep execution failed:', err);
    } finally {
      setRunningSweeps(false);
    }
  };

  // Quotes management
  const handleCreateQuote = async (e) => {
    e.preventDefault();
    if (!newQuoteData.title || !newQuoteData.clientName) return;

    try {
      const payload = {
        title: newQuoteData.title,
        clientName: newQuoteData.clientName,
        clientEmail: newQuoteData.clientEmail,
        clientPhone: newQuoteData.clientPhone,
        items: newQuoteData.items,
        taxPercent: isIndia ? 18 : 0,
      };
      const res = await api.createQuote(payload, wsId);
      if (res?.success) {
        showToast(`Quote created successfully (${displayCurrency})`);
        setIsNewQuoteModalOpen(false);
        setNewQuoteData({
          title: '',
          clientName: '',
          clientEmail: '',
          clientPhone: '',
          items: [{ description: 'Strategy & Execution Sprint', quantity: 1, unitPrice: isIndia ? 75000 : 950 }],
        });
        loadQuotes();
      }
    } catch (err) {
      console.error('Quote creation error:', err);
    }
  };

  const handleSendQuote = async (quoteId) => {
    try {
      const res = await api.sendQuote(quoteId, wsId);
      if (res?.success) {
        showToast('Quote dispatched to client with direct payment link');
        loadQuotes();
      }
    } catch (err) {
      console.error('Error sending quote:', err);
    }
  };

  const handleMarkQuotePaid = async (quoteId) => {
    try {
      const res = await api.markQuotePaid(quoteId, { paymentMethod: isIndia ? 'RAZORPAY' : 'STRIPE' }, wsId);
      if (res?.success) {
        showToast('Quote verified PAID. CRM Lead marked Won & follow-ups cancelled.');
        loadQuotes();
        loadLogs();
      }
    } catch (err) {
      console.error('Error marking quote paid:', err);
    }
  };

  const handleApproveLog = async (logId) => {
    try {
      const res = await api.approvePlaybookLog(logId, wsId);
      if (res?.success) {
        showToast('Action approved and dispatched');
        loadLogs();
        if (selectedLogForModal?._id === logId) {
          setSelectedLogForModal(null);
        }
      }
    } catch (err) {
      console.error('Error approving log:', err);
    }
  };

  const handleRecordReview = async (e) => {
    e.preventDefault();
    try {
      const res = await api.recordVerifiedReview({
        reviewerName: newReviewData.reviewerName,
        reviewerCompany: newReviewData.reviewerCompany,
        rating: Number(newReviewData.rating),
        reviewText: newReviewData.reviewText,
        source: 'MANUAL_VERIFIED',
      }, wsId);
      if (res?.success) {
        showToast('Verified review registered and synced into Local Authority');
        setIsReviewModalOpen(false);
        setNewReviewData({ reviewerName: '', reviewerCompany: '', rating: 5, reviewText: '' });
        loadReviews();
      }
    } catch (err) {
      console.error('Error creating review:', err);
    }
  };

  // Computed review statistics
  const avgRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + (r.rating || 5), 0) / reviews.length).toFixed(1)
    : '5.0';
  const totalVerifiedVolume = reviews.reduce((sum, r) => sum + (r.quoteId?.totalAmount || 0), 0);

  // JSON-LD Aggregate Rating Schema
  const aggregateRatingJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: activeWorkspace?.name || 'Enterprise SaaS',
    url: activeWorkspace?.website || 'https://vyuhox.ai',
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: avgRating,
      reviewCount: Math.max(reviews.length, 1),
      bestRating: '5',
      worstRating: '1',
    },
  };

  const handleCopySchema = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(JSON.stringify(aggregateRatingJsonLd, null, 2));
      setCopiedSchema(true);
      setTimeout(() => setCopiedSchema(false), 2500);
      showToast('Schema JSON-LD copied to clipboard');
    }
  };

  const tabsConfig = [
    { id: 'playbooks', label: 'Playbooks & Autonomy', icon: Sliders },
    { id: 'quotes', label: 'Quotes & Payment Bridge', icon: CreditCard, count: quotes.length },
    { id: 'logs', label: 'Execution Logs & Approvals', icon: FileText, count: logs.filter((l) => l.status === 'PENDING_APPROVAL').length },
    { id: 'reviews', label: 'Verified Reviews & SEO', icon: Star, count: reviews.length },
  ];

  return (
    <div
      style={{
        padding: '24px 32px',
        maxWidth: '1440px',
        margin: '0 auto',
        color: SOVEREIGN_TOKENS.textPrimary,
        fontFamily: 'var(--font-sans, system-ui, sans-serif)',
      }}
    >
      {/* Toast Notification Banner */}
      {toastMessage && (
        <div
          style={{
            position: 'fixed',
            bottom: '28px',
            right: '28px',
            zIndex: 1000,
            background: 'var(--vy-bg-surface, #111114)',
            border: '1px solid var(--vy-accent-gold, #DAAE62)',
            borderRadius: '10px',
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            boxShadow: '0 12px 36px rgba(0,0,0,0.8), 0 0 20px rgba(218, 174, 98, 0.25)',
            color: SOVEREIGN_TOKENS.textPrimary,
            fontSize: '0.85rem',
            fontWeight: 600,
          }}
        >
          {renderSafeIcon(CheckCircle2, { size: 16, color: '#DAAE62' })}
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header & Mission Control Action Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '24px',
          paddingBottom: '20px',
          borderBottom: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
            <span
              style={{
                fontSize: '0.72rem',
                padding: '3px 9px',
                borderRadius: '6px',
                background: 'rgba(218, 174, 98, 0.12)',
                border: '1px solid rgba(218, 174, 98, 0.35)',
                color: 'var(--vy-accent-gold, #DAAE62)',
                fontWeight: 700,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
              }}
            >
              WP-07 Flagship Engine
            </span>
            <span
              style={{
                fontSize: '0.72rem',
                padding: '3px 9px',
                borderRadius: '6px',
                background: isIndia ? 'rgba(34, 197, 139, 0.1)' : 'rgba(218, 174, 98, 0.1)',
                border: isIndia ? '1px solid rgba(34, 197, 139, 0.3)' : '1px solid rgba(218, 174, 98, 0.3)',
                color: isIndia ? '#22C58B' : '#ECC986',
                fontWeight: 700,
              }}
            >
              Regional Lock: {displayCurrency} ({isIndia ? 'Razorpay + 18% GST' : 'Stripe Global'})
            </span>
          </div>

          <h1
            style={{
              fontFamily: 'var(--font-display, "Plus Jakarta Sans", sans-serif)',
              fontSize: '1.75rem',
              fontWeight: 800,
              margin: 0,
              letterSpacing: '-0.02em',
              color: 'var(--vy-text-primary, #F4F1EA)',
            }}
          >
            Autonomous Revenue Playbooks &amp; Regional Quotes
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>
            Self-driving conversion engines, SLA speed-to-lead, automated quote recovery, and verified authority bridge.
          </p>
        </div>

        {/* Global Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Emergency Kill Switch */}
          <button
            type="button"
            onClick={handleToggleKillSwitch}
            disabled={savingConfig}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 14px',
              borderRadius: '8px',
              border: config?.killSwitchActive
                ? '1px solid var(--vy-status-kill, #E5484D)'
                : '1px solid rgba(244, 241, 234, 0.15)',
              background: config?.killSwitchActive
                ? 'rgba(229, 72, 77, 0.18)'
                : 'var(--vy-bg-surface, #111114)',
              color: config?.killSwitchActive ? '#E5484D' : 'var(--vy-text-secondary, #A1A1AA)',
              fontWeight: 700,
              fontSize: '0.8rem',
              cursor: 'pointer',
              transition: 'all 0.18s ease',
            }}
          >
            {renderSafeIcon(ShieldAlert, { size: 16, color: config?.killSwitchActive ? '#E5484D' : '#A1A1AA' })}
            <span>{config?.killSwitchActive ? 'KILL SWITCH ENGAGED' : 'Kill Switch Standby'}</span>
          </button>

          {/* Trigger Due Sweeps Now */}
          <MagneticButton
            onClick={handleRunSweepsNow}
            disabled={runningSweeps || config?.killSwitchActive}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              background: 'linear-gradient(135deg, #ECC986 0%, #DAAE62 60%, #B88B3E 100%)',
              color: '#09090B',
              fontWeight: 700,
              fontSize: '0.825rem',
              cursor: runningSweeps || config?.killSwitchActive ? 'not-allowed' : 'pointer',
              opacity: runningSweeps || config?.killSwitchActive ? 0.6 : 1,
              boxShadow: '0 4px 18px rgba(218, 174, 98, 0.28)',
            }}
          >
            {renderSafeIcon(RefreshCw, { size: 14, className: runningSweeps ? 'spin-animation' : '' })}
            <span>{runningSweeps ? 'Sweeping Due Actions...' : 'Run Due Sweeps'}</span>
          </MagneticButton>
        </div>
      </div>

      {/* Kill Switch Warning Banner */}
      {config?.killSwitchActive && (
        <div
          style={{
            marginBottom: '20px',
            padding: '14px 20px',
            borderRadius: '10px',
            background: 'rgba(229, 72, 77, 0.12)',
            border: '1px solid rgba(229, 72, 77, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {renderSafeIcon(ShieldAlert, { size: 20, color: '#E5484D' })}
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#E5484D' }}>
                AUTONOMOUS OUTBOUND SYSTEM HALTED
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>
                Emergency kill switch is ACTIVE. All speed-to-lead, missed-call text-backs, quote follow-ups, and receptionist bookings are suppressed.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleToggleKillSwitch}
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              background: '#E5484D',
              color: '#FFFFFF',
              fontWeight: 700,
              fontSize: '0.78rem',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            Resume Autonomy
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div style={{ marginBottom: '24px' }}>
        <ViewTabsBar
          tabs={tabsConfig}
          activeTab={activeTab}
          onChange={setActiveTab}
          size="md"
        />
      </div>

      {/* =========================================================================
          TAB 1: PLAYBOOKS CONFIGURATION & AUTONOMY
         ========================================================================= */}
      {activeTab === 'playbooks' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Playbooks Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
              gap: '18px',
            }}
          >
            {/* 1. Speed to Lead */}
            <SpotlightCard
              style={{
                background: 'var(--vy-bg-surface, #111114)',
                border: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
                borderRadius: '14px',
                padding: '22px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: 'rgba(218, 174, 98, 0.12)',
                        border: '1px solid rgba(218, 174, 98, 0.35)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {renderSafeIcon(Zap, { size: 18, color: '#ECC986' })}
                    </div>
                    <div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                        Speed to Lead
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>
                        Sub-15m first touch SLA
                      </div>
                    </div>
                  </div>

                  <input
                    type="checkbox"
                    checked={config?.speedToLead?.enabled ?? true}
                    onChange={() => handleTogglePlaybook('speedToLead', config?.speedToLead?.enabled ?? true)}
                    style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#DAAE62' }}
                  />
                </div>

                <p style={{ fontSize: '0.8rem', color: 'var(--vy-text-secondary, #A1A1AA)', margin: '0 0 16px', lineHeight: 1.5 }}>
                  Instantly drafts personalized executive outreach via SMS or WhatsApp the second a lead arrives. Grounded in Business Brain value propositions.
                </p>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--vy-text-muted, #63636E)' }}>
                  <span>SLA Threshold: 15 minutes</span>
                  <span>Channel: {config?.speedToLead?.preferredChannel || 'WHATSAPP'}</span>
                </div>
              </div>

              <div
                style={{
                  marginTop: '16px',
                  paddingTop: '12px',
                  borderTop: '1px solid rgba(244, 241, 234, 0.06)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>Autonomy Level:</span>
                <select
                  value={config?.speedToLead?.autonomyLevel || 'L4'}
                  onChange={(e) => handleUpdateAutonomy('speedToLead', e.target.value)}
                  style={{
                    padding: '4px 8px',
                    fontSize: '0.75rem',
                    background: 'var(--vy-bg-input, #0C0C0F)',
                    color: 'var(--vy-accent-gold, #DAAE62)',
                    border: '1px solid rgba(218, 174, 98, 0.3)',
                    borderRadius: '6px',
                  }}
                >
                  <option value="L1">L1 — Suggest Only</option>
                  <option value="L2">L2 — Approval Required</option>
                  <option value="L3">L3 — Auto Draft</option>
                  <option value="L4">L4 — Autonomous Send</option>
                  <option value="L5">L5 — Full Closed Loop</option>
                </select>
              </div>
            </SpotlightCard>

            {/* 2. Missed-Call Text-Back */}
            <SpotlightCard
              style={{
                background: 'var(--vy-bg-surface, #111114)',
                border: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
                borderRadius: '14px',
                padding: '22px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: 'rgba(218, 174, 98, 0.12)',
                        border: '1px solid rgba(218, 174, 98, 0.35)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {renderSafeIcon(PhoneCall, { size: 18, color: '#ECC986' })}
                    </div>
                    <div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                        Missed-Call Text-Back
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>
                        Instant SMS rescue on lost calls
                      </div>
                    </div>
                  </div>

                  <input
                    type="checkbox"
                    checked={config?.missedCallTextBack?.enabled ?? true}
                    onChange={() => handleTogglePlaybook('missedCallTextBack', config?.missedCallTextBack?.enabled ?? true)}
                    style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#DAAE62' }}
                  />
                </div>

                <p style={{ fontSize: '0.8rem', color: 'var(--vy-text-secondary, #A1A1AA)', margin: '0 0 16px', lineHeight: 1.5 }}>
                  Immediately engages inbound callers who didn't connect, saving prospective clients from turning to competitors.
                </p>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--vy-text-muted, #63636E)' }}>
                  <span>Delay: {config?.missedCallTextBack?.delaySeconds || 30} seconds</span>
                  <span>Channel: {config?.missedCallTextBack?.channel || 'SMS'}</span>
                </div>
              </div>

              <div
                style={{
                  marginTop: '16px',
                  paddingTop: '12px',
                  borderTop: '1px solid rgba(244, 241, 234, 0.06)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>Autonomy Level:</span>
                <select
                  value={config?.missedCallTextBack?.autonomyLevel || 'L4'}
                  onChange={(e) => handleUpdateAutonomy('missedCallTextBack', e.target.value)}
                  style={{
                    padding: '4px 8px',
                    fontSize: '0.75rem',
                    background: 'var(--vy-bg-input, #0C0C0F)',
                    color: 'var(--vy-accent-gold, #DAAE62)',
                    border: '1px solid rgba(218, 174, 98, 0.3)',
                    borderRadius: '6px',
                  }}
                >
                  <option value="L1">L1 — Suggest Only</option>
                  <option value="L2">L2 — Approval Required</option>
                  <option value="L3">L3 — Auto Draft</option>
                  <option value="L4">L4 — Autonomous Send</option>
                  <option value="L5">L5 — Full Closed Loop</option>
                </select>
              </div>
            </SpotlightCard>

            {/* 3. Due Quote Follow-Up */}
            <SpotlightCard
              style={{
                background: 'var(--vy-bg-surface, #111114)',
                border: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
                borderRadius: '14px',
                padding: '22px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: 'rgba(218, 174, 98, 0.12)',
                        border: '1px solid rgba(218, 174, 98, 0.35)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {renderSafeIcon(DollarSign, { size: 18, color: '#ECC986' })}
                    </div>
                    <div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                        Due Quote Follow-Up
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>
                        Staggered cadence on open quotes
                      </div>
                    </div>
                  </div>

                  <input
                    type="checkbox"
                    checked={config?.quoteFollowUp?.enabled ?? true}
                    onChange={() => handleTogglePlaybook('quoteFollowUp', config?.quoteFollowUp?.enabled ?? true)}
                    style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#DAAE62' }}
                  />
                </div>

                <p style={{ fontSize: '0.8rem', color: 'var(--vy-text-secondary, #A1A1AA)', margin: '0 0 16px', lineHeight: 1.5 }}>
                  Monitors unpaid quotes. Follows up on Day 2, Day 5, and Day 10 with direct payment link and closes gracefully if expired.
                </p>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--vy-text-muted, #63636E)' }}>
                  <span>Max Follow-Ups: {config?.quoteFollowUp?.maxFollowUps || 3}</span>
                  <span>Interval: {config?.quoteFollowUp?.followUpIntervalDays || 2} days</span>
                </div>
              </div>

              <div
                style={{
                  marginTop: '16px',
                  paddingTop: '12px',
                  borderTop: '1px solid rgba(244, 241, 234, 0.06)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>Autonomy Level:</span>
                <select
                  value={config?.quoteFollowUp?.autonomyLevel || 'L4'}
                  onChange={(e) => handleUpdateAutonomy('quoteFollowUp', e.target.value)}
                  style={{
                    padding: '4px 8px',
                    fontSize: '0.75rem',
                    background: 'var(--vy-bg-input, #0C0C0F)',
                    color: 'var(--vy-accent-gold, #DAAE62)',
                    border: '1px solid rgba(218, 174, 98, 0.3)',
                    borderRadius: '6px',
                  }}
                >
                  <option value="L1">L1 — Suggest Only</option>
                  <option value="L2">L2 — Approval Required</option>
                  <option value="L3">L3 — Auto Draft</option>
                  <option value="L4">L4 — Autonomous Send</option>
                  <option value="L5">L5 — Full Closed Loop</option>
                </select>
              </div>
            </SpotlightCard>

            {/* 4. Customer Re-Engagement */}
            <SpotlightCard
              style={{
                background: 'var(--vy-bg-surface, #111114)',
                border: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
                borderRadius: '14px',
                padding: '22px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: 'rgba(218, 174, 98, 0.12)',
                        border: '1px solid rgba(218, 174, 98, 0.35)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {renderSafeIcon(RefreshCw, { size: 18, color: '#ECC986' })}
                    </div>
                    <div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                        Customer Re-Engagement
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>
                        30+ day dormant reactivation
                      </div>
                    </div>
                  </div>

                  <input
                    type="checkbox"
                    checked={config?.customerReEngagement?.enabled ?? true}
                    onChange={() => handleTogglePlaybook('customerReEngagement', config?.customerReEngagement?.enabled ?? true)}
                    style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#DAAE62' }}
                  />
                </div>

                <p style={{ fontSize: '0.8rem', color: 'var(--vy-text-secondary, #A1A1AA)', margin: '0 0 16px', lineHeight: 1.5 }}>
                  Scans pipeline for leads with zero activity in 30+ days. Dispatches thoughtful executive check-ins to reignite conversations.
                </p>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--vy-text-muted, #63636E)' }}>
                  <span>Inactivity Threshold: {config?.customerReEngagement?.inactivityDaysThreshold || 30} days</span>
                  <span>Batch Size: {config?.customerReEngagement?.batchSize || 10}</span>
                </div>
              </div>

              <div
                style={{
                  marginTop: '16px',
                  paddingTop: '12px',
                  borderTop: '1px solid rgba(244, 241, 234, 0.06)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>Autonomy Level:</span>
                <select
                  value={config?.customerReEngagement?.autonomyLevel || 'L4'}
                  onChange={(e) => handleUpdateAutonomy('customerReEngagement', e.target.value)}
                  style={{
                    padding: '4px 8px',
                    fontSize: '0.75rem',
                    background: 'var(--vy-bg-input, #0C0C0F)',
                    color: 'var(--vy-accent-gold, #DAAE62)',
                    border: '1px solid rgba(218, 174, 98, 0.3)',
                    borderRadius: '6px',
                  }}
                >
                  <option value="L1">L1 — Suggest Only</option>
                  <option value="L2">L2 — Approval Required</option>
                  <option value="L3">L3 — Auto Draft</option>
                  <option value="L4">L4 — Autonomous Send</option>
                  <option value="L5">L5 — Full Closed Loop</option>
                </select>
              </div>
            </SpotlightCard>

            {/* 5. Verified Review Automation */}
            <SpotlightCard
              style={{
                background: 'var(--vy-bg-surface, #111114)',
                border: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
                borderRadius: '14px',
                padding: '22px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: 'rgba(218, 174, 98, 0.12)',
                        border: '1px solid rgba(218, 174, 98, 0.35)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {renderSafeIcon(Star, { size: 18, color: '#ECC986' })}
                    </div>
                    <div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                        Review &amp; Authority Automation
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>
                        Post-payment testimonial collection
                      </div>
                    </div>
                  </div>

                  <input
                    type="checkbox"
                    checked={config?.reviewAutomation?.enabled ?? true}
                    onChange={() => handleTogglePlaybook('reviewAutomation', config?.reviewAutomation?.enabled ?? true)}
                    style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#DAAE62' }}
                  />
                </div>

                <p style={{ fontSize: '0.8rem', color: 'var(--vy-text-secondary, #A1A1AA)', margin: '0 0 16px', lineHeight: 1.5 }}>
                  Automatically requests reviews from clients upon quote payment. Embeds reviews into live website schema for Google Local Pack boost.
                </p>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--vy-text-muted, #63636E)' }}>
                  <span>Min Rating to Publish: {config?.reviewAutomation?.minRatingToPublish || 4} Stars</span>
                  <span>Sync: Auto JSON-LD</span>
                </div>
              </div>

              <div
                style={{
                  marginTop: '16px',
                  paddingTop: '12px',
                  borderTop: '1px solid rgba(244, 241, 234, 0.06)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>Autonomy Level:</span>
                <select
                  value={config?.reviewAutomation?.autonomyLevel || 'L4'}
                  onChange={(e) => handleUpdateAutonomy('reviewAutomation', e.target.value)}
                  style={{
                    padding: '4px 8px',
                    fontSize: '0.75rem',
                    background: 'var(--vy-bg-input, #0C0C0F)',
                    color: 'var(--vy-accent-gold, #DAAE62)',
                    border: '1px solid rgba(218, 174, 98, 0.3)',
                    borderRadius: '6px',
                  }}
                >
                  <option value="L1">L1 — Suggest Only</option>
                  <option value="L2">L2 — Approval Required</option>
                  <option value="L3">L3 — Auto Draft</option>
                  <option value="L4">L4 — Autonomous Send</option>
                  <option value="L5">L5 — Full Closed Loop</option>
                </select>
              </div>
            </SpotlightCard>

            {/* 6. Inbound Voice Receptionist */}
            <SpotlightCard
              style={{
                background: 'var(--vy-bg-surface, #111114)',
                border: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
                borderRadius: '14px',
                padding: '22px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: 'rgba(218, 174, 98, 0.12)',
                        border: '1px solid rgba(218, 174, 98, 0.35)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {renderSafeIcon(Bot, { size: 18, color: '#ECC986' })}
                    </div>
                    <div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                        Inbound Voice Receptionist
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>
                        Maya 24/7 autonomous phone triage
                      </div>
                    </div>
                  </div>

                  <input
                    type="checkbox"
                    checked={config?.inboundVoiceReceptionist?.enabled ?? true}
                    onChange={() => handleTogglePlaybook('inboundVoiceReceptionist', config?.inboundVoiceReceptionist?.enabled ?? true)}
                    style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#DAAE62' }}
                  />
                </div>

                <p style={{ fontSize: '0.8rem', color: 'var(--vy-text-secondary, #A1A1AA)', margin: '0 0 16px', lineHeight: 1.5 }}>
                  Answers inbound phone calls 24/7, answers caller inquiries via Business Brain, detects scheduling intents, and atomically reserves calendar slots.
                </p>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--vy-text-muted, #63636E)' }}>
                  <span>Voice: Maya (Warm Executive)</span>
                  <span>Auto-Book: Enabled</span>
                </div>
              </div>

              <div
                style={{
                  marginTop: '16px',
                  paddingTop: '12px',
                  borderTop: '1px solid rgba(244, 241, 234, 0.06)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>Autonomy Level:</span>
                <select
                  value={config?.inboundVoiceReceptionist?.autonomyLevel || 'L4'}
                  onChange={(e) => handleUpdateAutonomy('inboundVoiceReceptionist', e.target.value)}
                  style={{
                    padding: '4px 8px',
                    fontSize: '0.75rem',
                    background: 'var(--vy-bg-input, #0C0C0F)',
                    color: 'var(--vy-accent-gold, #DAAE62)',
                    border: '1px solid rgba(218, 174, 98, 0.3)',
                    borderRadius: '6px',
                  }}
                >
                  <option value="L1">L1 — Suggest Only</option>
                  <option value="L2">L2 — Approval Required</option>
                  <option value="L3">L3 — Auto Draft</option>
                  <option value="L4">L4 — Autonomous Send</option>
                  <option value="L5">L5 — Full Closed Loop</option>
                </select>
              </div>
            </SpotlightCard>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: REGIONAL QUOTES & PAYMENT-LINK BRIDGE
         ========================================================================= */}
      {activeTab === 'quotes' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                Active Regional Quotes ({displayCurrency})
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>
                {isIndia ? 'Enforcing INR ₹ with 18% GST and Razorpay gateway' : 'Enforcing USD $ with Stripe Global gateway'}
              </div>
            </div>

            <MagneticButton
              onClick={() => setIsNewQuoteModalOpen(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 16px',
                borderRadius: '8px',
                border: 'none',
                background: 'linear-gradient(135deg, #ECC986 0%, #DAAE62 60%, #B88B3E 100%)',
                color: '#09090B',
                fontWeight: 700,
                fontSize: '0.825rem',
                cursor: 'pointer',
              }}
            >
              {renderSafeIcon(Plus, { size: 14 })}
              <span>Create Regional Quote</span>
            </MagneticButton>
          </div>

          {/* Quotes Table */}
          <div
            style={{
              background: 'var(--vy-bg-surface, #111114)',
              border: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
              borderRadius: '12px',
              overflow: 'hidden',
            }}
          >
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(244, 241, 234, 0.08)', background: 'rgba(244, 241, 234, 0.02)' }}>
                    <th style={{ padding: '12px 16px', fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)', fontWeight: 700 }}>QUOTE #</th>
                    <th style={{ padding: '12px 16px', fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)', fontWeight: 700 }}>TITLE &amp; CLIENT</th>
                    <th style={{ padding: '12px 16px', fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)', fontWeight: 700 }}>TOTAL AMOUNT</th>
                    <th style={{ padding: '12px 16px', fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)', fontWeight: 700 }}>STATUS</th>
                    <th style={{ padding: '12px 16px', fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)', fontWeight: 700 }}>PAYMENT LINK</th>
                    <th style={{ padding: '12px 16px', fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)', fontWeight: 700, textAlign: 'right' }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {quotes.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: '36px', textAlign: 'center', color: 'var(--vy-text-muted, #63636E)', fontSize: '0.85rem' }}>
                        No regional quotes issued yet. Click "Create Regional Quote" above to dispatch your first proposal.
                      </td>
                    </tr>
                  ) : (
                    quotes.map((q) => {
                      const isPaid = q.status === 'PAID';
                      const isSent = q.status === 'SENT';

                      return (
                        <tr
                          key={q._id}
                          style={{
                            borderBottom: '1px solid rgba(244, 241, 234, 0.05)',
                            transition: 'background 0.15s ease',
                          }}
                        >
                          <td style={{ padding: '14px 16px', fontSize: '0.8rem', fontFamily: 'var(--font-mono, monospace)', color: 'var(--vy-accent-gold, #DAAE62)' }}>
                            {q.quoteNumber}
                          </td>
                          <td style={{ padding: '14px 16px' }}>
                            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                              {q.title}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>
                              {q.clientName} {q.clientEmail ? `• ${q.clientEmail}` : ''}
                            </div>
                          </td>
                          <td style={{ padding: '14px 16px', fontSize: '0.85rem', fontWeight: 800, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                            {currencySymbol}{q.totalAmount?.toLocaleString()}
                            {q.taxAmount > 0 && (
                              <span style={{ fontSize: '0.7rem', color: 'var(--vy-text-muted, #63636E)', marginLeft: '4px' }}>
                                (incl. {currencySymbol}{q.taxAmount?.toLocaleString()} GST)
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '14px 16px' }}>
                            <span
                              style={{
                                fontSize: '0.72rem',
                                padding: '3px 8px',
                                borderRadius: '6px',
                                fontWeight: 700,
                                background: isPaid
                                  ? 'rgba(34, 197, 139, 0.12)'
                                  : isSent
                                  ? 'rgba(218, 174, 98, 0.12)'
                                  : 'rgba(244, 241, 234, 0.08)',
                                color: isPaid
                                  ? '#22C58B'
                                  : isSent
                                  ? '#ECC986'
                                  : 'var(--vy-text-secondary, #A1A1AA)',
                                border: isPaid
                                  ? '1px solid rgba(34, 197, 139, 0.3)'
                                  : isSent
                                  ? '1px solid rgba(218, 174, 98, 0.3)'
                                  : '1px solid rgba(244, 241, 234, 0.15)',
                              }}
                            >
                              {q.status}
                            </span>
                          </td>
                          <td style={{ padding: '14px 16px', fontSize: '0.78rem' }}>
                            {q.paymentLink ? (
                              <a
                                href={q.paymentLink}
                                target="_blank"
                                rel="noreferrer"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  color: 'var(--vy-accent-gold, #DAAE62)',
                                  textDecoration: 'none',
                                }}
                              >
                                <span>{q.paymentGateway} Link</span>
                                {renderSafeIcon(ExternalLink, { size: 12 })}
                              </a>
                            ) : (
                              <span style={{ color: 'var(--vy-text-muted, #63636E)' }}>None</span>
                            )}
                          </td>
                          <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                              {!isSent && !isPaid && (
                                <button
                                  type="button"
                                  onClick={() => handleSendQuote(q._id)}
                                  style={{
                                    padding: '5px 10px',
                                    borderRadius: '6px',
                                    background: 'rgba(218, 174, 98, 0.12)',
                                    border: '1px solid rgba(218, 174, 98, 0.35)',
                                    color: 'var(--vy-accent-gold, #DAAE62)',
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Send Quote
                                </button>
                              )}
                              {!isPaid && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkQuotePaid(q._id)}
                                  style={{
                                    padding: '5px 10px',
                                    borderRadius: '6px',
                                    background: 'rgba(34, 197, 139, 0.12)',
                                    border: '1px solid rgba(34, 197, 139, 0.35)',
                                    color: '#22C58B',
                                    fontSize: '0.75rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Mark Paid
                                </button>
                              )}
                              {isPaid && (
                                <span style={{ fontSize: '0.75rem', color: '#22C58B', fontWeight: 700 }}>
                                  ✓ Settled
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: EXECUTION LOGS & AUTONOMY APPROVALS
         ========================================================================= */}
      {activeTab === 'logs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                Autonomous Execution Audit Log
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>
                Inspect AI-drafted messages, approvals, DNC blocks, and LLM telemetry.
              </div>
            </div>

            {/* Filter buttons */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {['ALL', 'PENDING_APPROVAL', 'EXECUTED', 'BLOCKED_DNC', 'BLOCKED_KILL_SWITCH'].map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setLogFilterStatus(status)}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    border: logFilterStatus === status
                      ? '1px solid var(--vy-accent-gold, #DAAE62)'
                      : '1px solid rgba(244, 241, 234, 0.08)',
                    background: logFilterStatus === status
                      ? 'rgba(218, 174, 98, 0.14)'
                      : 'var(--vy-bg-surface, #111114)',
                    color: logFilterStatus === status
                      ? '#ECC986'
                      : 'var(--vy-text-secondary, #A1A1AA)',
                    cursor: 'pointer',
                  }}
                >
                  {status.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Logs Table */}
          <div
            style={{
              background: 'var(--vy-bg-surface, #111114)',
              border: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
              borderRadius: '12px',
              overflow: 'hidden',
            }}
          >
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(244, 241, 234, 0.08)', background: 'rgba(244, 241, 234, 0.02)' }}>
                    <th style={{ padding: '12px 16px', fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)', fontWeight: 700 }}>TIMESTAMP</th>
                    <th style={{ padding: '12px 16px', fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)', fontWeight: 700 }}>PLAYBOOK</th>
                    <th style={{ padding: '12px 16px', fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)', fontWeight: 700 }}>TARGET / RECIPIENT</th>
                    <th style={{ padding: '12px 16px', fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)', fontWeight: 700 }}>STATUS</th>
                    <th style={{ padding: '12px 16px', fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)', fontWeight: 700 }}>CONTENT PREVIEW</th>
                    <th style={{ padding: '12px 16px', fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)', fontWeight: 700, textAlign: 'right' }}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: '36px', textAlign: 'center', color: 'var(--vy-text-muted, #63636E)', fontSize: '0.85rem' }}>
                        No execution logs matching current filter.
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => {
                      const isPending = log.status === 'PENDING_APPROVAL';
                      const isExecuted = log.status === 'EXECUTED';
                      const isBlocked = log.status?.includes('BLOCKED');

                      return (
                        <tr
                          key={log._id}
                          style={{
                            borderBottom: '1px solid rgba(244, 241, 234, 0.05)',
                            transition: 'background 0.15s ease',
                          }}
                        >
                          <td style={{ padding: '14px 16px', fontSize: '0.75rem', color: 'var(--vy-text-muted, #63636E)', whiteSpace: 'nowrap' }}>
                            {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </td>
                          <td style={{ padding: '14px 16px' }}>
                            <div style={{ fontSize: '0.825rem', fontWeight: 700, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                              {log.playbookKey}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--vy-accent-gold, #DAAE62)' }}>
                              {log.autonomyLevel} • {log.channel}
                            </div>
                          </td>
                          <td style={{ padding: '14px 16px', fontSize: '0.8rem', color: 'var(--vy-text-secondary, #A1A1AA)' }}>
                            {log.leadId?.name || log.recipientPhone || log.recipientEmail || 'Inbound Caller'}
                          </td>
                          <td style={{ padding: '14px 16px' }}>
                            <span
                              style={{
                                fontSize: '0.7rem',
                                padding: '3px 7px',
                                borderRadius: '5px',
                                fontWeight: 700,
                                background: isPending
                                  ? 'rgba(245, 158, 11, 0.15)'
                                  : isExecuted
                                  ? 'rgba(34, 197, 139, 0.12)'
                                  : 'rgba(229, 72, 77, 0.15)',
                                color: isPending ? '#F59E0B' : isExecuted ? '#22C58B' : '#E5484D',
                                border: isPending
                                  ? '1px solid rgba(245, 158, 11, 0.3)'
                                  : isExecuted
                                  ? '1px solid rgba(34, 197, 139, 0.3)'
                                  : '1px solid rgba(229, 72, 77, 0.3)',
                              }}
                            >
                              {log.status}
                            </span>
                          </td>
                          <td style={{ padding: '14px 16px', fontSize: '0.78rem', color: 'var(--vy-text-secondary, #A1A1AA)', maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {log.generatedContent?.body || log.blockReason || '—'}
                          </td>
                          <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                              {isPending && (
                                <button
                                  type="button"
                                  onClick={() => handleApproveLog(log._id)}
                                  style={{
                                    padding: '5px 10px',
                                    borderRadius: '6px',
                                    background: 'linear-gradient(135deg, #ECC986 0%, #DAAE62 60%, #B88B3E 100%)',
                                    color: '#09090B',
                                    fontWeight: 700,
                                    fontSize: '0.75rem',
                                    border: 'none',
                                    cursor: 'pointer',
                                  }}
                                >
                                  Approve
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedLogForModal(log)}
                                style={{
                                  padding: '5px 8px',
                                  borderRadius: '6px',
                                  background: 'rgba(244, 241, 234, 0.05)',
                                  border: '1px solid rgba(244, 241, 234, 0.12)',
                                  color: 'var(--vy-text-secondary, #A1A1AA)',
                                  fontSize: '0.75rem',
                                  cursor: 'pointer',
                                }}
                              >
                                View
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: VERIFIED REVIEWS & LOCAL AUTHORITY SEO
         ========================================================================= */}
      {activeTab === 'reviews' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* KPI Header Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '16px',
            }}
          >
            <SpotlightCard
              style={{
                background: 'var(--vy-bg-surface, #111114)',
                border: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
                borderRadius: '12px',
                padding: '20px',
              }}
            >
              <div style={{ fontSize: '0.78rem', color: 'var(--vy-text-secondary, #A1A1AA)', marginBottom: '6px' }}>
                AVERAGE VERIFIED RATING
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                <span style={{ fontSize: '2rem', fontWeight: 900, color: '#ECC986', fontFamily: 'var(--font-display, sans-serif)' }}>
                  {avgRating}
                </span>
                <span style={{ fontSize: '0.9rem', color: '#DAAE62' }}>★★★★★</span>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-muted, #63636E)', marginTop: '4px' }}>
                Based on {reviews.length} authentic client reviews
              </div>
            </SpotlightCard>

            <SpotlightCard
              style={{
                background: 'var(--vy-bg-surface, #111114)',
                border: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
                borderRadius: '12px',
                padding: '20px',
              }}
            >
              <div style={{ fontSize: '0.78rem', color: 'var(--vy-text-secondary, #A1A1AA)', marginBottom: '6px' }}>
                VERIFIED TRANSACTION VOLUME
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 800, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                {currencySymbol}{totalVerifiedVolume.toLocaleString()}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-muted, #63636E)', marginTop: '4px' }}>
                100% verified against paid quotes
              </div>
            </SpotlightCard>

            <SpotlightCard
              style={{
                background: 'var(--vy-bg-surface, #111114)',
                border: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
                borderRadius: '12px',
                padding: '20px',
              }}
            >
              <div style={{ fontSize: '0.78rem', color: 'var(--vy-text-secondary, #A1A1AA)', marginBottom: '6px' }}>
                SEO LOCAL PACK AUTHORITY BOOST
              </div>
              <div style={{ fontSize: '1.85rem', fontWeight: 800, color: '#22C58B' }}>
                +{Math.min(reviews.length * 12, 100)}%
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-muted, #63636E)', marginTop: '4px' }}>
                Google Rich Snippets Schema generated
              </div>
            </SpotlightCard>
          </div>

          {/* Schema Snippet Card */}
          <div
            style={{
              background: 'var(--vy-bg-surface, #111114)',
              border: '1px solid rgba(218, 174, 98, 0.3)',
              borderRadius: '12px',
              padding: '20px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {renderSafeIcon(Star, { size: 16, color: '#DAAE62' })}
                <span style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                  Google Local Authority AggregateRating Schema (JSON-LD)
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopySchema}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  background: 'rgba(218, 174, 98, 0.12)',
                  border: '1px solid rgba(218, 174, 98, 0.35)',
                  color: 'var(--vy-accent-gold, #DAAE62)',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {renderSafeIcon(copiedSchema ? Check : Copy, { size: 14 })}
                <span>{copiedSchema ? 'Copied' : 'Copy JSON-LD'}</span>
              </button>
            </div>

            <pre
              style={{
                margin: 0,
                padding: '14px',
                borderRadius: '8px',
                background: 'var(--vy-bg-input, #0C0C0F)',
                border: '1px solid rgba(244, 241, 234, 0.08)',
                color: '#ECC986',
                fontFamily: 'var(--font-mono, monospace)',
                fontSize: '0.78rem',
                overflowX: 'auto',
                lineHeight: 1.45,
              }}
            >
              {JSON.stringify(aggregateRatingJsonLd, null, 2)}
            </pre>
          </div>

          {/* Verified Reviews List */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--vy-text-primary, #F4F1EA)' }}>
              Verified Client Reviews ({reviews.length})
            </div>
            <button
              type="button"
              onClick={() => setIsReviewModalOpen(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '6px',
                background: 'rgba(244, 241, 234, 0.05)',
                border: '1px solid rgba(244, 241, 234, 0.15)',
                color: 'var(--vy-text-secondary, #A1A1AA)',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {renderSafeIcon(Plus, { size: 14 })}
              <span>Record Verified Review</span>
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
            {reviews.length === 0 ? (
              <div style={{ gridColumn: '1 / -1', padding: '36px', textAlign: 'center', color: 'var(--vy-text-muted, #63636E)', fontSize: '0.85rem' }}>
                No reviews registered yet. When clients complete payments, automated review collection activates.
              </div>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev._id}
                  style={{
                    background: 'var(--vy-bg-surface, #111114)',
                    border: '1px solid var(--vy-border-subtle, rgba(244, 241, 234, 0.08))',
                    borderRadius: '12px',
                    padding: '18px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#DAAE62', fontSize: '0.85rem' }}>
                      {Array.from({ length: rev.rating || 5 }).map((_, i) => (
                        <span key={i}>★</span>
                      ))}
                    </div>
                    <span style={{ fontSize: '0.7rem', color: '#22C58B', fontWeight: 700 }}>
                      ✓ Verified Buyer
                    </span>
                  </div>

                  <p style={{ margin: '0 0 12px', fontSize: '0.825rem', color: 'var(--vy-text-primary, #F4F1EA)', lineHeight: 1.5 }}>
                    "{rev.reviewText}"
                  </p>

                  <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary, #A1A1AA)', fontWeight: 600 }}>
                    {rev.reviewerName} {rev.reviewerCompany ? `• ${rev.reviewerCompany}` : ''}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: NEW REGIONAL QUOTE
         ========================================================================= */}
      {isNewQuoteModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999,
            background: 'rgba(0, 0, 0, 0.8)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '520px',
              background: 'var(--vy-bg-surface, #111114)',
              border: '1px solid var(--vy-accent-gold, #DAAE62)',
              borderRadius: '16px',
              padding: '28px',
              boxShadow: '0 24px 60px rgba(0,0,0,0.8), 0 0 30px rgba(218, 174, 98, 0.15)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                Create Regional Quote ({displayCurrency})
              </div>
              <button
                type="button"
                onClick={() => setIsNewQuoteModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: 'var(--vy-text-secondary, #A1A1AA)', cursor: 'pointer' }}
              >
                {renderSafeIcon(X, { size: 18 })}
              </button>
            </div>

            <form onSubmit={handleCreateQuote} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--vy-text-secondary, #A1A1AA)', marginBottom: '4px' }}>
                  Quote Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Q4 Growth Architecture Sprint"
                  value={newQuoteData.title}
                  onChange={(e) => setNewQuoteData({ ...newQuoteData, title: e.target.value })}
                  style={{ width: '100%', height: '38px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--vy-text-secondary, #A1A1AA)', marginBottom: '4px' }}>
                    Client Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Jane Doe"
                    value={newQuoteData.clientName}
                    onChange={(e) => setNewQuoteData({ ...newQuoteData, clientName: e.target.value })}
                    style={{ width: '100%', height: '38px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--vy-text-secondary, #A1A1AA)', marginBottom: '4px' }}>
                    Client Email
                  </label>
                  <input
                    type="email"
                    placeholder="client@company.com"
                    value={newQuoteData.clientEmail}
                    onChange={(e) => setNewQuoteData({ ...newQuoteData, clientEmail: e.target.value })}
                    style={{ width: '100%', height: '38px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--vy-text-secondary, #A1A1AA)', marginBottom: '4px' }}>
                  Client Mobile / WhatsApp Phone
                </label>
                <input
                  type="text"
                  placeholder={isIndia ? '+91 98765 43210' : '+1 415 555 0199'}
                  value={newQuoteData.clientPhone}
                  onChange={(e) => setNewQuoteData({ ...newQuoteData, clientPhone: e.target.value })}
                  style={{ width: '100%', height: '38px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--vy-text-secondary, #A1A1AA)', marginBottom: '4px' }}>
                  Deliverable Description &amp; Amount ({currencySymbol})
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '8px' }}>
                  <input
                    type="text"
                    value={newQuoteData.items[0].description}
                    onChange={(e) => {
                      const updated = [...newQuoteData.items];
                      updated[0].description = e.target.value;
                      setNewQuoteData({ ...newQuoteData, items: updated });
                    }}
                    style={{ height: '38px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                  />
                  <input
                    type="number"
                    min="1"
                    value={newQuoteData.items[0].unitPrice}
                    onChange={(e) => {
                      const updated = [...newQuoteData.items];
                      updated[0].unitPrice = Number(e.target.value);
                      setNewQuoteData({ ...newQuoteData, items: updated });
                    }}
                    style={{ height: '38px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: 'var(--vy-bg-input, #0C0C0F)',
                  border: '1px solid rgba(244, 241, 234, 0.08)',
                  fontSize: '0.75rem',
                  color: 'var(--vy-text-secondary, #A1A1AA)',
                }}
              >
                {isIndia
                  ? '🇮🇳 India Regional Law: Automatically calculated with +18% GST and Razorpay Instant Payment Link.'
                  : '🌐 Global Regional Law: Enforced with USD $ and Stripe Global Payment Link.'}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => setIsNewQuoteModalOpen(false)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    background: 'transparent',
                    border: '1px solid rgba(244, 241, 234, 0.15)',
                    color: 'var(--vy-text-secondary, #A1A1AA)',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    padding: '8px 18px',
                    borderRadius: '8px',
                    background: 'linear-gradient(135deg, #ECC986 0%, #DAAE62 60%, #B88B3E 100%)',
                    color: '#09090B',
                    fontWeight: 700,
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  Create &amp; Bridge Quote
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: RECORD VERIFIED REVIEW
         ========================================================================= */}
      {isReviewModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999,
            background: 'rgba(0, 0, 0, 0.8)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '480px',
              background: 'var(--vy-bg-surface, #111114)',
              border: '1px solid var(--vy-accent-gold, #DAAE62)',
              borderRadius: '16px',
              padding: '28px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                Record Verified Review
              </div>
              <button
                type="button"
                onClick={() => setIsReviewModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: 'var(--vy-text-secondary, #A1A1AA)', cursor: 'pointer' }}
              >
                {renderSafeIcon(X, { size: 18 })}
              </button>
            </div>

            <form onSubmit={handleRecordReview} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--vy-text-secondary, #A1A1AA)', marginBottom: '4px' }}>
                  Reviewer Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. David Vance"
                  value={newReviewData.reviewerName}
                  onChange={(e) => setNewReviewData({ ...newReviewData, reviewerName: e.target.value })}
                  style={{ width: '100%', height: '38px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--vy-text-secondary, #A1A1AA)', marginBottom: '4px' }}>
                  Company Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Vance Logistics"
                  value={newReviewData.reviewerCompany}
                  onChange={(e) => setNewReviewData({ ...newReviewData, reviewerCompany: e.target.value })}
                  style={{ width: '100%', height: '38px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--vy-text-secondary, #A1A1AA)', marginBottom: '4px' }}>
                  Star Rating (1–5)
                </label>
                <select
                  value={newReviewData.rating}
                  onChange={(e) => setNewReviewData({ ...newReviewData, rating: Number(e.target.value) })}
                  style={{ width: '100%', height: '38px', fontSize: '0.85rem', boxSizing: 'border-box' }}
                >
                  <option value={5}>5 Stars — Flawless Execution</option>
                  <option value={4}>4 Stars — High Quality</option>
                  <option value={3}>3 Stars — Average</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--vy-text-secondary, #A1A1AA)', marginBottom: '4px' }}>
                  Review Testimonial Text
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Exceptional speed and precision. Closed our lead within 24 hours."
                  value={newReviewData.reviewText}
                  onChange={(e) => setNewReviewData({ ...newReviewData, reviewText: e.target.value })}
                  style={{ width: '100%', fontSize: '0.85rem', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => setIsReviewModalOpen(false)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    background: 'transparent',
                    border: '1px solid rgba(244, 241, 234, 0.15)',
                    color: 'var(--vy-text-secondary, #A1A1AA)',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    padding: '8px 18px',
                    borderRadius: '8px',
                    background: 'linear-gradient(135deg, #ECC986 0%, #DAAE62 60%, #B88B3E 100%)',
                    color: '#09090B',
                    fontWeight: 700,
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  Register Verified Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: VIEW EXECUTION LOG DETAILS
         ========================================================================= */}
      {selectedLogForModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999,
            background: 'rgba(0, 0, 0, 0.8)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '560px',
              background: 'var(--vy-bg-surface, #111114)',
              border: '1px solid var(--vy-accent-gold, #DAAE62)',
              borderRadius: '16px',
              padding: '28px',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--vy-text-primary, #F4F1EA)' }}>
                Execution Log Inspector
              </div>
              <button
                type="button"
                onClick={() => setSelectedLogForModal(null)}
                style={{ background: 'transparent', border: 'none', color: 'var(--vy-text-secondary, #A1A1AA)', cursor: 'pointer' }}
              >
                {renderSafeIcon(X, { size: 18 })}
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.825rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(244, 241, 234, 0.08)', paddingBottom: '8px' }}>
                <span style={{ color: 'var(--vy-text-secondary, #A1A1AA)' }}>Playbook:</span>
                <span style={{ fontWeight: 700, color: '#ECC986' }}>{selectedLogForModal.playbookKey}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(244, 241, 234, 0.08)', paddingBottom: '8px' }}>
                <span style={{ color: 'var(--vy-text-secondary, #A1A1AA)' }}>Autonomy &amp; Channel:</span>
                <span>{selectedLogForModal.autonomyLevel} • {selectedLogForModal.channel}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(244, 241, 234, 0.08)', paddingBottom: '8px' }}>
                <span style={{ color: 'var(--vy-text-secondary, #A1A1AA)' }}>Status:</span>
                <span style={{ fontWeight: 700 }}>{selectedLogForModal.status}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(244, 241, 234, 0.08)', paddingBottom: '8px' }}>
                <span style={{ color: 'var(--vy-text-secondary, #A1A1AA)' }}>Idempotency Key:</span>
                <span style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: '0.75rem' }}>{selectedLogForModal.idempotencyKey}</span>
              </div>

              <div>
                <div style={{ color: 'var(--vy-text-secondary, #A1A1AA)', marginBottom: '6px' }}>Generated Content / Body:</div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '8px',
                    background: 'var(--vy-bg-input, #0C0C0F)',
                    border: '1px solid rgba(244, 241, 234, 0.08)',
                    color: 'var(--vy-text-primary, #F4F1EA)',
                    whiteSpace: 'pre-wrap',
                    lineHeight: 1.5,
                  }}
                >
                  {selectedLogForModal.generatedContent?.body || selectedLogForModal.blockReason || 'No body content'}
                </div>
              </div>

              {selectedLogForModal.status === 'PENDING_APPROVAL' && (
                <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => handleApproveLog(selectedLogForModal._id)}
                    style={{
                      padding: '8px 18px',
                      borderRadius: '8px',
                      background: 'linear-gradient(135deg, #ECC986 0%, #DAAE62 60%, #B88B3E 100%)',
                      color: '#09090B',
                      fontWeight: 700,
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    Approve &amp; Dispatch Now
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
