import React, { useState } from 'react';
import {
  Mail,
  Building,
  Phone,
  MessageSquare,
  ShieldCheck,
  CheckCircle2,
  Clock,
  ArrowRight,
  Globe,
  Sparkles,
  Search,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import SurfaceCard from '../../components/ui/SurfaceCard';
import SectionHeader from '../../components/ui/SectionHeader';
import SeoHead from '../../components/ui/SeoHead';
import { api } from '../../services/api';

export default function ContactPage({
  onNavigate,
  onAuthNavigate,
}) {
  const handleNav = (path) => {
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    if (onNavigate) onNavigate(path);
  };

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    company: '',
    teamSize: '6-25',
    primaryInterest: 'Multi-Agent Autonomous Team',
    message: '',
  });

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submittedRef, setSubmittedRef] = useState(null);

  const [lookupRef, setLookupRef] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState(null);
  const [lookupResult, setLookupResult] = useState(null);

  const validate = () => {
    const errs = {};
    if (!formData.fullName.trim()) errs.fullName = 'Full name is required';
    if (!formData.email.trim() || !/\S+@\S+\.\S+/.test(formData.email)) {
      errs.email = 'Valid business email is required';
    }
    if (!formData.company.trim()) errs.company = 'Company name is required';
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    setSubmitError(null);
    setSubmitting(true);

    try {
      const res = await api.submitPublicContact(formData);
      if (res?.success) {
        setSubmitted(true);
        setSubmittedRef(res.referenceCode || null);
        if (res.referenceCode) setLookupRef(res.referenceCode);
        if (formData.email) setLookupEmail(formData.email);
      } else {
        setSubmitError(res?.message || 'Unable to submit inquiry right now. Please retry.');
      }
    } catch (err) {
      setSubmitError(err?.message || 'Network error while submitting inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <SeoHead
        title="Contact Sales & Schedule Executive Demo | VYUHOX"
        description="Connect with VYUHOX enterprise architects to schedule an autonomous GTM platform demonstration, agency partnership, or custom deployment."
        canonicalUrl="https://vyuhox.com/contact"
      />

      {/* Header */}
      <section
        style={{
          padding: '80px 24px 40px 24px',
          textAlign: 'center',
          background: 'radial-gradient(ellipse 80% 50% at 50% -20%, var(--vy-accent-soft), transparent 70%)',
        }}
      >
        <div style={{ maxWidth: '780px', margin: '0 auto' }}>
          <Badge variant="gold" size="md" dot pulsing style={{ marginBottom: '16px' }}>
            ENTERPRISE ARCHITECTURE TEAM
          </Badge>

          <h1
            style={{
              fontFamily: 'var(--font-display, var(--font-sans))',
              fontSize: 'clamp(2.5rem, 5vw, 3.5rem)',
              fontWeight: '800',
              lineHeight: 1.1,
              letterSpacing: '-0.03em',
              color: 'var(--vy-text-primary)',
              margin: '0 0 16px 0',
            }}
          >
            Schedule an{' '}
            <span
              style={{
                background: 'var(--vy-cta-gradient)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Executive Demo
            </span>
          </h1>

          <p style={{ fontSize: '1.05rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, margin: '0 auto' }}>
            Speak with an enterprise solutions architect about migrating your GTM operations to an autonomous multi-agent workforce.
          </p>
        </div>
      </section>

      {/* Split Form & Details Grid */}
      <section style={{ padding: '20px 24px 80px 24px', maxWidth: '1100px', margin: '0 auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '36px' }}>
          {/* Left: Contact / Demo Form */}
          <SurfaceCard variant="elevated" padding="36px" glow>
            {submitted ? (
              <div style={{ textAlign: 'center', padding: '40px 10px' }}>
                <div
                  style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '50%',
                    background: 'rgba(16, 185, 129, 0.15)',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 20px auto',
                  }}
                >
                  <CheckCircle2 size={32} color="#10B981" />
                </div>

                <h3 style={{ fontSize: '1.5rem', fontWeight: '800', color: 'var(--vy-text-primary)', marginBottom: '12px' }}>
                  Demo Request Received
                </h3>

                <p style={{ fontSize: '0.95rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, marginBottom: '24px' }}>
                  Thank you, <strong>{formData.fullName}</strong>. An enterprise solutions architect will review your company requirements and contact you at <strong>{formData.email}</strong> within 4 business hours.
                </p>

                {submittedRef && (
                  <div style={{ display: 'inline-block', padding: '8px 14px', borderRadius: '8px', background: 'var(--vy-bg-subtle)', border: '1px solid var(--vy-border-subtle)', fontSize: '0.85rem', fontWeight: '700', color: 'var(--vy-accent-primary)', marginBottom: '20px' }}>
                    Reference ID: {submittedRef}
                  </div>
                )}

                <div>
                  <Button variant="secondary" size="md" onClick={() => setSubmitted(false)}>
                    Send Another Inquiry
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', margin: 0 }}>
                  Tell us about your organization
                </h3>
                {submitError && (
                  <div style={{ padding: '10px 14px', borderRadius: '8px', background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#FCA5A5', fontSize: '0.82rem' }}>
                    {submitError}
                  </div>
                )}

                {/* Full Name */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: '600', color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="e.g. Sarah Connor"
                    style={{
                      width: '100%',
                      background: 'var(--vy-bg-subtle)',
                      border: errors.fullName ? '1px solid #EF4444' : '1px solid var(--vy-border-subtle)',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.875rem',
                      outline: 'none',
                    }}
                  />
                  {errors.fullName && <span style={{ fontSize: '0.75rem', color: '#EF4444', marginTop: '4px', display: 'block' }}>{errors.fullName}</span>}
                </div>

                {/* Work Email */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: '600', color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                    Work Email *
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="sarah@company.com"
                    style={{
                      width: '100%',
                      background: 'var(--vy-bg-subtle)',
                      border: errors.email ? '1px solid #EF4444' : '1px solid var(--vy-border-subtle)',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.875rem',
                      outline: 'none',
                    }}
                  />
                  {errors.email && <span style={{ fontSize: '0.75rem', color: '#EF4444', marginTop: '4px', display: 'block' }}>{errors.email}</span>}
                </div>

                {/* Company Name & Team Size */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: '600', color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                      Company Name *
                    </label>
                    <input
                      type="text"
                      value={formData.company}
                      onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                      placeholder="Acme Corp"
                      style={{
                        width: '100%',
                        background: 'var(--vy-bg-subtle)',
                        border: errors.company ? '1px solid #EF4444' : '1px solid var(--vy-border-subtle)',
                        borderRadius: '8px',
                        padding: '10px 14px',
                        color: 'var(--vy-text-primary)',
                        fontSize: '0.875rem',
                        outline: 'none',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: '600', color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                      Team Size
                    </label>
                    <select
                      value={formData.teamSize}
                      onChange={(e) => setFormData({ ...formData, teamSize: e.target.value })}
                      style={{
                        width: '100%',
                        background: 'var(--vy-bg-surface)',
                        border: '1px solid var(--vy-border-subtle)',
                        borderRadius: '8px',
                        padding: '10px 14px',
                        color: 'var(--vy-text-primary)',
                        fontSize: '0.875rem',
                        outline: 'none',
                      }}
                    >
                      <option value="1-5">1-5 Employees</option>
                      <option value="6-25">6-25 Employees</option>
                      <option value="26-100">26-100 Employees</option>
                      <option value="100+">100+ Employees</option>
                    </select>
                  </div>
                </div>

                {/* Primary Interest */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: '600', color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                    Primary Objective
                  </label>
                  <select
                    value={formData.primaryInterest}
                    onChange={(e) => setFormData({ ...formData, primaryInterest: e.target.value })}
                    style={{
                      width: '100%',
                      background: 'var(--vy-bg-surface)',
                      border: '1px solid var(--vy-border-subtle)',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.875rem',
                      outline: 'none',
                    }}
                  >
                    <option value="Multi-Agent Autonomous Team">Full Multi-Agent Autonomous Team</option>
                    <option value="Sanjaya Multilingual Voice">Sanjaya Multilingual Voice Co-Founder</option>
                    <option value="Agency Reseller">Agency Reseller / Multi-Client Workspaces</option>
                    <option value="Enterprise Custom Deployment">Custom On-Prem / Enterprise VPC</option>
                  </select>
                </div>

                {/* Message */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: '600', color: 'var(--vy-text-secondary)', marginBottom: '6px' }}>
                    Notes or Questions (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="Tell us about your current monthly lead volume or sales hurdles..."
                    style={{
                      width: '100%',
                      background: 'var(--vy-bg-subtle)',
                      border: '1px solid var(--vy-border-subtle)',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      color: 'var(--vy-text-primary)',
                      fontSize: '0.875rem',
                      outline: 'none',
                      resize: 'vertical',
                    }}
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={submitting}
                  style={{ width: '100%', marginTop: '8px' }}
                >
                  Request Executive Architecture Demo
                </Button>
              </form>
            )}
          </SurfaceCard>

          {/* Right: Direct Contact & SLA Badges */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <SurfaceCard variant="base" padding="28px">
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '16px' }}>
                Direct Communication Channels
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                  <Mail size={18} color='var(--vy-accent-hi)' style={{ marginTop: '2px' }} />
                  <div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase' }}>Enterprise Sales</div>
                    <div style={{ fontSize: '0.9375rem', color: 'var(--vy-text-primary)', fontWeight: '600' }}>enterprise@vyuhox.com</div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                  <ShieldCheck size={18} color="#10B981" style={{ marginTop: '2px' }} />
                  <div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase' }}>Security & Audit</div>
                    <div style={{ fontSize: '0.9375rem', color: 'var(--vy-text-primary)', fontWeight: '600' }}>security@vyuhox.com</div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                  <Clock size={18} color="#F59E0B" style={{ marginTop: '2px' }} />
                  <div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--vy-text-secondary)', textTransform: 'uppercase' }}>Guaranteed SLA Response</div>
                    <div style={{ fontSize: '0.9375rem', color: 'var(--vy-text-primary)', fontWeight: '600' }}>&lt; 4 Hours for Enterprise Inquiries</div>
                  </div>
                </div>
              </div>
            </SurfaceCard>

            <SurfaceCard variant="base" padding="28px">
              <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--vy-text-primary)', marginBottom: '12px' }}>
                Corporate Presence
              </h3>
              <p style={{ fontSize: '0.875rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6, margin: '0 0 16px 0' }}>
                Operating globally with development and enterprise delivery hubs in Bangalore, India and San Francisco, California.
              </p>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <Badge variant="neutral" size="sm">
                  Global Cloud Infrastructure
                </Badge>
                <Badge variant="neutral" size="sm">
                  24/7 Monitoring
                </Badge>
              </div>
            </SurfaceCard>

            <SurfaceCard variant="base" padding="28px">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <Search size={18} style={{ color: 'var(--vy-accent-primary)' }} />
                <h3 style={{ fontSize: '1.15rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>
                  Track Ticket / Inquiry Status
                </h3>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--vy-text-secondary)', lineHeight: 1.5, marginBottom: '14px' }}>
                Non-logged-in verification: enter both your reference code (e.g. <code>INQ-...</code> or <code>VYX-...</code>) and submitted email.
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setLookupError(null);
                  setLookupResult(null);
                  if (!lookupRef.trim() || !lookupEmail.trim()) {
                    setLookupError('Enter both reference ID and matching email.');
                    return;
                  }
                  setLookupLoading(true);
                  try {
                    const res = await api.lookupPublicSupportTicket(lookupRef.trim(), lookupEmail.trim());
                    if (res?.success && res?.record) {
                      setLookupResult(res.record);
                    } else {
                      setLookupError(res?.message || 'No matching ticket or inquiry found.');
                    }
                  } catch {
                    setLookupError('Lookup failed. Please retry.');
                  } finally {
                    setLookupLoading(false);
                  }
                }}
                style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
              >
                <input
                  type="text"
                  value={lookupRef}
                  onChange={(e) => setLookupRef(e.target.value)}
                  placeholder="Reference ID (e.g. INQ-123456)"
                  style={{
                    width: '100%',
                    background: 'var(--vy-bg-subtle)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '8px',
                    padding: '9px 12px',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.85rem',
                    outline: 'none',
                  }}
                />
                <input
                  type="email"
                  value={lookupEmail}
                  onChange={(e) => setLookupEmail(e.target.value)}
                  placeholder="Submitted email address"
                  style={{
                    width: '100%',
                    background: 'var(--vy-bg-subtle)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '8px',
                    padding: '9px 12px',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.85rem',
                    outline: 'none',
                  }}
                />
                <Button type="submit" variant="secondary" size="sm" disabled={lookupLoading}>
                  {lookupLoading ? 'Checking...' : 'Check Status'}
                </Button>
              </form>
              {lookupError && (
                <div style={{ marginTop: '10px', fontSize: '0.8rem', color: '#EF4444' }}>
                  {lookupError}
                </div>
              )}
              {lookupResult && (
                <div style={{ marginTop: '12px', padding: '12px', borderRadius: '8px', background: 'var(--vy-bg-subtle)', border: '1px solid var(--vy-border-subtle)', fontSize: '0.8rem', color: 'var(--vy-text-secondary)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: 'var(--vy-text-primary)' }}>{lookupResult.referenceCode}</strong>
                    <Badge variant="accent">{lookupResult.status}</Badge>
                  </div>
                  {lookupResult.subject && <div>Topic: {lookupResult.subject}</div>}
                  {lookupResult.updatedAt && (
                    <div>Updated: {new Date(lookupResult.updatedAt).toLocaleString()}</div>
                  )}
                </div>
              )}
            </SurfaceCard>
          </div>
        </div>
      </section>
    </div>
  );
}
