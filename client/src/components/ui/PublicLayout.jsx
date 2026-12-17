import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  ChevronDown,
  Menu,
  X,
  ShieldCheck,
  Cpu,
  Database,
  Share2,
  TrendingUp,
  PhoneCall,
  Search,
  ExternalLink,
  ArrowRight,
  Globe,
  Lock,
} from 'lucide-react';
import Button from './Button';
import Badge from './Badge';
import VyuhaBrandMark from './VyuhaBrandMark';
import ThemeSwitcherPill from './ThemeSwitcherPill';
import { renderSafeIcon } from './renderSafeIcon';

export default function PublicLayout({
  children,
  currency = 'INR',
  setCurrency,
  exchangeRate = null,
  onNavigate,
  onAuthNavigate,
  activePath = '/',
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [platformMenuOpen, setPlatformMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const platformMenuRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close menus on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (platformMenuRef.current && !platformMenuRef.current.contains(e.target)) {
        setPlatformMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleNav = (path) => {
    setMobileMenuOpen(false);
    setPlatformMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (onNavigate) {
      onNavigate(path);
    }
  };

  const handleAuth = (mode) => {
    setMobileMenuOpen(false);
    setPlatformMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (onAuthNavigate) {
      onAuthNavigate(mode);
    } else if (onNavigate) {
      onNavigate(mode === 'signup' ? '/signup' : '/login');
    }
  };

  const platformItems = [
    {
      title: 'Waterfall Lead Scraper',
      desc: 'B2B waterfall enrichment across Google Maps, LinkedIn & directories',
      icon: Database,
      anchor: 'scraper',
    },
    {
      title: 'AI-Native Autonomous CRM',
      desc: 'Smart pipeline, sentiment tagging & dynamic stage progression',
      icon: Cpu,
      anchor: 'crm',
    },
    {
      title: 'Social Media & Content Studio',
      desc: 'Multi-platform social content generation & automated publishing',
      icon: Share2,
      anchor: 'social',
    },
    {
      title: 'Autonomous Paid Ads Optimizer',
      desc: 'Continuous ROAS optimization, budget reallocation & ad creative',
      icon: TrendingUp,
      anchor: 'ads',
    },
    {
      title: 'Omnichannel & Maya Voice Closer',
      desc: 'Inbound/outbound conversational AI over Phone, WhatsApp & Email',
      icon: PhoneCall,
      anchor: 'omnichannel',
    },
    {
      title: 'SEO & AEO Visibility Engine',
      desc: 'Algorithmic search & answer-engine ranking with structured data',
      icon: Search,
      anchor: 'seo',
    },
  ];

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--vy-bg-canvas)',
        color: 'var(--vy-text-primary)',
        fontFamily: 'var(--font-sans, inherit)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* 1. Architectural Status Ribbon */}
      <div
        style={{
          background: 'var(--vy-bg-surface)',
          borderBottom: '1px solid var(--vy-border-subtle)',
          padding: '8px 16px',
          fontSize: '0.75rem',
          fontWeight: '500',
          textAlign: 'center',
          color: 'var(--vy-text-secondary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        <Badge variant="gold" size="sm" dot pulsing>
          VYUHOX AUTONOMOUS REVENUE OS
        </Badge>
        <span>
          Multilingual Sanjaya Voice Co-Founder, 7-Channel Omnichannel Inbox &amp; 4-Platform Paid Growth Engine.{' '}
          <button
            type="button"
            onClick={() => handleNav('/sanjaya')}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--vy-accent-primary)',
              fontWeight: '600',
              cursor: 'pointer',
              textDecoration: 'underline',
              padding: 0,
            }}
          >
            Explore Workforce &rarr;
          </button>
        </span>
      </div>

      {/* 2. Frosted Liquid-Glass Sticky Navigation */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          background: scrolled ? 'var(--vy-bg-topbar)' : 'var(--vy-bg-glass)',
          backdropFilter: 'blur(20px) saturate(145%)',
          WebkitBackdropFilter: 'blur(20px) saturate(145%)',
          borderBottom: '1px solid var(--vy-border-subtle)',
          transition: 'all 0.2s ease',
        }}
      >
        <div
          style={{
            maxWidth: '1280px',
            margin: '0 auto',
            padding: '0 24px',
            height: '68px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '20px',
          }}
        >
          {/* Logo / Brand Mark */}
          <div
            onClick={() => handleNav('/')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '11px',
              cursor: 'pointer',
              userSelect: 'none',
            }}
          >
            <VyuhaBrandMark size={36} title="VYUHOX Autonomous Revenue OS" />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span
                style={{
                  fontFamily: 'var(--font-display, var(--font-sans))',
                  fontSize: '1.22rem',
                  fontWeight: '800',
                  letterSpacing: '0.03em',
                  color: 'var(--vy-text-primary)',
                  lineHeight: 1,
                }}
              >
                VYUHOX
              </span>
              <span
                style={{
                  fontSize: '0.625rem',
                  fontWeight: '600',
                  letterSpacing: '0.11em',
                  color: 'var(--vy-accent-primary)',
                  textTransform: 'uppercase',
                  lineHeight: 1.25,
                }}
              >
                Revenue OS
              </span>
            </div>
          </div>

          {/* Desktop Nav Items */}
          <nav
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
            className="hidden-on-mobile"
          >
            {/* Platform Dropdown */}
            <div style={{ position: 'relative' }} ref={platformMenuRef}>
              <button
                onClick={() => setPlatformMenuOpen(!platformMenuOpen)}
                style={{
                  background: platformMenuOpen ? 'var(--vy-border-subtle)' : 'transparent',
                  border: 'none',
                  color: activePath.startsWith('/platform') ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  padding: '8px 12px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  transition: 'all 0.15s ease',
                }}
              >
                Platform
                <ChevronDown
                  size={14}
                  style={{
                    transform: platformMenuOpen ? 'rotate(180deg)' : 'none',
                    transition: 'transform 0.2s ease',
                  }}
                />
              </button>

              {platformMenuOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 8px)',
                    left: '-40px',
                    width: '560px',
                    background: 'var(--surface-elevated)',
                    border: '1px solid var(--vy-border-subtle)',
                    borderRadius: '12px',
                    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6)',
                    padding: '16px',
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '12px',
                    zIndex: 60,
                  }}
                >
                  {platformItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.anchor}
                        onClick={() => handleNav(`/platform#${item.anchor}`)}
                        style={{
                          padding: '12px',
                          borderRadius: '8px',
                          background: 'var(--vy-bg-subtle)',
                          border: '1px solid var(--vy-bg-subtle)',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          display: 'flex',
                          gap: '12px',
                          alignItems: 'flex-start',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = 'var(--vy-accent-soft)';
                          e.currentTarget.style.borderColor = 'var(--vy-border-accent)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = 'var(--vy-bg-subtle)';
                          e.currentTarget.style.borderColor = 'var(--vy-bg-subtle)';
                        }}
                      >
                        <div
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '6px',
                            background: 'var(--vy-accent-soft)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {renderSafeIcon(item.icon, { size: 16, color: 'var(--vy-accent-hi)' })}
                        </div>
                        <div>
                          <div style={{ fontSize: '0.8125rem', fontWeight: '600', color: 'var(--vy-text-primary)' }}>
                            {item.title}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginTop: '2px', lineHeight: 1.3 }}>
                            {item.desc}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div
                    style={{
                      gridColumn: 'span 2',
                      paddingTop: '8px',
                      borderTop: '1px solid var(--vy-border-subtle)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ fontSize: '0.75rem', color: 'var(--vy-text-tertiary)' }}>
                      All modules powered by Zero-Key Managed AI Engine
                    </span>
                    <button
                      onClick={() => handleNav('/platform')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--vy-accent-hi)',
                        fontSize: '0.75rem',
                        fontWeight: '600',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      View Full Architecture <ArrowRight size={12} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => handleNav('/sanjaya')}
              style={{
                background: 'transparent',
                border: 'none',
                color: activePath === '/sanjaya' || activePath === '/agents' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                fontSize: '0.875rem',
                fontWeight: '500',
                padding: '8px 12px',
                borderRadius: '6px',
                cursor: 'pointer',
              }}
            >
              AI Workforce
            </button>

            <button
              onClick={() => handleNav('/solutions')}
              style={{
                background: 'transparent',
                border: 'none',
                color: activePath === '/solutions' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                fontSize: '0.875rem',
                fontWeight: '500',
                padding: '8px 12px',
                borderRadius: '6px',
                cursor: 'pointer',
              }}
            >
              Solutions
            </button>

            <button
              onClick={() => handleNav('/pricing')}
              style={{
                background: 'transparent',
                border: 'none',
                color: activePath === '/pricing' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                fontSize: '0.875rem',
                fontWeight: '500',
                padding: '8px 12px',
                borderRadius: '6px',
                cursor: 'pointer',
              }}
            >
              Pricing
            </button>

            <button
              onClick={() => handleNav('/security')}
              style={{
                background: 'transparent',
                border: 'none',
                color: activePath === '/security' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                fontSize: '0.875rem',
                fontWeight: '500',
                padding: '8px 12px',
                borderRadius: '6px',
                cursor: 'pointer',
              }}
            >
              Security
            </button>

            <button
              onClick={() => handleNav('/about')}
              style={{
                background: 'transparent',
                border: 'none',
                color: activePath === '/about' ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                fontSize: '0.875rem',
                fontWeight: '500',
                padding: '8px 12px',
                borderRadius: '6px',
                cursor: 'pointer',
              }}
            >
              About
            </button>
          </nav>

          {/* Desktop Right CTAs */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}
            className="hidden-on-mobile"
          >
            <ThemeSwitcherPill compact />

            {/* Currency Switcher */}
            {setCurrency && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  background: 'var(--vy-bg-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '9999px',
                  padding: '2px',
                }}
                title={exchangeRate ? `Live Exchange Rate: 1 USD = ₹${exchangeRate.toFixed(2)}` : 'Regional Price Book'}
              >
                <button
                  type="button"
                  onClick={() => setCurrency('USD')}
                  style={{
                    background: currency === 'USD' ? 'var(--vy-accent-soft)' : 'transparent',
                    color: currency === 'USD' ? 'var(--vy-accent-primary)' : 'var(--vy-text-secondary)',
                    border: currency === 'USD' ? '1px solid var(--vy-border-accent)' : '1px solid transparent',
                    borderRadius: '9999px',
                    padding: '3px 9px',
                    fontSize: '0.73rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  $ USD
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('INR')}
                  style={{
                    background: currency === 'INR' ? 'var(--vy-accent-soft)' : 'transparent',
                    color: currency === 'INR' ? 'var(--vy-accent-primary)' : 'var(--vy-text-secondary)',
                    border: currency === 'INR' ? '1px solid var(--vy-border-accent)' : '1px solid transparent',
                    borderRadius: '9999px',
                    padding: '3px 9px',
                    fontSize: '0.73rem',
                    fontWeight: '700',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  ₹ INR
                </button>
              </div>
            )}

            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleAuth('login')}
            >
              Sign In
            </Button>

            <Button
              variant="primary"
              size="sm"
              iconRight={ArrowRight}
              onClick={() => handleAuth('signup')}
            >
              Launch Workspace
            </Button>
          </div>

          {/* Mobile Menu Toggle Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            style={{
              background: 'var(--vy-bg-subtle)',
              border: '1px solid var(--vy-border-subtle)',
              borderRadius: '6px',
              padding: '8px',
              color: 'var(--vy-text-primary)',
              cursor: 'pointer',
              display: 'none',
            }}
            className="show-on-mobile"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div
            style={{
              background: 'var(--surface-elevated)',
              borderBottom: '1px solid var(--vy-border-subtle)',
              padding: '20px 24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <button
              onClick={() => handleNav('/platform')}
              style={{
                textAlign: 'left',
                background: 'none',
                border: 'none',
                color: 'var(--vy-text-primary)',
                fontSize: '1rem',
                fontWeight: '600',
                padding: '8px 0',
                cursor: 'pointer',
              }}
            >
              Platform Overview
            </button>
            <div style={{ paddingLeft: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {platformItems.map((item) => (
                <button
                  key={item.anchor}
                  onClick={() => handleNav(`/platform#${item.anchor}`)}
                  style={{
                    textAlign: 'left',
                    background: 'none',
                    border: 'none',
                    color: 'var(--vy-text-secondary)',
                    fontSize: '0.875rem',
                    cursor: 'pointer',
                  }}
                >
                  &bull; {item.title}
                </button>
              ))}
            </div>

            <button
              onClick={() => handleNav('/sanjaya')}
              style={{
                textAlign: 'left',
                background: 'none',
                border: 'none',
                color: 'var(--vy-text-primary)',
                fontSize: '1rem',
                fontWeight: '600',
                padding: '8px 0',
                cursor: 'pointer',
              }}
            >
              AI Workforce
            </button>

            <button
              onClick={() => handleNav('/solutions')}
              style={{
                textAlign: 'left',
                background: 'none',
                border: 'none',
                color: 'var(--vy-text-primary)',
                fontSize: '1rem',
                fontWeight: '600',
                padding: '8px 0',
                cursor: 'pointer',
              }}
            >
              Solutions
            </button>

            <button
              onClick={() => handleNav('/pricing')}
              style={{
                textAlign: 'left',
                background: 'none',
                border: 'none',
                color: 'var(--vy-text-primary)',
                fontSize: '1rem',
                fontWeight: '600',
                padding: '8px 0',
                cursor: 'pointer',
              }}
            >
              Pricing
            </button>

            <button
              onClick={() => handleNav('/security')}
              style={{
                textAlign: 'left',
                background: 'none',
                border: 'none',
                color: 'var(--vy-text-primary)',
                fontSize: '1rem',
                fontWeight: '600',
                padding: '8px 0',
                cursor: 'pointer',
              }}
            >
              Security
            </button>

            <button
              onClick={() => handleNav('/about')}
              style={{
                textAlign: 'left',
                background: 'none',
                border: 'none',
                color: 'var(--vy-text-primary)',
                fontSize: '1rem',
                fontWeight: '600',
                padding: '8px 0',
                cursor: 'pointer',
              }}
            >
              About
            </button>

            {/* Mobile Currency & Auth Buttons */}
            <div
              style={{
                paddingTop: '16px',
                borderTop: '1px solid var(--vy-border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              {setCurrency && (
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8125rem', color: 'var(--vy-text-secondary)' }}>Display Currency:</span>
                  <button
                    onClick={() => setCurrency('USD')}
                    style={{
                      background: currency === 'USD' ? 'var(--vy-accent-deep)' : 'var(--vy-bg-subtle)',
                      color: 'var(--vy-text-primary)',
                      border: 'none',
                      borderRadius: '4px',
                      padding: '4px 10px',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                    }}
                  >
                    USD ($)
                  </button>
                  <button
                    onClick={() => setCurrency('INR')}
                    style={{
                      background: currency === 'INR' ? 'var(--vy-accent-deep)' : 'var(--vy-bg-subtle)',
                      color: 'var(--vy-text-primary)',
                      border: 'none',
                      borderRadius: '4px',
                      padding: '4px 10px',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                    }}
                  >
                    INR (₹)
                  </button>
                </div>
              )}

              <Button variant="outline" size="md" onClick={() => handleAuth('login')}>
                Sign In to Workspace
              </Button>
              <Button variant="primary" size="md" onClick={() => handleAuth('signup')}>
                Launch New Workspace &rarr;
              </Button>
            </div>
          </div>
        )}
      </header>

      {/* 3. Main Page Content */}
      <main style={{ flex: 1 }}>{children}</main>

      {/* 4. Enterprise 5-Column Footer */}
      <footer
        style={{
          background: 'var(--surface-base)',
          borderTop: '1px solid var(--vy-border-subtle)',
          padding: '64px 24px 32px 24px',
          marginTop: 'auto',
        }}
      >
        <div
          style={{
            maxWidth: '1280px',
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '40px',
            marginBottom: '48px',
          }}
        >
          {/* Col 1: Brand & Status */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div
              onClick={() => handleNav('/')}
              style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}
            >
              <VyuhaBrandMark size={32} />
              <span style={{ fontSize: '1.22rem', fontWeight: '800', letterSpacing: '0.03em', color: 'var(--vy-text-primary)' }}>VYUHOX</span>
            </div>

            <p style={{ margin: 0, fontSize: '0.8125rem', color: 'var(--vy-text-secondary)', lineHeight: 1.6 }}>
              The unified autonomous GTM SaaS platform. Multi-agent revenue teams, omniscient voice co-founders, and zero-key managed intelligence.
            </p>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 12px',
                borderRadius: '9999px',
                background: 'var(--vy-accent-soft)',
                border: '1px solid var(--vy-border-accent)',
                width: 'fit-content',
              }}
            >
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: 'var(--vy-accent-gold)',
                }}
              />
              <span style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--vy-accent-gold-hi)' }}>
                Zero-Trust Multi-Tenancy
              </span>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
              <Badge variant="neutral" size="sm">
                Strict 1:1 Tenant Isolation
              </Badge>
              <Badge variant="neutral" size="sm">
                AES-256-GCM Encrypted Vaults
              </Badge>
            </div>
          </div>

          {/* Col 2: Platform Pillars */}
          <div>
            <h4
              style={{
                fontSize: '0.8125rem',
                fontWeight: '700',
                color: 'var(--vy-text-primary)',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                margin: '0 0 16px 0',
              }}
            >
              Platform
            </h4>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <li>
                <button
                  onClick={() => handleNav('/platform#scraper')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Waterfall Lead Scraper
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/platform#crm')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  AI-Native Autonomous CRM
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/platform#social')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Social Media & Content Studio
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/platform#ads')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Autonomous Paid Ads Optimizer
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/platform#omnichannel')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Omnichannel & Maya Voice Closer
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/platform#seo')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  SEO & AEO Visibility Engine
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: AI Workforce */}
          <div>
            <h4
              style={{
                fontSize: '0.8125rem',
                fontWeight: '700',
                color: 'var(--vy-text-primary)',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                margin: '0 0 16px 0',
              }}
            >
              AI Workforce
            </h4>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <li>
                <button
                  onClick={() => handleNav('/sanjaya')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Sanjaya (Omniscient Co-Founder)
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/sanjaya')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Alexander (Chief Revenue Officer)
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/sanjaya')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Marcus Cole (Chief Financial Officer)
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/sanjaya')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Chloe Kim (Customer Success)
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/sanjaya')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Ethan Vance (CMO Co-Pilot)
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/sanjaya')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Sarah Chen (Autonomous SDR)
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/sanjaya')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Maya Vance (Conversational Closer)
                </button>
              </li>
            </ul>
          </div>

          {/* Col 4: Solutions & Free Tools */}
          <div>
            <h4
              style={{
                fontSize: '0.8125rem',
                fontWeight: '700',
                color: 'var(--vy-text-primary)',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                margin: '0 0 16px 0',
              }}
            >
              Solutions & Free Tools
            </h4>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <li>
                <button
                  onClick={() => handleNav('/solutions')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  B2B SaaS Playbook
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/solutions')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Growth & Marketing Agencies
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/solutions')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Clinics & Healthcare Practices
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/solutions')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  High-Ticket Professional Services
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/tools/spam-checker')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-accent-hi)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Free Cold Email Spam Checker
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/tools/icp-calculator')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-accent-hi)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Free B2B ICP Persona Calculator
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/tools/dns-lookup')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-accent-hi)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Free DNS & Deliverability Tester
                </button>
              </li>
            </ul>
          </div>

          {/* Col 5: Trust & Company */}
          <div>
            <h4
              style={{
                fontSize: '0.8125rem',
                fontWeight: '700',
                color: 'var(--vy-text-primary)',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                margin: '0 0 16px 0',
              }}
            >
              Trust & Company
            </h4>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <li>
                <button
                  onClick={() => handleNav('/security')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Enterprise Security & Vault
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/pricing')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Transparent Plans & Compute
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/about')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  About VYUHOX & Vision
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/contact')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Contact Sales & Demo
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/privacy')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleNav('/terms')}
                  style={{ background: 'none', border: 'none', color: 'var(--vy-text-secondary)', fontSize: '0.8125rem', cursor: 'pointer', padding: 0 }}
                >
                  Terms of Service
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Footer Bottom Bar */}
        <div
          style={{
            maxWidth: '1280px',
            margin: '0 auto',
            paddingTop: '24px',
            borderTop: '1px solid var(--vy-border-subtle)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
            fontSize: '0.75rem',
            color: 'var(--vy-text-tertiary)',
          }}
        >
          <div>
            &copy; {new Date().getFullYear()} VYUHOX Inc. All rights reserved. Zero-Key Client AI Inheritance.
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <span>L1&ndash;L5 Autonomy Governance</span>
            <span>&bull;</span>
            <span>Double-Entry Financial Ledger</span>
            <span>&bull;</span>
            {exchangeRate ? (
              <span style={{ color: 'var(--vy-accent-hi)' }}>
                1 USD = &#8377;{exchangeRate.toFixed(2)}
              </span>
            ) : null}
          </div>
        </div>
      </footer>
    </div>
  );
}
