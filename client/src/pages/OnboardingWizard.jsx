import React, { useState, useEffect } from 'react';
import {
  Globe,
  FileText,
  MessageSquare,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  RefreshCw,
  Palette,
  Target,
  Sliders,
  DollarSign,
  Building,
  Upload,
  AlertCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { authStorage } from '../services/authStorage';
import GuidedBusinessOnboarding from '../components/onboarding/GuidedBusinessOnboarding';

export default function OnboardingWizard({
  activeWorkspace,
  socket,
  onComplete = () => {},
}) {
  const [mode, setMode] = useState('URL'); // 'URL' | 'BROCHURE' | 'INTERVIEW'
  const [urlInput, setUrlInput] = useState('');
  const [brochureFile, setBrochureFile] = useState(null);

  // 4-Question Sanjaya Interview state
  const [interviewForm, setInterviewForm] = useState({
    productsAndPricing: '',
    idealBuyerAndCity: '',
    competitiveEdge: '',
    goal90Days: '',
  });

  // Assembly Theater state
  const [isAssembling, setIsAssembling] = useState(false);
  const [assemblyStage, setAssemblyStage] = useState(1);
  const [assemblyLabel, setAssemblyLabel] = useState('Mapping Site & Extracting Pages');
  const [assemblyProgress, setAssemblyProgress] = useState(15);
  const [pagesCrawledCount, setPagesCrawledCount] = useState(0);
  const [crawlEngineUsed, setCrawlEngineUsed] = useState('Smart Built-In DOM Crawler');
  const [extractedBrandKit, setExtractedBrandKit] = useState(null);
  const [assemblyError, setAssemblyError] = useState(null);

  // 60-Second Founder Calibration state
  const [calibrationReady, setCalibrationReady] = useState(false);
  const [calibrating, setCalibrating] = useState(false);
  const [calibrationData, setCalibrationData] = useState({
    targetLocations: ['Mumbai', 'Bangalore', 'Delhi NCR'],
    averageDealValue: 50000,
    targetIcpTitle: 'Chief Commercial Officer',
    primaryValueProposition: '',
  });

  const workspaceId = activeWorkspace?._id || authStorage.getActiveWsId();
  const currencySymbol = activeWorkspace?.currency === 'INR' ? '₹' : '$';

  // Read prefilled URL from localStorage or query if available
  useEffect(() => {
    if (typeof localStorage !== 'undefined') {
      const prefilled = localStorage.getItem('vyuhox_prefill_url');
      if (prefilled) setUrlInput(prefilled);
    }
  }, []);

  // Listen to live Socket.IO assembly events
  useEffect(() => {
    if (!socket || !workspaceId) return;

    const handleAssemblyProgress = (data) => {
      if (data.workspaceId && String(data.workspaceId) !== String(workspaceId)) return;
      if (data.stage) setAssemblyStage(data.stage);
      if (data.label) setAssemblyLabel(data.label);
      if (data.progress) setAssemblyProgress(data.progress);
      if (data.pagesCrawledCount) setPagesCrawledCount(data.pagesCrawledCount);
      if (data.crawlEngine) setCrawlEngineUsed(data.crawlEngine);
      if (data.visualBrandKit) setExtractedBrandKit(data.visualBrandKit);
    };

    socket.on('onboarding:stage', handleAssemblyProgress);
    socket.on('strategy:stage', handleAssemblyProgress);

    return () => {
      socket.off('onboarding:stage', handleAssemblyProgress);
      socket.off('strategy:stage', handleAssemblyProgress);
    };
  }, [socket, workspaceId]);

  const extractCalibrationFromBrain = (brain) => {
    const passes = brain?.strategyPasses;
    if (!passes) return null;
    const pass1 = passes.pass1UnitEconomics;
    const pass2 = passes.pass2BuyerPsychology;
    const rawGeo = pass1?.targetGeography;
    const normalizedLocations = Array.isArray(rawGeo) && rawGeo.length > 0
      ? rawGeo.map((loc) => String(loc).trim()).filter(Boolean)
      : (typeof rawGeo === 'string' && rawGeo.trim()
          ? (rawGeo.includes(',') && !rawGeo.includes('(')
              ? rawGeo.split(',').map((loc) => loc.trim()).filter(Boolean)
              : [rawGeo.trim()])
          : ['Metro Hubs']);

    return {
      targetLocations: normalizedLocations,
      averageDealValue: pass1?.averageDealSize ?? pass1?.averageDealValue ?? (activeWorkspace?.currency === 'INR' ? 50000 : 2500),
      targetIcpTitle:
        pass2?.personas?.[0]?.jobTitles?.[0] ||
        pass2?.personas?.[0]?.personaRole ||
        pass2?.buyerPersonas?.[0]?.jobTitle ||
        'Executive Decision Maker',
      primaryValueProposition: pass1?.businessModel || '',
    };
  };

  // Mode A: Trigger Live Scan
  const handleLaunchScan = async () => {
    if (!urlInput.trim() || !workspaceId) return;
    try {
      setIsAssembling(true);
      setAssemblyError(null);
      setAssemblyProgress(20);
      setAssemblyLabel('1. Mapping Site & Extracting Pages...');
      const res = await api.scanWebsite(workspaceId, urlInput.trim());
      if (res?.success) {
        setAssemblyProgress(100);
        setAssemblyLabel('5. Ground Truth Assembled');
        if (res.brain?.visualBrandKit) {
          setExtractedBrandKit(res.brain.visualBrandKit);
        }
        const extracted = extractCalibrationFromBrain(res.brain);
        if (extracted) setCalibrationData(extracted);
        setCalibrationReady(true);
      } else {
        setAssemblyError(res?.message || 'Synthesis encountered an issue. Please retry.');
      }
    } catch (err) {
      setAssemblyError(err.message || 'Scanning service error.');
    } finally {
      setIsAssembling(false);
    }
  };

  // Mode B: Upload Brochure PDF
  const handleUploadBrochure = async () => {
    if (!brochureFile || !workspaceId) return;
    try {
      setIsAssembling(true);
      setAssemblyError(null);
      setAssemblyLabel('Extracting Document Text & Synthesizing 4-Pass Brain...');
      const formData = new FormData();
      formData.append('brochure', brochureFile);
      const res = await api.onboardBrochure(formData, workspaceId);
      if (res?.success) {
        const extracted = extractCalibrationFromBrain(res.brain);
        if (extracted) setCalibrationData(extracted);
        setCalibrationReady(true);
        if (res.brain?.visualBrandKit) setExtractedBrandKit(res.brain.visualBrandKit);
      } else {
        setAssemblyError(res?.message || 'Brochure ingestion failed.');
      }
    } catch (err) {
      setAssemblyError(err.message || 'Brochure upload error.');
    } finally {
      setIsAssembling(false);
    }
  };

  // Mode C: Submit Sanjaya 4-Question Interview
  const handleCompleteInterview = async () => {
    if (!workspaceId) return;
    try {
      setIsAssembling(true);
      setAssemblyError(null);
      setAssemblyLabel('Ingesting Sanjaya Co-Founder Interview & Building Brain...');
      const res = await api.onboardInterview(interviewForm, workspaceId);
      if (res?.success) {
        const extracted = extractCalibrationFromBrain(res.brain);
        if (extracted) setCalibrationData(extracted);
        setCalibrationReady(true);
        if (res.brain?.visualBrandKit) setExtractedBrandKit(res.brain.visualBrandKit);
      } else {
        setAssemblyError(res?.message || 'Interview submission failed.');
      }
    } catch (err) {
      setAssemblyError(err.message || 'Interview submission error.');
    } finally {
      setIsAssembling(false);
    }
  };

  // 60-Second Founder Calibration Submission
  const handleConfirmCalibration = async () => {
    if (!workspaceId) return;
    try {
      setCalibrating(true);
      const res = await api.calibrateStrategy(calibrationData, workspaceId);
      if (res?.success) {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('vyuhox_prefill_url');
        }
        onComplete(res.workspace || activeWorkspace);
      } else {
        setAssemblyError(res?.message || 'Calibration save failed.');
      }
    } catch (err) {
      setAssemblyError(err.message || 'Error saving calibration.');
    } finally {
      setCalibrating(false);
    }
  };

  return (
    <div
      style={{
        maxWidth: '900px',
        margin: '0 auto',
        padding: '32px 20px',
        color: 'var(--vy-text-primary)',
      }}
    >
      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '32px' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '4px 12px',
            borderRadius: '9999px',
            background: 'var(--vy-accent-soft)',
            border: '1px solid var(--vy-border-accent)',
            color: 'var(--vy-accent-hi)',
            fontSize: '0.78rem',
            fontWeight: '800',
            marginBottom: '12px',
          }}
        >
          <Sparkles size={14} /> 6-Stage Autonomous Customer Experience
        </div>
        <h1
          style={{
            fontSize: '2rem',
            fontWeight: '800',
            letterSpacing: '-0.03em',
            margin: '0 0 8px 0',
            color: 'var(--vy-text-primary)',
          }}
        >
          Deploy Your Autonomous Enterprise Brain
        </h1>
        <p style={{ fontSize: '0.9rem', color: 'var(--vy-text-secondary)', maxWidth: '640px', margin: '0 auto' }}>
          Zero manual prompt engineering. Our deep multi-page crawler, visual extractor, and 4-pass intelligence pipeline ground your digital workforce in minutes.
        </p>
      </div>

      {/* Mode Selector Tabs (Visible before calibration) */}
      {!calibrationReady && !isAssembling && (
        <div
          style={{
            display: 'flex',
            background: 'var(--vy-bg-surface)',
            borderRadius: '12px',
            padding: '6px',
            border: '1px solid var(--vy-border-subtle)',
            marginBottom: '28px',
            gap: '8px',
          }}
        >
          <button
            type="button"
            onClick={() => setMode('URL')}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '12px',
              borderRadius: '8px',
              background: mode === 'URL' ? 'var(--vy-accent-soft)' : 'transparent',
              border: mode === 'URL' ? '1px solid var(--vy-accent-primary)' : 'none',
              color: mode === 'URL' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
              fontSize: '0.85rem',
              fontWeight: '700',
              cursor: 'pointer',
            }}
          >
            <Globe size={16} /> 10-Page Web &amp; JS Crawler
          </button>

          <button
            type="button"
            onClick={() => setMode('BROCHURE')}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '12px',
              borderRadius: '8px',
              background: mode === 'BROCHURE' ? 'var(--vy-accent-soft)' : 'transparent',
              border: mode === 'BROCHURE' ? '1px solid var(--vy-accent-primary)' : 'none',
              color: mode === 'BROCHURE' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
              fontSize: '0.85rem',
              fontWeight: '700',
              cursor: 'pointer',
            }}
          >
            <FileText size={16} /> Pitch Deck / PDF Brochure
          </button>

          <button
            type="button"
            onClick={() => setMode('INTERVIEW')}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '12px',
              borderRadius: '8px',
              background: mode === 'INTERVIEW' ? 'var(--vy-accent-soft)' : 'transparent',
              border: mode === 'INTERVIEW' ? '1px solid var(--vy-accent-primary)' : 'none',
              color: mode === 'INTERVIEW' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
              fontSize: '0.85rem',
              fontWeight: '700',
              cursor: 'pointer',
            }}
          >
            <MessageSquare size={16} /> 4-Question Sanjaya Interview
          </button>

          <button
            type="button"
            onClick={() => setMode('GUIDED')}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '12px',
              borderRadius: '8px',
              background: mode === 'GUIDED' ? 'var(--vy-accent-soft)' : 'transparent',
              border: mode === 'GUIDED' ? '1px solid var(--vy-accent-primary)' : 'none',
              color: mode === 'GUIDED' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
              fontSize: '0.85rem',
              fontWeight: '700',
              cursor: 'pointer',
            }}
          >
            <Building size={16} /> Guided Profile Setup
          </button>
        </div>
      )}

      {!calibrationReady && !isAssembling && mode === 'GUIDED' && (
        <div
          style={{
            background: 'var(--vy-bg-surface)',
            border: '1px solid var(--vy-border-subtle)',
            borderRadius: '16px',
            padding: '24px',
            marginBottom: '28px',
          }}
        >
          <GuidedBusinessOnboarding
            activeWorkspace={activeWorkspace}
            onComplete={(res) => {
              if (typeof onComplete === 'function') onComplete(res);
            }}
          />
        </div>
      )}

      {/* Assembly Error Display */}
      {assemblyError && (
        <div
          style={{
            background: 'rgba(229, 72, 77, 0.12)',
            border: '1px solid rgba(229, 72, 77, 0.3)',
            borderRadius: '10px',
            padding: '12px 16px',
            color: '#E5484D',
            fontSize: '0.82rem',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '20px',
          }}
        >
          <AlertCircle size={16} />
          {assemblyError}
        </div>
      )}

      {/* Live Assembly Theater View */}
      {isAssembling && (
        <div
          style={{
            background: 'var(--vy-bg-surface)',
            border: '1px solid var(--vy-border-accent)',
            borderRadius: '16px',
            padding: '32px 24px',
            textAlign: 'center',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.7)',
            marginBottom: '32px',
          }}
        >
          <div style={{ display: 'inline-flex', marginBottom: '16px' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                background: 'var(--vy-accent-soft)',
                border: '1px solid var(--vy-accent-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <RefreshCw size={24} color='var(--vy-accent-primary)' className="spin" />
            </div>
          </div>

          <h3 style={{ margin: '0 0 8px 0', fontSize: '1.25rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
            Live Socket.IO Assembly Theater
          </h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--vy-text-secondary)', margin: '0 0 24px 0' }}>
            {assemblyLabel}
          </p>

          {/* Progress Bar */}
          <div
            style={{
              height: '8px',
              borderRadius: '4px',
              background: 'var(--vy-bg-elevated)',
              overflow: 'hidden',
              marginBottom: '24px',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${assemblyProgress}%`,
                background: 'var(--vy-cta-gradient)',
                transition: 'width 0.4s ease',
              }}
            />
          </div>

          {/* Real Live Telemetry Badges */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: '16px',
              flexWrap: 'wrap',
            }}
          >
            <div
              style={{
                background: 'var(--vy-bg-input)',
                borderRadius: '8px',
                padding: '8px 14px',
                border: '1px solid var(--vy-border-subtle)',
                fontSize: '0.78rem',
              }}
            >
              <span style={{ color: 'var(--vy-text-tertiary)' }}>Pages Crawled: </span>
              <strong style={{ color: '#22C58B' }}>{pagesCrawledCount || 1} / 10</strong>
            </div>

            <div
              style={{
                background: 'var(--vy-bg-input)',
                borderRadius: '8px',
                padding: '8px 14px',
                border: '1px solid var(--vy-border-subtle)',
                fontSize: '0.78rem',
              }}
            >
              <span style={{ color: 'var(--vy-text-tertiary)' }}>Crawl Engine: </span>
              <strong style={{ color: 'var(--vy-accent-primary)' }}>{crawlEngineUsed}</strong>
            </div>

            {extractedBrandKit?.colors && (
              <div
                style={{
                  background: 'var(--vy-bg-input)',
                  borderRadius: '8px',
                  padding: '8px 14px',
                  border: '1px solid var(--vy-border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.78rem',
                }}
              >
                <span style={{ color: 'var(--vy-text-tertiary)' }}>Brand Swatches: </span>
                {extractedBrandKit.colors.slice(0, 3).map((c, i) => (
                  <div
                    key={i}
                    style={{
                      width: '14px',
                      height: '14px',
                      borderRadius: '3px',
                      background: c,
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mode A: URL Crawl Input */}
      {!calibrationReady && !isAssembling && mode === 'URL' && (
        <div
          style={{
            background: 'var(--vy-bg-surface)',
            border: '1px solid var(--vy-border-accent)',
            borderRadius: '16px',
            padding: '24px',
          }}
        >
          <label style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--vy-text-primary)', display: 'block', marginBottom: '8px' }}>
            Company or Storefront Website URL
          </label>
          <div style={{ display: 'flex', gap: '10px' }}>
            <input
              type="text"
              placeholder="https://example.com"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              style={{
                flex: 1,
                background: 'var(--vy-bg-input)',
                border: '1px solid var(--vy-border-subtle)',
                borderRadius: '8px',
                padding: '10px 14px',
                color: 'var(--vy-text-primary)',
                fontSize: '0.9rem',
              }}
            />
            <button
              type="button"
              onClick={handleLaunchScan}
              disabled={!urlInput.trim()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 22px',
                borderRadius: '8px',
                background: 'var(--vy-cta-gradient)',
                border: 'none',
                color: 'var(--vy-on-accent)',
                fontSize: '0.85rem',
                fontWeight: '800',
                cursor: urlInput.trim() ? 'pointer' : 'not-allowed',
                opacity: urlInput.trim() ? 1 : 0.6,
              }}
            >
              <Sparkles size={16} /> Launch Deep Crawl
            </button>
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginTop: '8px' }}>
            Scans up to 10 high-signal pages with automatic Jina Reader &amp; Firecrawl SPA fallback.
          </div>
        </div>
      )}

      {/* Mode B: PDF Brochure Upload */}
      {!calibrationReady && !isAssembling && mode === 'BROCHURE' && (
        <div
          style={{
            background: 'var(--vy-bg-surface)',
            border: '1px solid var(--vy-border-accent)',
            borderRadius: '16px',
            padding: '24px',
            textAlign: 'center',
          }}
        >
          <input
            type="file"
            accept=".pdf"
            id="brochureUploadInput"
            onChange={(e) => setBrochureFile(e.target.files[0])}
            style={{ display: 'none' }}
          />
          <label
            htmlFor="brochureUploadInput"
            style={{
              display: 'block',
              border: '2px dashed var(--vy-border-accent)',
              borderRadius: '12px',
              padding: '36px 20px',
              cursor: 'pointer',
              marginBottom: '16px',
            }}
          >
            <Upload size={32} color='var(--vy-accent-primary)' style={{ margin: '0 auto 12px auto' }} />
            <div style={{ fontSize: '0.95rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
              {brochureFile ? brochureFile.name : 'Upload Company Brochure or Pitch Deck (PDF)'}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', marginTop: '4px' }}>
              Server-side text stream extraction feeds directly into 4-Pass Strategy Brain
            </div>
          </label>

          <button
            type="button"
            onClick={handleUploadBrochure}
            disabled={!brochureFile}
            style={{
              padding: '10px 24px',
              borderRadius: '8px',
              background: 'var(--vy-cta-gradient)',
              border: 'none',
              color: 'var(--vy-on-accent)',
              fontSize: '0.85rem',
              fontWeight: '800',
              cursor: brochureFile ? 'pointer' : 'not-allowed',
              opacity: brochureFile ? 1 : 0.6,
            }}
          >
            Synthesize Brain from PDF &rarr;
          </button>
        </div>
      )}

      {/* Mode C: 4-Question Sanjaya Interview */}
      {!calibrationReady && !isAssembling && mode === 'INTERVIEW' && (
        <div
          style={{
            background: 'var(--vy-bg-surface)',
            border: '1px solid var(--vy-border-accent)',
            borderRadius: '16px',
            padding: '24px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: '700', color: 'var(--vy-accent-hi)', display: 'block', marginBottom: '6px' }}>
                1. What do you sell &amp; what is your typical deal price in {currencySymbol}?
              </label>
              <input
                type="text"
                placeholder="e.g. Industrial IoT sensors at ₹45,000 / unit or $600 / kit"
                value={interviewForm.productsAndPricing}
                onChange={(e) => setInterviewForm((prev) => ({ ...prev, productsAndPricing: e.target.value }))}
                style={{
                  width: '100%',
                  background: 'var(--vy-bg-input)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.85rem',
                }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: '700', color: 'var(--vy-accent-hi)', display: 'block', marginBottom: '6px' }}>
                2. Who is your ideal buyer persona &amp; target city/region?
              </label>
              <input
                type="text"
                placeholder="e.g. Plant Managers & Procurement Directors across Pune, Gujarat & Chennai"
                value={interviewForm.idealBuyerAndCity}
                onChange={(e) => setInterviewForm((prev) => ({ ...prev, idealBuyerAndCity: e.target.value }))}
                style={{
                  width: '100%',
                  background: 'var(--vy-bg-input)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.85rem',
                }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: '700', color: 'var(--vy-accent-hi)', display: 'block', marginBottom: '6px' }}>
                3. What makes you 10x better than existing alternatives?
              </label>
              <input
                type="text"
                placeholder="e.g. Zero retrofitting downtime and 48-hour calibration guarantee"
                value={interviewForm.competitiveEdge}
                onChange={(e) => setInterviewForm((prev) => ({ ...prev, competitiveEdge: e.target.value }))}
                style={{
                  width: '100%',
                  background: 'var(--vy-bg-input)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.85rem',
                }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: '700', color: 'var(--vy-accent-hi)', display: 'block', marginBottom: '6px' }}>
                4. What is your #1 business goal over the next 90 days?
              </label>
              <input
                type="text"
                placeholder="e.g. Close 15 new enterprise procurement contracts"
                value={interviewForm.goal90Days}
                onChange={(e) => setInterviewForm((prev) => ({ ...prev, goal90Days: e.target.value }))}
                style={{
                  width: '100%',
                  background: 'var(--vy-bg-input)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '8px',
                  padding: '8px 12px',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.85rem',
                }}
              />
            </div>

            <button
              type="button"
              onClick={handleCompleteInterview}
              disabled={!interviewForm.productsAndPricing || !interviewForm.idealBuyerAndCity}
              style={{
                marginTop: '8px',
                padding: '10px 24px',
                borderRadius: '8px',
                background: 'var(--vy-cta-gradient)',
                border: 'none',
                color: 'var(--vy-on-accent)',
                fontSize: '0.85rem',
                fontWeight: '800',
                cursor: interviewForm.productsAndPricing && interviewForm.idealBuyerAndCity ? 'pointer' : 'not-allowed',
                opacity: interviewForm.productsAndPricing && interviewForm.idealBuyerAndCity ? 1 : 0.6,
              }}
            >
              Generate Strategy Brain &rarr;
            </button>
          </div>
        </div>
      )}

      {/* Stage 4: 60-Second Founder Calibration Card */}
      {calibrationReady && (
        <div
          style={{
            background: 'var(--vy-bg-surface)',
            border: '1px solid var(--vy-border-accent)',
            borderRadius: '16px',
            padding: '28px',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.8)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <CheckCircle2 size={24} color="#22C58B" />
            <div>
              <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                60-Second Founder Calibration
              </h3>
              <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)' }}>
                Review and confirm AI-discovered ground truth to lock target presets across all 6 agents.
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginBottom: '24px' }}>
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                TARGET CITIES / TERRITORIES
              </label>
              <input
                type="text"
                value={Array.isArray(calibrationData.targetLocations) ? calibrationData.targetLocations.join(', ') : calibrationData.targetLocations}
                onChange={(e) => {
                  const val = e.target.value;
                  // Split commas only outside parentheses so values like "Global (US, UK & Europe)" remain intact
                  const parsed = val
                    .split(/,(?![^(]*\))/)
                    .map((s) => s.trim())
                    .filter(Boolean);
                  setCalibrationData((prev) => ({ ...prev, targetLocations: parsed.length > 0 ? parsed : [val] }));
                }}
                style={{
                  width: '100%',
                  background: 'var(--vy-bg-input)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '6px',
                  padding: '8px 10px',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.85rem',
                }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                AVERAGE DEAL SIZE ({currencySymbol})
              </label>
              <input
                type="number"
                value={calibrationData.averageDealValue}
                onChange={(e) => setCalibrationData((prev) => ({ ...prev, averageDealValue: parseFloat(e.target.value) || 0 }))}
                style={{
                  width: '100%',
                  background: 'var(--vy-bg-input)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '6px',
                  padding: '8px 10px',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.85rem',
                }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--vy-text-tertiary)', fontWeight: '700', display: 'block', marginBottom: '4px' }}>
                PRIMARY BUYER DECISION-MAKER TITLE
              </label>
              <input
                type="text"
                value={calibrationData.targetIcpTitle}
                onChange={(e) => setCalibrationData((prev) => ({ ...prev, targetIcpTitle: e.target.value }))}
                style={{
                  width: '100%',
                  background: 'var(--vy-bg-input)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '6px',
                  padding: '8px 10px',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.85rem',
                }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleConfirmCalibration}
            disabled={calibrating}
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '8px',
              background: 'var(--vy-cta-gradient)',
              border: 'none',
              color: 'var(--vy-on-accent)',
              fontSize: '0.9rem',
              fontWeight: '800',
              cursor: calibrating ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
            }}
          >
            <ShieldCheck size={18} />
            {calibrating ? 'Locking Ground Truth...' : 'Lock Ground Truth & Enter Workspace \u2192'}
          </button>
        </div>
      )}
    </div>
  );
}
