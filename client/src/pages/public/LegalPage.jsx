import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  FileText,
  Lock,
  ArrowRight,
} from 'lucide-react';
import Badge from '../../components/ui/Badge';
import SurfaceCard from '../../components/ui/SurfaceCard';
import SeoHead from '../../components/ui/SeoHead';

export default function LegalPage({
  initialTab = 'privacy', // 'privacy' | 'terms'
  onNavigate,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (onNavigate) {
      onNavigate(tab === 'terms' ? '/terms' : '/privacy');
    }
  };

  const isPrivacy = activeTab === 'privacy';

  return (
    <div>
      <SeoHead
        title={isPrivacy ? 'Privacy Policy & Data Sovereignty | VYUHOX' : 'Terms of Service & Platform Governance | VYUHOX'}
        description={isPrivacy ? 'VYUHOX Privacy Policy: Zero data training on client inputs, AES-256 vault encryption, and workspace isolation.' : 'VYUHOX Terms of Service: Autonomous AI operator obligations, DNC compliance, and compute billing.'}
        canonicalUrl={isPrivacy ? 'https://vyuhox.com/privacy' : 'https://vyuhox.com/terms'}
      />

      {/* Header */}
      <section
        style={{
          padding: '80px 24px 40px 24px',
          textAlign: 'center',
          background: 'radial-gradient(ellipse 80% 50% at 50% -20%, var(--vy-accent-soft), transparent 70%)',
        }}
      >
        <div style={{ maxWidth: '800px', margin: '0 auto' }}>
          <Badge variant="neutral" size="sm" style={{ marginBottom: '16px' }}>
            LEGAL &amp; COMPLIANCE
          </Badge>

          <h1
            style={{
              fontFamily: 'var(--font-display, var(--font-sans))',
              fontSize: 'clamp(2.25rem, 4.5vw, 3.25rem)',
              fontWeight: '800',
              lineHeight: 1.15,
              color: 'var(--vy-text-primary)',
              margin: '0 0 24px 0',
            }}
          >
            {isPrivacy ? 'Privacy Policy & Data Sovereignty' : 'Terms of Platform Service'}
          </h1>

          {/* Sticky Tab Switcher */}
          <div
            style={{
              display: 'inline-flex',
              background: 'var(--vy-bg-subtle)',
              border: '1px solid var(--vy-border-subtle)',
              borderRadius: '8px',
              padding: '3px',
            }}
          >
            <button
              onClick={() => handleTabChange('privacy')}
              style={{
                background: isPrivacy ? 'var(--vy-accent-deep)' : 'transparent',
                color: isPrivacy ? '#FFFFFF' : 'var(--vy-text-secondary)',
                border: 'none',
                borderRadius: '6px',
                padding: '8px 20px',
                fontSize: '0.875rem',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              Privacy Policy
            </button>
            <button
              onClick={() => handleTabChange('terms')}
              style={{
                background: !isPrivacy ? 'var(--vy-accent-deep)' : 'transparent',
                color: !isPrivacy ? '#FFFFFF' : 'var(--vy-text-secondary)',
                border: 'none',
                borderRadius: '6px',
                padding: '8px 20px',
                fontSize: '0.875rem',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              Terms of Service
            </button>
          </div>
        </div>
      </section>

      {/* Main Legal Content Container */}
      <section style={{ padding: '20px 24px 80px 24px', maxWidth: '860px', margin: '0 auto' }}>
        <SurfaceCard variant="base" padding="48px 40px">
          <div style={{ fontSize: '0.8125rem', color: 'var(--vy-text-tertiary)', marginBottom: '24px' }}>
            Effective Date: January 1, 2026 &bull; Version 2.4 Enterprise
          </div>

          {isPrivacy ? (
            /* PRIVACY POLICY CONTENT */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '32px', color: 'var(--vy-text-secondary)', lineHeight: 1.7, fontSize: '0.9375rem' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '12px' }}>
                  1. Zero Model Training Guarantee
                </h3>
                <p>
                  VYUHOX Inc. (&ldquo;VYUHOX&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;) maintains a strict, unconditional data sovereignty policy: <strong>We do not train, fine-tune, or improve any public or shared AI models using your workspace data</strong>. Your scraped contacts, customer communications, voice transcripts, CRM deal histories, and proprietary strategy prompts remain exclusively bound to your tenant workspace.
                </p>
              </div>

              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '12px' }}>
                  2. Tenancy Partitioning & Cryptographic Encryption
                </h3>
                <p>
                  All customer data is partitioned using multi-tenant workspace identifiers enforced at the database abstraction layer. Cross-workspace data queries are blocked by cryptographic verification (<code style={{ color: 'var(--vy-accent-hi)' }}>verifyWorkspaceAccess</code>). Secrets, OAuth tokens (LinkedIn, Meta, Google), and API keys are stored at rest using <strong>AES-256-GCM</strong> authenticated encryption.
                </p>
              </div>

              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '12px' }}>
                  3. Information We Collect
                </h3>
                <p>
                  We process only information required to provide the autonomous GTM platform services:
                </p>
                <ul style={{ paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <li><strong>Account Information:</strong> Name, work email address, encrypted authentication credentials, and workspace name.</li>
                  <li><strong>GTM Data:</strong> Prospect contact records enriched through our waterfall scraper, campaign templates, and CRM pipeline stages.</li>
                  <li><strong>Telephony & Audio:</strong> Audio streams provided for live Sanjaya voice transcription and Maya telephony closing calls (processed ephemerally in volatile memory).</li>
                  <li><strong>Financial & Billing:</strong> Transaction ledger records, compute deposit balances, and payment intent identifiers processed securely via Stripe or Razorpay.</li>
                </ul>
              </div>

              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '12px' }}>
                  4. Sub-Processors & Infrastructure
                </h3>
                <p>
                  VYUHOX engages industry-standard sub-processors to power underlying cloud hosting and utility telephony pipelines: MongoDB Atlas (encrypted database storage), Twilio & Bland.ai (carrier voice and SMS routing), and enterprise LLM inference providers (Google Cloud Vertex / Gemini, OpenAI, Anthropic). All sub-processors operate under strict Business Associate Agreements and Data Processing Addendums.
                </p>
              </div>

              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '12px' }}>
                  5. Data Retention & Deletion Rights
                </h3>
                <p>
                  You retain complete ownership of your data at all times. You may export your leads via authenticated CSV export or trigger complete workspace deletion at any time by contacting <code style={{ color: 'var(--vy-accent-hi)' }}>privacy@vyuhox.com</code>.
                </p>
              </div>
            </div>
          ) : (
            /* TERMS OF SERVICE CONTENT */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '32px', color: 'var(--vy-text-secondary)', lineHeight: 1.7, fontSize: '0.9375rem' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '12px' }}>
                  1. License Grant & Acceptance of Terms
                </h3>
                <p>
                  By creating a workspace or accessing the VYUHOX platform, you agree to these Terms of Service. VYUHOX grants you a non-exclusive, non-transferable, subscription-based license to access and configure autonomous digital employees in accordance with your chosen plan.
                </p>
              </div>

              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '12px' }}>
                  2. Operator Responsibility & Compliance Obligations
                </h3>
                <p>
                  While VYUHOX provides automated DNC (Do-Not-Call) suppression, TCPA guardrails, and carrier A2P 10DLC registration, <strong>you remain the legally recognized sender and operator of your outbound communications</strong>. You agree not to use VYUHOX to dispatch unsolicited spam, illegal promotional schemes, deceptive content, or communications violating local telecom regulations (including TCPA, CAN-SPAM, GDPR, or TRAI).
                </p>
              </div>

              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '12px' }}>
                  3. Compute Wallet & Pay-As-You-Go Billing
                </h3>
                <p>
                  Subscriptions are billed in advance on a recurring monthly or annual basis. Utility compute consumption (such as high-volume telephony minutes, email dispatches, and waterfall enrichment requests beyond included tier allowances) is deducted from your workspace double-entry wallet balance in real-time. Unused utility balances remain credited to your workspace as long as your subscription remains active.
                </p>
              </div>

              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '12px' }}>
                  4. Five-Level Autonomy & Emergency Kill-Switch Governance
                </h3>
                <p>
                  You acknowledge that enabling Level 4 (High Autonomy) or Level 5 (Full Autonomy) delegates execution authority to your AI executives within pre-set spend caps. You retain the ability and obligation to monitor activities and utilize the instant emergency kill switch should you wish to halt operations immediately.
                </p>
              </div>

              <div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '12px' }}>
                  5. Limitation of Liability & SLA
                </h3>
                <p>
                  VYUHOX provides the platform on a commercial enterprise availability standard. In no event shall VYUHOX be liable for indirect, incidental, or consequential damages resulting from lost profits, customer deals, or network outages beyond the amounts paid by you in the 12 months preceding the claim.
                </p>
              </div>
            </div>
          )}
        </SurfaceCard>
      </section>
    </div>
  );
}
